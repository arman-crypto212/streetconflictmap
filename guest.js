const { authHandler, guestSession, demoEnabled } = require("../../lib/auth");

const login = authHandler("POST", (req, res) => guestSession(req, res));

// GET — включён ли демо-режим (для кнопки на странице входа)
// POST — войти гостем
module.exports = async function handler(req, res) {
  if (req.method === "GET") {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ demo: demoEnabled() });
  }
  return login(req, res);
};
