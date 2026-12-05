const { authHandler, sendLoginCode } = require("../../lib/auth");

// POST { email } — отправить код. Challenge уходит в HttpOnly-cookie.
module.exports = authHandler("POST", (req, res) => sendLoginCode(req, res));
