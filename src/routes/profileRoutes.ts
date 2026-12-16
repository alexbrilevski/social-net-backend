import { Router } from "express";
import {
  getProfile,
  getStatus,
  updatePhoto,
  updateProfile,
  updateStatus,
} from "../controllers/profileController.ts";
import { requireAuth } from "../middleware/requireAuth.ts";
import { uploadImage } from "../middleware/uploadImage.ts";

export const profileRouter = Router();

profileRouter.put("/", requireAuth, updateProfile);
profileRouter.put("/status", requireAuth, updateStatus);
profileRouter.put("/photo", requireAuth, uploadImage, updatePhoto);
profileRouter.get("/status/:userId", getStatus);
profileRouter.get("/:userId", getProfile);
