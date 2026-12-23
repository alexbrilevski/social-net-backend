import type { RequestHandler } from "express";
import { Message } from "../models/Message.ts";
import {
  messagesQuerySchema,
  newMessagesQuerySchema,
  sendMessageSchema,
} from "../schemas/dialogsSchemas.ts";
import {
  conversationFilter,
  findMessageOrThrow,
  formatMessages,
  getDialogs,
  markAsViewed,
  touchDialog,
} from "../services/dialogService.ts";
import { findUserOrThrow } from "../services/userService.ts";
import { failure, success } from "../utils/apiResponse.ts";
import { getErrorMessages } from "../utils/validation.ts";

type UserIdParams = { userId: string };
type MessageIdParams = { messageId: string };

const MAX_NEW_MESSAGES = 100;
const CANT_MESSAGE_YOURSELF = "You can't message yourself";

// These handlers run after requireAuth, so the session has a user id.
const getUserId = (session: { userId?: string }) => session.userId as string;

export const listDialogs: RequestHandler = async (req, res) => {
  res.json(await getDialogs(getUserId(req.session)));
};

export const startDialog: RequestHandler<UserIdParams> = async (req, res) => {
  const userId = getUserId(req.session);
  const companion = await findUserOrThrow(req.params.userId);
  if (companion.id === userId) {
    res.json(failure([CANT_MESSAGE_YOURSELF]));
    return;
  }

  await touchDialog(userId, companion.id, new Date());
  res.json(success({}));
};

export const getMessages: RequestHandler<UserIdParams> = async (req, res) => {
  const result = messagesQuerySchema.safeParse(req.query);
  if (!result.success) {
    const error = getErrorMessages(result.error).join(". ");
    res.json({ items: [], totalCount: 0, error });
    return;
  }
  const { page, count } = result.data;
  const userId = getUserId(req.session);
  const companion = await findUserOrThrow(req.params.userId);
  const filter = conversationFilter(userId, companion.id);

  // Page 1 has the newest messages, but each page is in time order.
  const [messages, totalCount] = await Promise.all([
    Message.find(filter)
      .sort({ _id: -1 })
      .skip((page - 1) * count)
      .limit(count),
    Message.countDocuments(filter),
    markAsViewed(userId, companion.id),
  ]);

  res.json({
    items: await formatMessages(messages.reverse()),
    totalCount,
    error: null,
  });
};

export const getNewMessages: RequestHandler<UserIdParams> = async (
  req,
  res,
) => {
  const result = newMessagesQuerySchema.safeParse(req.query);
  if (!result.success) {
    res.json(failure(getErrorMessages(result.error)));
    return;
  }
  const userId = getUserId(req.session);
  const companion = await findUserOrThrow(req.params.userId);

  const [messages] = await Promise.all([
    Message.find({
      ...conversationFilter(userId, companion.id),
      createdAt: { $gt: result.data.newerThen },
    })
      .sort({ _id: 1 })
      .limit(MAX_NEW_MESSAGES),
    markAsViewed(userId, companion.id),
  ]);

  res.json(await formatMessages(messages));
};

export const sendMessage: RequestHandler<UserIdParams> = async (req, res) => {
  const result = sendMessageSchema.safeParse(req.body);
  if (!result.success) {
    res.json(failure(getErrorMessages(result.error)));
    return;
  }
  const userId = getUserId(req.session);
  const recipient = await findUserOrThrow(req.params.userId);
  if (recipient.id === userId) {
    res.json(failure([CANT_MESSAGE_YOURSELF]));
    return;
  }

  const message = await Message.create({
    sender: userId,
    recipient: recipient.id,
    body: result.data.body,
  });
  await Promise.all([
    touchDialog(userId, recipient.id, message.createdAt),
    touchDialog(recipient.id, userId, message.createdAt),
  ]);

  const [formatted] = await formatMessages([message]);
  res.json(success({ message: formatted }));
};

// The front end expects a plain number, without the usual wrapper.
export const countNewMessages: RequestHandler = async (req, res) => {
  const userId = getUserId(req.session);
  const count = await Message.countDocuments({
    recipient: userId,
    viewed: false,
    hiddenFor: { $ne: userId },
  });
  res.json(count);
};

export const isMessageViewed: RequestHandler<MessageIdParams> = async (
  req,
  res,
) => {
  const message = await findMessageOrThrow(
    req.params.messageId,
    getUserId(req.session),
  );
  res.json(message.viewed);
};

export const markAsSpam: RequestHandler<MessageIdParams> = async (req, res) => {
  const userId = getUserId(req.session);
  const message = await findMessageOrThrow(req.params.messageId, userId);
  if (message.recipient.toString() !== userId) {
    res.json(failure(["You can only mark messages sent to you as spam"]));
    return;
  }

  await message.updateOne({
    $set: { markedAsSpam: true },
    $addToSet: { hiddenFor: userId },
  });
  res.json(success({}));
};

// Deletes the message only for the current user, not for the other one.
export const deleteMessage: RequestHandler<MessageIdParams> = async (
  req,
  res,
) => {
  const userId = getUserId(req.session);
  const message = await findMessageOrThrow(req.params.messageId, userId);

  await message.updateOne({ $addToSet: { hiddenFor: userId } });
  res.json(success({}));
};

// Brings back a message the current user deleted or marked as spam.
export const restoreMessage: RequestHandler<MessageIdParams> = async (
  req,
  res,
) => {
  const userId = getUserId(req.session);
  const message = await findMessageOrThrow(req.params.messageId, userId);

  const update: Record<string, unknown> = { $pull: { hiddenFor: userId } };
  if (message.recipient.toString() === userId) {
    update.$set = { markedAsSpam: false };
  }
  await message.updateOne(update);
  res.json(success({}));
};
