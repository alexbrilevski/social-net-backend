import type { RequestHandler } from "express";
import createHttpError from "http-errors";
import { User } from "../models/User.ts";

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const { userId } = req.session;
  // The user could have been deleted while the session is still active.
  if (!userId || !(await User.exists({ _id: userId }))) {
    throw createHttpError(401, "You are not authorized");
  }
  next();
};
