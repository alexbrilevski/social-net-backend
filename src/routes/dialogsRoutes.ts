import { Router } from "express";
import {
  countNewMessages,
  deleteMessage,
  getMessages,
  getNewMessages,
  isMessageViewed,
  listDialogs,
  markAsSpam,
  restoreMessage,
  sendMessage,
  startDialog,
} from "../controllers/dialogsController.ts";
import { requireAuth } from "../middleware/requireAuth.ts";

export const dialogsRouter = Router();

dialogsRouter.use(requireAuth);

dialogsRouter.get("/", listDialogs);
dialogsRouter.get("/messages/new/count", countNewMessages);
dialogsRouter.get("/messages/:messageId/viewed", isMessageViewed);
dialogsRouter.post("/messages/:messageId/spam", markAsSpam);
dialogsRouter.put("/messages/:messageId/restore", restoreMessage);
dialogsRouter.delete("/messages/:messageId", deleteMessage);
dialogsRouter.put("/:userId", startDialog);
dialogsRouter.get("/:userId/messages", getMessages);
dialogsRouter.post("/:userId/messages", sendMessage);
dialogsRouter.get("/:userId/messages/new", getNewMessages);
