import { Router } from "express";
import {
  getProfile,
  getStatus,
  updateProfile,
  updateStatus,
} from "../controllers/profileController.ts";
import { requireAuth } from "../middleware/requireAuth.ts";

export const profileRouter = Router();

profileRouter.put("/", requireAuth, updateProfile);
profileRouter.put("/status", requireAuth, updateStatus);
profileRouter.get("/status/:userId", getStatus);
profileRouter.get("/:userId", getProfile);
