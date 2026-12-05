// Общая база заявок: Upstash Redis (видна всем), без него — память сервера (временно)
const crypto = require("crypto");
const store = require("./store");
const { evaluateConflicts } = require("./conflict");

const HASH = "sw:apps";
const SEQ = "sw:apps:seq";
const MAX_APPS = 500;
const CATEGORIES = new Set(["road_repair", "water_supply", "sewage", "heating", "electricity_telecom", "landscaping", "other"]);
const URGENCY = new Set(["emergency", "planned", "cosmetic"]);
const FLEX = new Set(["rigid", "moderate", "flexible"]);

const fail = (status, message) => Object.assign(new Error(message), { status });
const str = (v, max) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

function day(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) ? v : null;
}

// Данные из браузера не доверяем: проверяем каждое поле
function sanitize(input) {
  const a = input && typeof input === "object" ? input : {};
  const lat = Number(a.coords?.lat), lon = Number(a.coords?.lon);
  // Грубая рамка Казахстана: защищает от мусора, а не от ошибок пользователя
  if (!(lat >= 40 && lat <= 56 && lon >= 46 && lon <= 88)) throw fail(400, "coords");
  const start = day(a.start_date), end = day(a.end_date);
  if (start && end && end < start) throw fail(400, "dates");
  const location = str(a.location_text, 160);
  const radius = Math.round(Math.min(2000, Math.max(10, Number(a.estimated_radius_m) || 150)));
  return {
    organization: str(a.organization, 120) || "Не указано",
    work_type_label: str(a.work_type_label, 160),
    work_category: CATEGORIES.has(a.work_category) ? a.work_category : "other",
    city: str(a.city, 60),
    location_text: location,
    start_date: start,
    end_date: end,
    urgency: URGENCY.has(a.urgency) ? a.urgency : "planned",
    schedule_flexibility: FLEX.has(a.schedule_flexibility) ? a.schedule_flexibility : "moderate",
    estimated_radius_m: radius,
    needs_human_review: Boolean(a.needs_human_review) || !start || !end || !location,
    ambiguities: (Array.isArray(a.ambiguities) ? a.ambiguities : []).map((x) => str(x, 200)).filter(Boolean).slice(0, 10),
    coords: { lat, lon, precision: "exact" },
  };
}

async function readAll() {
  const raw = await store.hgetall(HASH);
  const rows = [];
  for (const value of Object.values(raw || {})) {
    try { const row = JSON.parse(value); if (row?.application?.id) rows.push(row); } catch {}
  }
  return rows.sort((x, y) => x.application.id - y.application.id);
}

// Статусы считаются заново при каждом чтении: всегда учитывают все заявки
function withStatuses(rows) {
  const { statuses, conflicts } = evaluateConflicts(rows.map((r) => r.application));
  return { rows: rows.map((r) => ({ ...r, status: statuses[r.application.id]?.status || "unverified" })), conflicts };
}

async function create(input, owner) {
  const application = sanitize(input);
  if ((await readAll()).length >= MAX_APPS) throw fail(409, "full");
  const id = await store.incr(SEQ);
  const row = { application: { ...application, id }, owner, created_at: new Date().toISOString() };
  await store.hset(HASH, id, JSON.stringify(row));
  return row;
}

async function remove(id, owner) {
  const raw = await store.hget(HASH, id);
  if (!raw) throw fail(404, "not_found");
  if (JSON.parse(raw).owner !== owner) throw fail(403, "not_owner");
  await store.hdel(HASH, id);
}

const ownerKey = (email) => crypto.createHash("sha256").update(String(email)).digest("hex").slice(0, 32);

module.exports = { readAll, withStatuses, create, remove, sanitize, ownerKey };
