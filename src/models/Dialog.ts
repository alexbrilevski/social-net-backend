import { model, Schema } from "mongoose";

const userReference = {
  type: Schema.Types.ObjectId,
  ref: "User",
  required: true,
} as const;

// Each user has their own entry for a conversation, so each can have their own
// order of conversations.
const dialogSchema = new Schema({
  owner: userReference,
  companion: userReference,
  lastActivityAt: { type: Date, required: true },
});

dialogSchema.index({ owner: 1, companion: 1 }, { unique: true });
dialogSchema.index({ owner: 1, lastActivityAt: -1 });

export const Dialog = model("Dialog", dialogSchema);
