import { Router } from "express";
import {
  getProfile,
  getStatus,
  updatePhoto,
  updateProfile,
  updateStatus,
} from "../controllers/profileController.ts";
import {
  createPost,
  deletePost,
  getPosts,
  likePost,
  unlikePost,
} from "../controllers/postsController.ts";
import { requireAuth } from "../middleware/requireAuth.ts";
import { uploadImage } from "../middleware/uploadImage.ts";

export const profileRouter = Router();

profileRouter.put("/", requireAuth, updateProfile);
profileRouter.put("/status", requireAuth, updateStatus);
profileRouter.put("/photo", requireAuth, uploadImage, updatePhoto);
profileRouter.post("/posts", requireAuth, createPost);
profileRouter.delete("/posts/:postId", requireAuth, deletePost);
profileRouter.put("/posts/:postId/like", requireAuth, likePost);
profileRouter.delete("/posts/:postId/like", requireAuth, unlikePost);
profileRouter.get("/status/:userId", getStatus);
profileRouter.get("/:userId/posts", getPosts);
profileRouter.get("/:userId", getProfile);
