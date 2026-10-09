const { Router } = require("express");

const { asyncRoute } = require("../middleware/asyncRoute");
const { requireAuth } = require("../middleware/requireAuth");
const conversationService = require("../services/conversations/conversationService");

const conversationsRouter = Router();

conversationsRouter.use(requireAuth);

conversationsRouter.get("/", asyncRoute(async (req, res) => {
  const conversations = await conversationService.listConversations(req.user.id);
  res.json({ conversations });
}));

conversationsRouter.post("/", asyncRoute(async (req, res) => {
  const conversation = await conversationService.createConversation(req.user.id, req.body);
  res.status(201).json({ conversation });
}));

conversationsRouter.get("/:conversationId", asyncRoute(async (req, res) => {
  const payload = await conversationService.getConversation(req.user.id, req.params.conversationId);
  res.json(payload);
}));

conversationsRouter.patch("/:conversationId", asyncRoute(async (req, res) => {
  const conversation = await conversationService.updateConversation(
    req.user.id,
    req.params.conversationId,
    req.body,
  );
  res.json({ conversation });
}));

conversationsRouter.delete("/:conversationId", asyncRoute(async (req, res) => {
  await conversationService.deleteConversation(req.user.id, req.params.conversationId);
  res.json({ ok: true });
}));

conversationsRouter.post("/:conversationId/messages/truncate", asyncRoute(async (req, res) => {
  await conversationService.truncateMessagesFrom(
    req.user.id,
    req.params.conversationId,
    req.body.fromMessageId,
  );
  res.json({ ok: true });
}));

conversationsRouter.post("/:conversationId/messages", asyncRoute(async (req, res) => {
  const message = await conversationService.appendMessage(
    req.user.id,
    req.params.conversationId,
    req.body,
  );
  res.status(201).json({ message });
}));

conversationsRouter.patch("/:conversationId/messages/:messageId", asyncRoute(async (req, res) => {
  const message = await conversationService.updateMessage(
    req.user.id,
    req.params.conversationId,
    req.params.messageId,
    req.body,
  );
  res.json({ message });
}));

module.exports = { conversationsRouter };
