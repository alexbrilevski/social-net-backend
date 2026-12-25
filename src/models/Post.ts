import { model, Schema } from "mongoose";

const postSchema = new Schema(
  {
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true },
    // Users who liked the post, each at most once.
    likes: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

postSchema.index({ author: 1, _id: -1 });

export const Post = model("Post", postSchema);
