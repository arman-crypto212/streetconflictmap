const crypto = require("crypto");
const nodemailer = require("nodemailer");
const jwt = require("jsonwebtoken");
const store = require("./store");

// ---------------------------------------------------------------------------
// Как устроен вход
// 1. request-code: сервер шлёт 6-значный код на почту и кладёт в HttpOnly-cookie
//    подписанный «challenge» (HMAC кода). Сам код в cookie не хранится.
// 2. verify-code: код сверяется с challenge, при успехе выдаётся сессия.
// 3. Сессия — подписанный JWT в HttpOnly-cookie: скрипты страницы его не видят,
//    поэтому украсть его через XSS нельзя.
// 4. Изменяющие запросы (POST) принимаются только со своего сайта (защита от CSRF).
// 5. С Upstash Redis: лимиты общие для всех экземпляров, выход отзывает сессию.
// ---------------------------------------------------------------------------

const ISSUER = "streetworks";
const AUDIENCE = "streetworks-web";
const ALG = "HS256";
const OTP_TTL = 10 * 60;            // код действует 10 минут
const SESSION_TTL = 7 * 24 * 3600;  // обычная сессия — 7 дней
const GUEST_TTL = 24 * 3600;        // гость — 1 день
const COOKIE_SESSION = "__Host-sw_session";
const COOKIE_OTP = "__Host-sw_otp";

// Лимиты: [сколько раз, за сколько секунд]
const LIMITS = {
  sendPerEmail: [1, 30],        // не чаще раза в 30 с на один email
  sendPerEmailHour: [5, 3600],  // до 5 писем в час на email
  sendPerIp: [15, 3600],        // до 15 писем в час с одного IP
  triesPerCode: [5, OTP_TTL],   // 5 попыток ввести один код
  failsPerEmail: [10, 3600],    // после 10 ошибок email блокируется на час
  verifyPerIp: [40, 900],       // до 40 проверок за 15 минут с IP
  guestPerIp: [20, 3600],       // до 20 гостевых входов в час с IP
};

const fail = (status, message) => Object.assign(new Error(message), { status });

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw fail(500, "JWT_SECRET не задан на сервере (нужна строка от 16 символов)");
  return s;
}

const demoEnabled = () => ["1", "true", "yes"].includes(String(process.env.DEMO_MODE || "").toLowerCase());

function normalizeEmail(email) {
  const e = String(email || "").trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw fail(400, "Некорректный email");
  return e;
}

const hash = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 32);
const codeMac = (email, nonce, code) =>
  crypto.createHmac("sha256", secret()).update(`${email}:${nonce}:${code}`).digest("hex");

function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// Лимит превышен? Ошибка хранилища не блокирует вход (пишется в лог)
async function over(name, id) {
  const [max, ttl] = LIMITS[name];
  try { return (await store.hit(`rl:${name}:${hash(id)}`, ttl)) > max; }
  catch (e) { console.error("limit " + name + ": " + e.message); return false; }
}

// ---------- HTTP: cookie, IP, проверка источника ----------
function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers?.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function addCookie(res, cookie) {
  const prev = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", [...(prev ? [].concat(prev) : []), cookie]);
}
function setCookie(res, name, value, maxAge, sameSite = "Lax") {
  addCookie(res, `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=${sameSite}`);
}
function clearCookie(res, name) {
  addCookie(res, `${name}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`);
}

function clientIp(req) {
  const h = req.headers || {};
  return String(h["x-real-ip"] || String(h["x-forwarded-for"] || "").split(",")[0] || req.socket?.remoteAddress || "unknown").trim();
}

// Защита от CSRF: POST-запрос должен прийти со страницы этого же сайта и быть JSON
function checkOrigin(req) {
  if (req.method === "GET" || req.method === "HEAD") return true;
  const h = req.headers || {};
  const host = String(h["x-forwarded-host"] || h.host || "").toLowerCase();
  const from = h.origin || h.referer || "";
  let fromHost = "";
  try { fromHost = new URL(from).host.toLowerCase(); } catch {}
  const json = String(h["content-type"] || "").toLowerCase().includes("application/json");
  return Boolean(host) && fromHost === host && json;
}

