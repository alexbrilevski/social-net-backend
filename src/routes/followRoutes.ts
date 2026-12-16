import { Router } from "express";
import { followUser, unfollowUser } from "../controllers/followController.ts";
import { requireAuth } from "../middleware/requireAuth.ts";

export const followRouter = Router();

followRouter.post("/:userId", requireAuth, followUser);
followRouter.delete("/:userId", requireAuth, unfollowUser);
