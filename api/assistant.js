const { evaluateConflicts } = require("../lib/conflict");
const { requireUser } = require("../lib/auth");
const apps = require("../lib/apps");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  // Только для вошедших и только со своего сайта
  const user = await requireUser(req, res);
  if (!user) return;

  const message = String(req.body?.message || "").trim();
  // Заявки из общей базы, а не из браузера
  let applications = [];
  try { applications = (await apps.readAll()).map((r) => r.application); }
  catch (e) { console.error("assistant apps: " + e.message); }
  if (!message) return res.status(400).json({ error: "Введите вопрос" });

  const { conflicts, unlocated_ids } = evaluateConflicts(applications);

  const systemPrompt = [
    "Ты — ИИ-ассистент координации городских работ в г. Кызылорда.",
    "Отвечай кратко и по делу на том же языке, на котором задан вопрос (русский или казахский).",
    "Опирайся только на переданные данные заявок и конфликтов; если данных не хватает, так и скажи.",
    `Заявки (${applications.length}): ${JSON.stringify(applications.slice(-25))}`,
    `Конфликты: ${JSON.stringify(conflicts)}`,
    `Не привязаны к месту (unlocated_ids): ${JSON.stringify(unlocated_ids)}`,
  ].join("\n");

  // На Vercel localhost недоступен: нужен внешний адрес Ollama в OLLAMA_URL
  const ollamaUrl = process.env.OLLAMA_URL;
  if (!ollamaUrl) {
    return res.status(503).json({ error: "Ассистент не настроен: задайте OLLAMA_URL в настройках Vercel" });
  }
  const model = process.env.OLLAMA_MODEL || "qwen3.8:27b";

  try {
    const r = await fetch(ollamaUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message },
        ],
        stream: false,
        think: false,
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!r.ok) return res.status(502).json({ error: `Ошибка модели: ${r.status}` });
    const data = await r.json();
    return res.status(200).json({ reply: data.message?.content || "Пустой ответ модели" });
  } catch (e) {
    console.error("assistant: " + e.message);
    const why = e.name === "TimeoutError" ? "Модель не ответила вовремя" : "Нет связи с моделью";
    return res.status(502).json({ error: `${why}. Проверьте OLLAMA_URL.` });
  }
};
