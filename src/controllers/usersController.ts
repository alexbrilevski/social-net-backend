import type { RequestHandler } from "express";
import { Follow } from "../models/Follow.ts";
import { User } from "../models/User.ts";
import { usersQuerySchema } from "../schemas/usersSchemas.ts";
import { getPhotoUrls } from "../services/photoService.ts";
import { getErrorMessages } from "../utils/validation.ts";

// The front end expects this response format instead of the usual wrapper.
export const getUsers: RequestHandler = async (req, res) => {
  const result = usersQuerySchema.safeParse(req.query);
  if (!result.success) {
    const error = getErrorMessages(result.error).join(". ");
    res.json({ items: [], totalCount: 0, error });
    return;
  }
  const { page, count } = result.data;
  const { userId } = req.session;

  // Signed-in users don't see themselves, because they can't follow themselves.
  const filter = userId ? { _id: { $ne: userId } } : {};
  const [users, totalCount] = await Promise.all([
    User.find(filter)
      .sort({ _id: -1 })
      .skip((page - 1) * count)
      .limit(count),
    User.countDocuments(filter),
  ]);

  const follows = userId
    ? await Follow.find({
        follower: userId,
        following: { $in: users.map((user) => user._id) },
      })
    : [];
  const followedIds = new Set(
    follows.map((follow) => follow.following.toString()),
  );

  res.json({
    items: users.map((user) => ({
      id: user.id,
      name: user.fullName,
      status: user.status,
      photos: getPhotoUrls(user.photos),
      followed: followedIds.has(user.id),
    })),
    totalCount,
    error: null,
  });
};