// ---------- Почта ----------
function getMailer() {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) throw fail(500, "Почта не настроена: задайте SMTP_USER и SMTP_PASS");
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

// ---------- Шаг 1: отправка кода ----------
async function sendLoginCode(req, res) {
  const email = normalizeEmail(req.body?.email);
  const ip = clientIp(req);
  if (await over("sendPerEmail", email)) throw fail(429, "Код уже отправлен. Подождите 30 секунд.");
  if (await over("sendPerEmailHour", email)) throw fail(429, "Слишком много запросов кода для этого email. Попробуйте через час.");
  if (await over("sendPerIp", ip)) throw fail(429, "Слишком много запросов. Попробуйте позже.");

  const code = String(crypto.randomInt(100000, 1000000));
  const nonce = crypto.randomBytes(12).toString("hex");
  const challenge = jwt.sign(
    { typ: "otp", email, nonce, mac: codeMac(email, nonce, code) },
    secret(),
    { algorithm: ALG, expiresIn: OTP_TTL, issuer: ISSUER, audience: AUDIENCE }
  );

  const send = () => getMailer().sendMail({
    from: `"StreetWorks Кызылорда" <${process.env.SMTP_USER}>`,
    to: email,
    subject: `Код для входа: ${code}`,
    text: `Ваш код подтверждения: ${code}\nОн действует 10 минут.\nЕсли вы не запрашивали код, просто проигнорируйте письмо.`,
  });

  const out = { ok: true };
  if (demoEnabled()) {
    // Демо-режим: код показывается на экране, ошибка почты не мешает войти
    out.demoCode = code;
    try { await send(); out.emailSent = true; } catch (e) { out.emailSent = false; console.error("demo mail: " + e.message); }
  } else {
    try { await send(); }
    catch (e) { console.error("mail: " + e.message); throw e.status ? e : fail(502, "Не удалось отправить письмо. Проверьте настройки почты."); }
  }

  // Challenge живёт только в этом браузере: ввести код можно там, где его запросили
  setCookie(res, COOKIE_OTP, challenge, OTP_TTL, "Strict");
  return out;
}

// ---------- Шаг 2: проверка кода ----------
async function verifyLoginCode(req, res) {
  const email = normalizeEmail(req.body?.email);
  const code = String(req.body?.code || "").trim();
  const ip = clientIp(req);
  if (!/^\d{6}$/.test(code)) throw fail(400, "Код должен состоять из 6 цифр");
  if (await over("verifyPerIp", ip)) throw fail(429, "Слишком много попыток. Подождите 15 минут.");

  let data;
  try {
    data = jwt.verify(parseCookies(req)[COOKIE_OTP] || "", secret(), { algorithms: [ALG], issuer: ISSUER, audience: AUDIENCE });
  } catch {
    throw fail(400, "Код не найден или срок его действия истёк. Запросите новый.");
  }
  if (data.typ !== "otp" || data.email !== email) throw fail(400, "Код запрошен для другого email. Запросите новый.");

  // Каждый код можно использовать один раз
  try { if (await store.get(`otp:used:${data.nonce}`)) throw fail(400, "Этот код уже использован. Запросите новый."); }
  catch (e) { if (e.status) throw e; console.error("otp used check: " + e.message); }

  if (await over("triesPerCode", data.nonce)) {
    clearCookie(res, COOKIE_OTP);
    throw fail(429, "Слишком много неверных попыток. Запросите новый код.");
  }

  // Блокировка email после серии ошибок проверяется до сравнения кода
  let fails = 0;
  try { fails = Number(await store.get(`rl:failsPerEmail:${hash(email)}`)) || 0; } catch {}
  if (fails >= LIMITS.failsPerEmail[0]) throw fail(429, "Вход для этого email временно заблокирован из-за ошибок. Попробуйте через час.");

  if (!safeEqual(codeMac(email, data.nonce, code), data.mac)) {
    await over("failsPerEmail", email);
    throw fail(400, "Неверный код");
  }

  try { await store.set(`otp:used:${data.nonce}`, 1, OTP_TTL); } catch (e) { console.error("otp used set: " + e.message); }
  clearCookie(res, COOKIE_OTP);
  return startSession(res, email, false);
}

