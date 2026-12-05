const { getUserFromRequest } = require("../../lib/auth");

// GET — кто вошёл. Страницы проверяют сессию через этот адрес.
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    const user = await getUserFromRequest(req);
    if (!user) return res.status(401).json({ error: "Не выполнен вход" });
    return res.status(200).json({ email: user.email, guest: user.guest, exp: user.exp });
  } catch (e) {
    return res.status(e.status || 500).json({ error: e.message });
  }
};
