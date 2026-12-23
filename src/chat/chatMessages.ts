import { ChatMessage } from "../models/ChatMessage.ts";
import { User } from "../models/User.ts";
import { getPhotoUrls } from "../services/photoService.ts";

export const MAX_MESSAGE_LENGTH = 1000;
const HISTORY_SIZE = 100;

// The format of the original API.
export type ChatMessageData = {
  message: string;
  photo: string | null;
  userId: string;
  userName: string;
};

type UserFields = {
  id: string;
  fullName: string;
  photos?: { small?: string | null } | null;
};

const format = (body: string, user: UserFields): ChatMessageData => ({
  message: body,
  photo: getPhotoUrls(user.photos).small,
  userId: user.id,
  userName: user.fullName,
});

// Returns null for empty or too long messages.
export const saveMessage = async (userId: string, text: string) => {
  const body = text.trim();
  if (!body || body.length > MAX_MESSAGE_LENGTH) return null;

  const user = await User.findById(userId);
  if (!user) return null;

  await ChatMessage.create({ user: user._id, body });
  return format(body, user);
};

// The latest messages, oldest first. Messages of deleted users are left out.
export const getHistory = async (): Promise<ChatMessageData[]> => {
  const messages = await ChatMessage.find()
    .sort({ _id: -1 })
    .limit(HISTORY_SIZE);
  const users = await User.find({
    _id: { $in: messages.map((message) => message.user) },
  });
  const usersById = new Map(users.map((user) => [user.id, user]));

  return messages.reverse().flatMap((message) => {
    const user = usersById.get(message.user.toString());
    return user ? [format(message.body, user)] : [];
  });
};
