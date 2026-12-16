import type { RequestHandler } from "express";
import createHttpError from "http-errors";
import { isValidObjectId } from "mongoose";
import { User } from "../models/User.ts";
import { profileSchema, statusSchema } from "../schemas/profileSchemas.ts";
import {
  createAvatar,
  deletePhotos,
  getPhotoUrls,
  savePhotos,
} from "../services/photoService.ts";
import { failure, success } from "../utils/apiResponse.ts";
import { getErrorMessages } from "../utils/validation.ts";

type UserIdParams = { userId: string };

const findUser = async (userId: string) => {
  const user = isValidObjectId(userId) ? await User.findById(userId) : null;
  if (!user) {
    throw createHttpError(404, "User not found");
  }
  return user;
};

// The front end expects the profile and status themselves, without the usual
// response wrapper.

export const getProfile: RequestHandler<UserIdParams> = async (req, res) => {
  const user = await findUser(req.params.userId);

  res.json({
    userId: user.id,
    fullName: user.fullName,
    aboutMe: user.aboutMe,
    lookingForAJob: user.lookingForAJob,
    lookingForAJobDescription: user.lookingForAJobDescription,
    contacts: user.contacts,
    photos: getPhotoUrls(user.photos),
  });
};

export const getStatus: RequestHandler<UserIdParams> = async (req, res) => {
  const user = await findUser(req.params.userId);
  res.json(user.status);
};

export const updateProfile: RequestHandler = async (req, res) => {
  const result = profileSchema.safeParse(req.body);
  if (!result.success) {
    res.json(failure(getErrorMessages(result.error)));
    return;
  }

  await User.updateOne({ _id: req.session.userId }, { $set: result.data });
  res.json(success({}));
};

export const updateStatus: RequestHandler = async (req, res) => {
  const result = statusSchema.safeParse(req.body);
  if (!result.success) {
    res.json(failure(getErrorMessages(result.error)));
    return;
  }

  await User.updateOne({ _id: req.session.userId }, { $set: result.data });
  res.json(success({}));
};

export const updatePhoto: RequestHandler = async (req, res) => {
  const images = req.file && (await createAvatar(req.file.buffer));
  if (!images) {
    res.json(failure(["Image must be a valid JPEG, PNG, WebP or GIF file"]));
    return;
  }

  const photos = await savePhotos(images);
  const previousUser = await User.findOneAndUpdate(
    { _id: req.session.userId },
    { $set: { photos } },
    { returnDocument: "before" },
  ).catch(async (error: unknown) => {
    await deletePhotos(photos);
    throw error;
  });

  if (previousUser) {
    await deletePhotos(previousUser.photos);
  }
  res.json(success({ photos: getPhotoUrls(photos) }));
};
