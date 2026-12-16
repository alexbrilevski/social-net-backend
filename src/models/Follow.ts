import { model, Schema } from "mongoose";

const userReference = {
  type: Schema.Types.ObjectId,
  ref: "User",
  required: true,
} as const;

const followSchema = new Schema(
  {
    follower: userReference,
    following: userReference,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

followSchema.index({ follower: 1, following: 1 }, { unique: true });

export const Follow = model("Follow", followSchema);
