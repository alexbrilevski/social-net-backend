import { Router } from "express";
import {
  followUser,
  isFollowing,
  unfollowUser,
} from "../controllers/followController.ts";
import { requireAuth } from "../middleware/requireAuth.ts";

export const followRouter = Router();

followRouter.get("/:userId", requireAuth, isFollowing);
followRouter.post("/:userId", requireAuth, followUser);
followRouter.delete("/:userId", requireAuth, unfollowUser);
