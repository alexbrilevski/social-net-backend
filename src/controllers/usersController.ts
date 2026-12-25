import type { RequestHandler } from "express";
import type { QueryFilter } from "mongoose";
import { Follow } from "../models/Follow.ts";
import { User } from "../models/User.ts";
import { usersQuerySchema } from "../schemas/usersSchemas.ts";
import { getPhotoUrls } from "../services/photoService.ts";
import { getErrorMessages } from "../utils/validation.ts";

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getFollowedIds = async (userId: string | undefined) => {
  if (!userId) return new Set<string>();

  const ids = await Follow.find({ follower: userId }).distinct("following");
  return new Set(ids.map((id) => id.toString()));
};

// The front end expects this response format instead of the usual wrapper.
export const getUsers: RequestHandler = async (req, res) => {
  const result = usersQuerySchema.safeParse(req.query);
  if (!result.success) {
    const error = getErrorMessages(result.error).join(". ");
    res.json({ items: [], totalCount: 0, error });
    return;
  }
  const { page, count, term, friend } = result.data;
  const followedIds = await getFollowedIds(req.session.userId);

  const filter: QueryFilter<typeof User> = {};
  if (term) {
    filter.fullName = { $regex: escapeRegExp(term), $options: "i" };
  }
  // True means only followed users, false only the others. Guests follow no one.
  if (friend !== undefined) {
    filter._id = { [friend ? "$in" : "$nin"]: [...followedIds] };
  }

  const [users, totalCount] = await Promise.all([
    User.find(filter)
      .sort({ _id: -1 })
      .skip((page - 1) * count)
      .limit(count),
    User.countDocuments(filter),
  ]);

  res.json({
    items: users.map((user) => ({
      id: user.id,
      name: user.fullName,
      status: user.status || null,
      photos: getPhotoUrls(user.photos),
      followed: followedIds.has(user.id),
    })),
    totalCount,
    error: null,
  });
};
