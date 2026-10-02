const { userFromRequest } = require("../lib/session");
const { asyncRoute } = require("./asyncRoute");

const requireAuth = asyncRoute(async (req, res, next) => {
  const user = await userFromRequest(req, { includeSessionId: true });
  if (!user) {
    res.status(401).json({ error: "Connexion requise." });
    return;
  }
  req.user = user;
  next();
});

module.exports = { requireAuth };
