import { model, Schema } from "mongoose";

const userSchema = new Schema(
  {
    email: { type: String, required: true },
    login: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

// Strength 2 ignores letter case, so "Alex" and "alex" are the same login.
export const caseInsensitive = { locale: "en", strength: 2 } as const;

userSchema.index({ email: 1 }, { unique: true, collation: caseInsensitive });
userSchema.index({ login: 1 }, { unique: true, collation: caseInsensitive });

export const User = model("User", userSchema);
