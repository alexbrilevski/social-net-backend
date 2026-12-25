import { model, Schema } from "mongoose";

const CAPTCHA_TTL_MS = 5 * 60 * 1000;

const captchaSchema = new Schema({
  text: { type: String, required: true },
  expiresAt: {
    type: Date,
    required: true,
    default: () => new Date(Date.now() + CAPTCHA_TTL_MS),
  },
});

// MongoDB removes expired documents itself, about once a minute.
captchaSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Captcha = model("Captcha", captchaSchema);
