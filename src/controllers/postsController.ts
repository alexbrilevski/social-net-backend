import type { RequestHandler } from "express";
import createHttpError from "http-errors";
import { isValidObjectId, type Types } from "mongoose";
import { Post } from "../models/Post.ts";
import { paginationSchema } from "../schemas/paginationSchema.ts";
import { createPostSchema } from "../schemas/postsSchemas.ts";
import { findUserOrThrow } from "../services/userService.ts";
import { failure, success } from "../utils/apiResponse.ts";
import { getErrorMessages } from "../utils/validation.ts";

type UserIdParams = { userId: string };
type PostIdParams = { postId: string };

type PostFields = {
  id: string;
  text: string;
  likes: Types.ObjectId[];
  createdAt: Date;
};

// Uses the field names of the front end's PostType.
const formatPost = (post: PostFields, userId: string | undefined) => ({
  id: post.id,
  postText: post.text,
  likesCount: post.likes.length,
  likedByMe: userId ? post.likes.some((id) => id.toString() === userId) : false,
  addedAt: post.createdAt,
});

const findPostOrThrow = async (postId: string) => {
  const post = isValidObjectId(postId) ? await Post.findById(postId) : null;
  if (!post) {
    throw createHttpError(404, "Post not found");
  }
  return post;
};

// The same list format as the users list.
export const getPosts: RequestHandler<UserIdParams> = async (req, res) => {
  const result = paginationSchema.safeParse(req.query);
  if (!result.success) {
    const error = getErrorMessages(result.error).join(". ");
    res.json({ items: [], totalCount: 0, error });
    return;
  }
  const { page, count } = result.data;
  const author = await findUserOrThrow(req.params.userId);

  const [posts, totalCount] = await Promise.all([
    Post.find({ author: author._id })
      .sort({ _id: -1 })
      .skip((page - 1) * count)
      .limit(count),
    Post.countDocuments({ author: author._id }),
  ]);

  res.json({
    items: posts.map((post) => formatPost(post, req.session.userId)),
    totalCount,
    error: null,
  });
};

export const createPost: RequestHandler = async (req, res) => {
  const result = createPostSchema.safeParse(req.body);
  if (!result.success) {
    res.json(failure(getErrorMessages(result.error)));
    return;
  }

  const post = await Post.create({
    author: req.session.userId,
    text: result.data.postText,
  });
  res.json(success({ post: formatPost(post, req.session.userId) }));
};

export const deletePost: RequestHandler<PostIdParams> = async (req, res) => {
  const post = await findPostOrThrow(req.params.postId);
  // Someone else's post looks the same as a missing one.
  if (post.author.toString() !== req.session.userId) {
    throw createHttpError(404, "Post not found");
  }

  await post.deleteOne();
  res.json(success({}));
};

// Liking or unliking twice changes nothing, so a repeated request is harmless.

export const likePost: RequestHandler<PostIdParams> = async (req, res) => {
  const post = await findPostOrThrow(req.params.postId);

  await post.updateOne({ $addToSet: { likes: req.session.userId } });
  res.json(success({}));
};

export const unlikePost: RequestHandler<PostIdParams> = async (req, res) => {
  const post = await findPostOrThrow(req.params.postId);

  await post.updateOne({ $pull: { likes: req.session.userId } });
  res.json(success({}));
};
