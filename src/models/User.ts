import { model, Schema } from "mongoose";

export const CONTACT_NAMES = [
  "github",
  "vk",
  "facebook",
  "instagram",
  "twitter",
  "website",
  "youtube",
  "mainLink",
] as const;

export type ContactName = (typeof CONTACT_NAMES)[number];

const text = { type: String, default: "" };

const userSchema = new Schema(
  {
    email: { type: String, required: true },
    login: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
    fullName: {
      type: String,
      required: true,
      default(this: { login: string }) {
        return this.login;
      },
    },
    status: text,
    aboutMe: text,
    lookingForAJob: { type: Boolean, default: false },
    lookingForAJobDescription: text,
    contacts: {
      github: text,
      vk: text,
      facebook: text,
      instagram: text,
      twitter: text,
      website: text,
      youtube: text,
      mainLink: text,
    } satisfies Record<ContactName, typeof text>,
    photos: {
      small: { type: String, default: null },
      large: { type: String, default: null },
    },
  },
  { timestamps: true },
);

// Strength 2 ignores letter case, so "Alex" and "alex" are the same login.
export const caseInsensitive = { locale: "en", strength: 2 } as const;

userSchema.index({ email: 1 }, { unique: true, collation: caseInsensitive });
userSchema.index({ login: 1 }, { unique: true, collation: caseInsensitive });

export const User = model("User", userSchema);
