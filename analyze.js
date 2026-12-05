const template = require("../lib/prompt");
const { validateApplicationResponse } = require("../lib/validate");
const { geocodeKyzylorda } = require("../lib/geocode");
const { evaluateConflicts } = require("../lib/conflict");
const apps = require("../lib/apps");
const { requireUser } = require("../lib/auth");

const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
// Запасные модели через запятую, например: gemini-2.5-flash,gemini-2.5-flash-lite
const FALLBACKS = (process.env.GEMINI_FALLBACK_MODELS || "")
  .split(",").map((s) => s.trim()).filter(Boolean);
const API = "https://generativelanguage.googleapis.com/v1beta";
const MAX_TEXT = 2000;
const PER_MINUTE = 20;
// Время на запросы к Gemini. maxDuration в vercel.json = 60 с
const BUDGET_MS = 45000;
// Если основная модель молчит столько времени, параллельно запускается следующая
const HEDGE_MS = 9000;
const MAX_MODELS = 4;
// Простое ограничение в памяти: защищает только частично
let windowStart = 0;
let count = 0;


// Текст ошибки Gemini: из JSON, а если там не JSON — начало ответа
async function errorText(reply) {
  const raw = await reply.text().catch(() => "");
  try {
    const body = JSON.parse(raw);
    return [body.error?.status, body.error?.message].filter(Boolean).join(": ");
  } catch {
    return raw.replace(/\s+/g, " ").slice(0, 120);
  }
}

