import createHttpError from "http-errors";
import { isValidObjectId } from "mongoose";
import { User } from "../models/User.ts";

export const findUserOrThrow = async (userId: string) => {
  const user = isValidObjectId(userId) ? await User.findById(userId) : null;
  if (!user) {
    throw createHttpError(404, "User not found");
  }
  return user;
};
