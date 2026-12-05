// Хранилище для лимитов попыток и сессий.
// Если в Vercel подключён Upstash Redis (переменные UPSTASH_REDIS_REST_URL и
// UPSTASH_REDIS_REST_TOKEN, или KV_REST_API_URL и KV_REST_API_TOKEN), данные общие
// для всех экземпляров функций: лимиты работают надёжно, выход отзывает сессию.
// Без Redis используется память одного экземпляра: вход работает, но защита слабее.

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
const shared = Boolean(URL_ && TOKEN);

async function redis(...args) {
  const r = await fetch(URL_, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(args.map(String)),
    signal: AbortSignal.timeout(3000),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error("redis: " + (d.error || r.status));
  return d.result;
}

// Запасной вариант в памяти
const mem = new Map();
const memGet = (k) => {
  const e = mem.get(k);
  if (!e) return null;
  if (e.exp && e.exp < Date.now()) { mem.delete(k); return null; }
  return e;
};
function memSweep() {
  if (mem.size < 5000) return;
  const now = Date.now();
  for (const [k, e] of mem) if (e.exp && e.exp < now) mem.delete(k);
}

// Счётчик с окном ttlSec: возвращает номер обращения в текущем окне
async function hit(key, ttlSec) {
  if (shared) {
    await redis("SET", key, 0, "EX", ttlSec, "NX");
    return Number(await redis("INCR", key));
  }
  memSweep();
  const e = memGet(key);
  if (e) { e.v += 1; return e.v; }
  mem.set(key, { v: 1, exp: Date.now() + ttlSec * 1000 });
  return 1;
}

async function set(key, value, ttlSec) {
  if (shared) return redis("SET", key, value, "EX", ttlSec);
  memSweep();
  mem.set(key, { v: value, exp: Date.now() + ttlSec * 1000 });
}

async function get(key) {
  if (shared) return redis("GET", key);
  const e = memGet(key);
  return e ? e.v : null;
}

async function del(key) {
  if (shared) return redis("DEL", key);
  mem.delete(key);
}

async function incr(key) {
  if (shared) return Number(await redis("INCR", key));
  const e = memGet(key);
  const v = (e ? Number(e.v) : 0) + 1;
  mem.set(key, { v, exp: 0 });
  return v;
}

// Хэш-таблицы: общая база заявок
const memHashes = new Map();
const memHash = (name) => memHashes.get(name) || memHashes.set(name, new Map()).get(name);

async function hset(name, field, value) {
  if (shared) return redis("HSET", name, field, value);
  memHash(name).set(String(field), String(value));
}
async function hget(name, field) {
  if (shared) return redis("HGET", name, field);
  return memHash(name).get(String(field)) ?? null;
}
async function hdel(name, field) {
  if (shared) return redis("HDEL", name, field);
  memHash(name).delete(String(field));
}
async function hgetall(name) {
  if (shared) {
    const flat = (await redis("HGETALL", name)) || [];
    const out = {};
    for (let i = 0; i + 1 < flat.length; i += 2) out[flat[i]] = flat[i + 1];
    return out;
  }
  return Object.fromEntries(memHash(name));
}

module.exports = { hit, set, get, del, incr, hset, hget, hdel, hgetall, shared };
