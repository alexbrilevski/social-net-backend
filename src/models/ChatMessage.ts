import { model, Schema } from "mongoose";

const chatMessageSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const ChatMessage = model("ChatMessage", chatMessageSchema);
