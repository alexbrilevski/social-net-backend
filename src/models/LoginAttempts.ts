import { model, Schema } from "mongoose";

const loginAttemptsSchema = new Schema({
  // User id, or the entered email when there is no such user.
  _id: { type: String, required: true },
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true },
});

loginAttemptsSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const LoginAttempts = model("LoginAttempts", loginAttemptsSchema);
