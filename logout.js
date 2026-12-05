const { authHandler, logout } = require("../../lib/auth");

// POST — выйти: cookie удаляется, а при подключённом Redis сессия отзывается
module.exports = authHandler("POST", async (req, res) => { await logout(req, res); return { ok: true }; });
