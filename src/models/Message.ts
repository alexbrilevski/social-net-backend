import { model, Schema } from "mongoose";

const userReference = {
  type: Schema.Types.ObjectId,
  ref: "User",
  required: true,
} as const;

const messageSchema = new Schema(
  {
    sender: userReference,
    recipient: userReference,
    body: { type: String, required: true },
    viewed: { type: Boolean, default: false },
    // Users who deleted the message or marked it as spam no longer see it.
    hiddenFor: [{ type: Schema.Types.ObjectId, ref: "User" }],
    markedAsSpam: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

messageSchema.index({ sender: 1, recipient: 1, _id: -1 });
messageSchema.index({ recipient: 1, viewed: 1 });

export const Message = model("Message", messageSchema);
