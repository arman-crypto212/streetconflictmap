const { authHandler, verifyLoginCode } = require("../../lib/auth");

// POST { email, code } — проверить код и открыть сессию (HttpOnly-cookie)
module.exports = authHandler("POST", (req, res) => verifyLoginCode(req, res));