// Временная проверка: открыть /api/analyze в браузере. Ключ не выводится.
let lastCheck = 0;
async function diagnose(res) {
  const key = process.env.GEMINI_API_KEY;
  const info = { keySet: Boolean(key), model: MODEL, fallbacks: FALLBACKS };
  if (!key) return res.status(200).json(info);
  if (Date.now() - lastCheck < 10000) return res.status(429).json({ error: "wait 10 seconds" });
  lastCheck = Date.now();
  try {
    const reply = await fetch(`${API}/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Say OK" }] }] }),
      signal: AbortSignal.timeout(8000),
    });
    info.geminiStatus = reply.status;
    if (!reply.ok) info.message = (await errorText(reply)).split(key).join("***").slice(0, 300);
  } catch (e) {
    info.message = "request failed: " + e.name;
  }
  // Какие Flash-модели доступны ключу: из них можно выбрать GEMINI_MODEL
  info.availableFlash = await flashModels(key, 5000).catch(() => "list failed");
  return res.status(200).json(info);
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") return res.status(405).json({ error: "method" });
  // Разбор и диагностика тратят квоту Gemini: только для вошедших.
  const user = await requireUser(req, res);
  if (!user) return;
  if (req.method === "GET") return diagnose(res);

  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text || text.length > MAX_TEXT) return res.status(400).json({ error: "text" });

  if (Date.now() - windowStart > 60000) { windowStart = Date.now(); count = 0; }
  if (++count > PER_MINUTE) return res.status(429).json({ error: "limit" });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "no_key", detail: "GEMINI_API_KEY не найден. Проверьте имя и сделайте Redeploy." });

  const city = (process.env.DEFAULT_CITY || "").trim();
  const values = {
    CURRENT_DATE: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Qyzylorda" }).format(new Date()),
    DEFAULT_CITY: city,
    APPLICATION_TEXT: text.replace(/"{3,}/g, '"'),
  };
  const prompt = template.replace(/\{\{([^{}]+)\}\}/g, (m, name) => values[name] ?? m);
  const hide = (s) => String(s).split(key).join("***");

  const deadline = Date.now() + BUDGET_MS;
  const attempts = [];
  let lastStatus = 0;

  // Один запрос к модели. Возвращает разобранную заявку или null (причина — в attempts)
  async function callModel(model, stop, withThinking = true) {
    const ms = deadline - Date.now();
    if (ms < 2000) return null;
    try {
      const reply = await fetch(`${API}/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: generationConfig(model, withThinking),
        }),
        signal: AbortSignal.any([stop, AbortSignal.timeout(ms)]),
      });
      if (!reply.ok) {
        const why = await errorText(reply);
        // Модель не знает этот режим размышлений: повтор без него
        if (reply.status === 400 && withThinking && /think/i.test(why)) return callModel(model, stop, false);
        lastStatus = reply.status;
        attempts.push(`${model}: ${reply.status} ${why.slice(0, 80)}`.trim());
        return null;
      }
      const body = await reply.json();
      const raw = (body.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
      if (!raw) {
        attempts.push(`${model}: пустой ответ (${body.candidates?.[0]?.finishReason || body.promptFeedback?.blockReason || "?"})`);
        return null;
      }
      return { model, application: validateApplicationResponse(raw, { hasDefaultCity: Boolean(city) }) };
    } catch (e) {
      if (stop.aborted) return null; // другая модель уже ответила
      attempts.push(`${model}: ${e.name === "TimeoutError" ? "нет ответа (таймаут)" : e.message}`);
      return null;
    }
  }

  try {
    // Список запасных моделей грузится параллельно с первым запросом
    const autoList = flashModels(key, 4000).catch(() => []);
    const queue = [MODEL, ...FALLBACKS];
    let autoAdded = false;
    async function nextModel() {
      if (!autoAdded && queue.length <= 1) {
        autoAdded = true;
        const auto = await autoList;
        // После основной модели быстрее отвечают lite-версии
        queue.push(...auto.filter((m) => m.includes("lite")), ...auto.filter((m) => !m.includes("lite")));
      }
      while (queue.length) {
        const m = queue.shift();
        if (!tried.has(m)) { tried.add(m); return m; }
      }
      return null;
    }
    const tried = new Set();

    const result = await new Promise((resolve) => {
      const stop = new AbortController();
      let running = 0, finished = false, hedge = null;
      const finish = (value) => {
        if (finished) return;
        finished = true;
        clearTimeout(hedge); clearTimeout(overall);
        stop.abort();
        resolve(value);
      };
      const overall = setTimeout(() => { attempts.push("время вышло"); finish(null); }, BUDGET_MS);
      async function launch() {
        if (finished) return;
        clearTimeout(hedge);
        const model = tried.size < MAX_MODELS ? await nextModel() : null;
        if (finished) return;
        if (!model) { if (!running) finish(null); return; }
        running++;
        hedge = setTimeout(launch, HEDGE_MS);
        const out = await callModel(model, stop.signal);
        running--;
        if (out) finish(out);
        else if (lastStatus === 400 || lastStatus === 403) { if (!running) finish(null); } // ключ или запрос неверны: другие модели не помогут
        else launch();
      }
      launch();
    });

    if (!result) {
      const busy = [500, 503].includes(lastStatus);
      const head = busy
        ? "Gemini сейчас перегружен (ошибка на стороне Google). Повторите через минуту или заполните заявку вручную."
        : "Не удалось получить ответ от Gemini. Можно заполнить заявку вручную.";
      const detail = hide(`${head} Попытки: ${attempts.join(" | ") || "нет"}`);
      console.error(detail);
      return res.status(lastStatus === 429 ? 429 : busy ? 503 : 502)
        .json({ error: lastStatus === 429 ? "limit" : "model", detail: detail.slice(0, 700) });
    }
    if (result.model !== MODEL) console.error(`answered by fallback ${result.model}`);
    const validated = result.application;

    // Карта и конфликты не должны ломать сам разбор
    let coords = null;
    try { coords = await geocodeKyzylorda(validated.location_text, validated.city || city || undefined); }
    catch (e) { console.error("geocode: " + e.message); }

    const application = { ...validated, coords };
    // Предварительная проверка конфликтов с заявками из общей базы
    let conflictIds = [];
    try {
      const existing = (await apps.readAll()).map((r) => r.application);
      const { conflicts } = evaluateConflicts([...existing, { ...application, id: -1 }]);
      conflictIds = conflicts.filter((c) => c.ids.includes(-1)).map((c) => c.ids.find((i) => i !== -1));
    } catch (e) { console.error("conflicts: " + e.message); }

    return res.status(200).json({ application, conflictIds, model: result.model });
  } catch (e) {
    console.error(hide(e.message));
    return res.status(502).json({ error: "model", detail: hide(e.message).slice(0, 300) });
  }
};

// Быстрый режим: без долгих размышлений модели
function generationConfig(model, withThinking) {
  const config = { responseMimeType: "application/json", maxOutputTokens: 4096 };
  if (!withThinking) return config;
  if (/^gemini-3/.test(model)) config.thinkingConfig = { thinkingLevel: model.includes("lite") ? "minimal" : "low" };
  else if (/^gemini-2\.5-flash(-lite)?$/.test(model)) config.thinkingConfig = { thinkingBudget: 0 };
  return config;
}

// Flash-модели, доступные этому ключу: обычные раньше lite, новые первыми
async function flashModels(key, ms = 5000) {
  const r = await fetch(`${API}/models?pageSize=200`, { headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(Math.max(1000, ms)) });
  if (!r.ok) return [];
  const names = ((await r.json()).models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => m.name.replace("models/", ""))
    .filter((n) => /^gemini-[\d.]+-flash(-lite)?$/.test(n) || /^gemini-flash(-lite)?-latest$/.test(n));
  const version = (n) => parseFloat((n.match(/gemini-([\d.]+)/) || [])[1] || "0");
  return names.sort((a, b) =>
    (a.includes("lite") - b.includes("lite")) || (version(b) - version(a)) || a.localeCompare(b));
}