// ---------- Сессии ----------
async function startSession(res, email, guest) {
  const ttl = guest ? GUEST_TTL : SESSION_TTL;
  const sid = crypto.randomBytes(16).toString("hex");
  const token = jwt.sign(
    { typ: "session", email, guest, sid },
    secret(),
    { algorithm: ALG, expiresIn: ttl, issuer: ISSUER, audience: AUDIENCE }
  );
  // С Redis сессия записывается на сервере: выход её удаляет
  if (store.shared) {
    try { await store.set(`sess:${sid}`, email, ttl); } catch (e) { console.error("session save: " + e.message); }
  }
  setCookie(res, COOKIE_SESSION, token, ttl, "Lax");
  return { email, guest, exp: Math.floor(Date.now() / 1000) + ttl };
}

async function guestSession(req, res) {
  if (!demoEnabled()) throw fail(403, "Гостевой вход выключен");
  if (await over("guestPerIp", clientIp(req))) throw fail(429, "Слишком много гостевых входов. Попробуйте позже.");
  const email = `guest-${crypto.randomBytes(3).toString("hex")}@demo`;
  return startSession(res, email, true);
}

// Пользователь из cookie сессии или null
async function getUserFromRequest(req) {
  let data;
  try {
    data = jwt.verify(parseCookies(req)[COOKIE_SESSION] || "", secret(), { algorithms: [ALG], issuer: ISSUER, audience: AUDIENCE });
  } catch {
    return null;
  }
  if (data.typ !== "session" || !data.sid) return null;
  // Гостевые сессии не действуют, если демо-режим выключили
  if (data.guest && !demoEnabled()) return null;
  if (store.shared) {
    try { if (!(await store.get(`sess:${data.sid}`))) return null; }
    catch (e) { console.error("session check: " + e.message); }
  }
  return { email: data.email, guest: Boolean(data.guest), sid: data.sid, exp: data.exp };
}

async function logout(req, res) {
  const user = await getUserFromRequest(req);
  if (user && store.shared) {
    try { await store.del(`sess:${user.sid}`); } catch (e) { console.error("logout: " + e.message); }
  }
  clearCookie(res, COOKIE_SESSION);
  clearCookie(res, COOKIE_OTP);
}

// Для защищённых API: проверяет источник запроса и сессию.
// Возвращает пользователя или сам отвечает 403/401 и возвращает null.
async function requireUser(req, res) {
  try {
    if (!checkOrigin(req)) { res.status(403).json({ error: "Запрос отклонён: неверный источник" }); return null; }
    const user = await getUserFromRequest(req);
    if (!user) { res.status(401).json({ error: "Сначала войдите в систему" }); return null; }
    return user;
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
    return null;
  }
}

// Обёртка для API входа: метод, источник, ошибки
function authHandler(method, fn) {
  return async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== method) return res.status(405).json({ error: "Method not allowed" });
    if (!checkOrigin(req)) return res.status(403).json({ error: "Запрос отклонён: неверный источник" });
    try {
      return res.status(200).json(await fn(req, res));
    } catch (e) {
      if (!e.status) console.error("auth: " + e.message);
      return res.status(e.status || 500).json({ error: e.status ? e.message : "Ошибка сервера" });
    }
  };
}

module.exports = {
  sendLoginCode, verifyLoginCode, guestSession, getUserFromRequest, requireUser,
  logout, demoEnabled, authHandler, checkOrigin,
};
