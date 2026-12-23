import type { RequestHandler } from "express";
import { Follow } from "../models/Follow.ts";
import { findUserOrThrow } from "../services/userService.ts";
import { failure, success } from "../utils/apiResponse.ts";

type UserIdParams = { userId: string };

// Both actions succeed if there is nothing to change, so a repeated request
// is harmless.

export const followUser: RequestHandler<UserIdParams> = async (req, res) => {
  const user = await findUserOrThrow(req.params.userId);
  if (user.id === req.session.userId) {
    res.json(failure(["You can't follow yourself"]));
    return;
  }

  const follow = { follower: req.session.userId, following: user._id };
  await Follow.updateOne(follow, {}, { upsert: true });
  res.json(success({}));
};

export const unfollowUser: RequestHandler<UserIdParams> = async (req, res) => {
  const user = await findUserOrThrow(req.params.userId);

  await Follow.deleteOne({
    follower: req.session.userId,
    following: user._id,
  });
  res.json(success({}));
};

// The front end expects a plain true or false, without the usual wrapper.
export const isFollowing: RequestHandler<UserIdParams> = async (req, res) => {
  const user = await findUserOrThrow(req.params.userId);

  const follow = await Follow.exists({
    follower: req.session.userId,
    following: user._id,
  });
  res.json(follow !== null);
};
