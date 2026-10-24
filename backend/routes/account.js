const { Router } = require("express");

const { asyncRoute } = require("../middleware/asyncRoute");
const { requireAuth } = require("../middleware/requireAuth");
const accountService = require("../services/account/accountService");
const billingService = require("../services/account/billingService");
const credentialService = require("../services/account/credentialService");

const accountRouter = Router();

accountRouter.use(requireAuth);

accountRouter.get("/settings", asyncRoute(async (req, res) => {
  const settings = await accountService.getSettings(req.user.id);
  res.json({ settings });
}));

accountRouter.get("/billing", asyncRoute(async (req, res) => {
  const billing = await billingService.getBillingSummary(req.user.id);
  res.json({ billing });
}));

accountRouter.get("/credentials/catalog", asyncRoute(async (_req, res) => {
  res.json({ slots: credentialService.listByokCatalog() });
}));

accountRouter.get("/credentials", asyncRoute(async (req, res) => {
  const credentials = await credentialService.listMaskedCredentials(req.user.id);
  res.json({ credentials });
}));

accountRouter.put("/credentials", asyncRoute(async (req, res) => {
  const credential = await credentialService.upsertCredential(req.user.id, req.body ?? {});
  res.json({ credential });
}));

accountRouter.delete("/credentials/:providerCode/:lane", asyncRoute(async (req, res) => {
  await credentialService.deleteCredential(
    req.user.id,
    req.params.providerCode,
    req.params.lane,
  );
  res.json({ ok: true });
}));

accountRouter.patch("/settings", asyncRoute(async (req, res) => {
  const settings = await accountService.updateSettings(req.user.id, req.body);
  res.json({ settings });
}));

accountRouter.post("/password", asyncRoute(async (req, res) => {
  await accountService.changePassword(req.user.id, req.body, req, res);
  res.json({ ok: true });
}));

accountRouter.delete("/", asyncRoute(async (req, res) => {
  await accountService.deleteAccount(req.user.id, req.body, req, res);
  res.json({ ok: true });
}));

accountRouter.get("/sessions", asyncRoute(async (req, res) => {
  const sessions = await accountService.listSessions(req.user.id);
  const currentSessionId = req.user.sessionId ?? null;
  res.json({
    sessions: sessions.map((session) => ({
      ...session,
      current: session.id === currentSessionId,
    })),
  });
}));

accountRouter.delete("/sessions", asyncRoute(async (req, res) => {
  await accountService.deleteOtherSessions(req.user.id, req.user.sessionId);
  res.json({ ok: true });
}));

accountRouter.delete("/sessions/:sessionId", asyncRoute(async (req, res) => {
  await accountService.deleteSession(
    req.user.id,
    req.params.sessionId,
    req.user.sessionId,
  );
  res.json({ ok: true });
}));

module.exports = { accountRouter };
