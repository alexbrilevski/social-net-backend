import createHttpError from "http-errors";
import { isValidObjectId, Types } from "mongoose";
import { Dialog } from "../models/Dialog.ts";
import { Message } from "../models/Message.ts";
import { User } from "../models/User.ts";
import { getPhotoUrls } from "./photoService.ts";

type MessageFields = {
  id: string;
  body: string;
  viewed: boolean;
  createdAt: Date;
  sender: Types.ObjectId;
  recipient: Types.ObjectId;
};

// Messages between two users that the first one hasn't hidden.
export const conversationFilter = (userId: string, companionId: string) => ({
  $or: [
    { sender: userId, recipient: companionId },
    { sender: companionId, recipient: userId },
  ],
  hiddenFor: { $ne: userId },
});

// Moves the conversation to the top of the user's list, creating it if needed.
export const touchDialog = (owner: string, companion: string, date: Date) =>
  Dialog.updateOne(
    { owner, companion },
    { $set: { lastActivityAt: date } },
    { upsert: true },
  );

// Opening a conversation means the user has seen the messages sent to them.
export const markAsViewed = (userId: string, companionId: string) =>
  Message.updateMany(
    { sender: companionId, recipient: userId, viewed: false },
    { $set: { viewed: true } },
  );

export const formatMessages = async (messages: MessageFields[]) => {
  const userIds = new Set(
    messages.flatMap((message) => [
      message.sender.toString(),
      message.recipient.toString(),
    ]),
  );
  const users = await User.find({ _id: { $in: [...userIds] } });
  const names = new Map(users.map((user) => [user.id, user.fullName]));

  return messages.map((message) => ({
    id: message.id,
    body: message.body,
    addedAt: message.createdAt,
    senderId: message.sender.toString(),
    senderName: names.get(message.sender.toString()) ?? "",
    recipientId: message.recipient.toString(),
    viewed: message.viewed,
  }));
};

// Only the sender and the recipient can see that a message exists.
export const findMessageOrThrow = async (messageId: string, userId: string) => {
  const message = isValidObjectId(messageId)
    ? await Message.findOne({
        _id: messageId,
        $or: [{ sender: userId }, { recipient: userId }],
      })
    : null;
  if (!message) {
    throw createHttpError(404, "Message not found");
  }
  return message;
};

export const getDialogs = async (userId: string) => {
  const owner = new Types.ObjectId(userId);
  const [dialogs, unread, lastReceived] = await Promise.all([
    Dialog.find({ owner }).sort({ lastActivityAt: -1 }),
    Message.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { recipient: owner, viewed: false, hiddenFor: { $ne: owner } } },
      { $group: { _id: "$sender", count: { $sum: 1 } } },
    ]),
    Message.aggregate<{ _id: Types.ObjectId; date: Date }>([
      { $match: { recipient: owner } },
      { $group: { _id: "$sender", date: { $max: "$createdAt" } } },
    ]),
  ]);

  const companions = await User.find({
    _id: { $in: dialogs.map((dialog) => dialog.companion) },
  });
  const usersById = new Map(companions.map((user) => [user.id, user]));
  const unreadBySender = new Map(unread.map((u) => [u._id.toString(), u.count]));
  const lastBySender = new Map(
    lastReceived.map((last) => [last._id.toString(), last.date]),
  );

  return dialogs.flatMap((dialog) => {
    const companionId = dialog.companion.toString();
    const companion = usersById.get(companionId);
    // Conversations with deleted users are left out.
    if (!companion) return [];

    const newMessagesCount = unreadBySender.get(companionId) ?? 0;
    return [
      {
        id: companionId,
        userName: companion.fullName,
        hasNewMessages: newMessagesCount > 0,
        newMessagesCount,
        lastDialogActivityDate: dialog.lastActivityAt,
        lastUserActivityDate: lastBySender.get(companionId) ?? null,
        photos: getPhotoUrls(companion.photos),
      },
    ];
  });
};
