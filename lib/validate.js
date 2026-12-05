const ALLOWED_CATEGORIES = new Set([
  "road_repair",
  "water_supply",
  "sewage",
  "heating",
  "electricity_telecom",
  "landscaping",
  "other",
]);
const ALLOWED_URGENCY = new Set(["emergency", "planned", "cosmetic"]);
const ALLOWED_FLEXIBILITY = new Set(["rigid", "moderate", "flexible"]);
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarDate(value) {
  if (typeof value !== "string" || !DATE_ONLY_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function parseJsonStrictOrExtracted(raw) {
  if (raw && typeof raw === "object") return raw;
  if (typeof raw !== "string") {
    throw new Error("Model output must be a string or object");
  }
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  try {
    return JSON.parse(fenced ? fenced[1] : trimmed);
  } catch {
    throw new Error("Model output is not valid JSON");
  }
}

const cleanString = (value) =>
  typeof value === "string" && value.trim() ? value.trim() : null;

function validateApplicationResponse(rawOutput, { hasDefaultCity = false } = {}) {
  const data = parseJsonStrictOrExtracted(rawOutput);
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Parsed response must be a JSON object");
  }

  const ambiguities = Array.isArray(data.ambiguities)
    ? data.ambiguities.map(cleanString).filter(Boolean)
    : [];
  let needsReview = data.needs_human_review !== false;

  // Добавляет замечание, если модель ещё не писала об этом
  const note = (message, alreadyRe) => {
    const exists = ambiguities.some((a) =>
      alreadyRe ? alreadyRe.test(a) : a === message
    );
    if (!exists) ambiguities.push(message);
  };
  const flag = (message, alreadyRe) => {
    needsReview = true;
    note(message, alreadyRe);
  };

  if (typeof data.needs_human_review !== "boolean") {
    flag("Поле needs_human_review отсутствовало или имело неверный тип");
  }

  const organization = cleanString(data.organization) ?? "Не указано";
  if (organization.toLowerCase() === "не указано") {
    flag("Не указана организация-заявитель", /организац/i);
  }

  const pickEnum = (field, allowed, fallback) => {
    if (allowed.has(data[field])) return data[field];
    flag(`Некорректное значение ${field} — установлено '${fallback}'`);
    return fallback;
  };
  const workCategory = pickEnum("work_category", ALLOWED_CATEGORIES, "other");
  const urgency = pickEnum("urgency", ALLOWED_URGENCY, "planned");
  const flexibility = pickEnum("schedule_flexibility", ALLOWED_FLEXIBILITY, "moderate");

  const workTypeLabel = cleanString(data.work_type_label);
  if (!workTypeLabel) flag("Не указано описание работ");

  const locationText = cleanString(data.location_text);
  if (!locationText) {
    flag("Не указан адрес или ориентир места работ", /адрес|ориентир|мест/i);
  }

  // Город берётся из отдельного поля, а не угадывается по тексту замечаний
  const city = cleanString(data.city);
  if (!city && !hasDefaultCity) {
    flag("Не указан город, базовый город системы не задан", /не указан[^.]*город/i);
  }

  let radius = 150;
  const r = data.estimated_radius_m;
  if (typeof r === "number" && r >= 1 && r <= 5000) {
    radius = Math.round(r);
  } else {
    flag("Радиус некорректен — принято значение по умолчанию 150 м");
  }

  const readDate = (field) => {
    const value = data[field];
    if (value === null || value === undefined || value === "") {
      flag(`Не указана дата ${field}`, /дат|срок/i);
      return null;
    }
    const text = cleanString(value);
    if (text && isValidCalendarDate(text)) return text;
    flag(`Некорректная дата ${field} (${JSON.stringify(value)}) — сброшена в null`);
    return null;
  };
  const startDate = readDate("start_date");
  const endDate = readDate("end_date");
  if (startDate && endDate && endDate < startDate) {
    flag(`Дата окончания (${endDate}) раньше даты начала (${startDate})`, /раньше даты начала/i);
  }

  let confidence = 0;
  const c = data.confidence_score;
  if (typeof c === "number" && c >= 0 && c <= 1) {
    confidence = Number(c.toFixed(2));
  } else {
    flag("Некорректное значение confidence_score — установлено 0");
  }

  return {
    organization,
    work_category: workCategory,
    work_type_label: workTypeLabel ?? "Не указано",
    city,
    location_text: locationText,
    estimated_radius_m: radius,
    start_date: startDate,
    end_date: endDate,
    urgency,
    schedule_flexibility: flexibility,
    confidence_score: confidence,
    needs_human_review: needsReview,
    ambiguities,
  };
}

module.exports = { validateApplicationResponse };
