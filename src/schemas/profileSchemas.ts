import { z } from "zod";
import { CONTACT_NAMES, type ContactName } from "../models/User.ts";

// The front end leaves out empty fields, so a missing value means an empty one.
const optionalText = (label: string, maxLength: number) =>
  z
    .string(`${label} must be a string`)
    .trim()
    .max(maxLength, `${label} must be at most ${maxLength} characters`)
    .nullish()
    .transform((value) => value ?? "");

// Allowing only web links keeps out unsafe ones, such as "javascript:".
const contactLink = (name: ContactName) =>
  optionalText(name, 300).refine(
    (value) =>
      value === "" || z.url({ protocol: /^https?$/ }).safeParse(value).success,
    `${name} must be a full link starting with http:// or https://`,
  );

const contactShape = Object.fromEntries(
  CONTACT_NAMES.map((name) => [name, contactLink(name)]),
) as Record<ContactName, ReturnType<typeof contactLink>>;

export const profileSchema = z.object(
  {
    fullName: z
      .string("Full name is required")
      .trim()
      .min(1, "Full name is required")
      .max(100, "Full name must be at most 100 characters"),
    aboutMe: optionalText("About me", 1000),
    lookingForAJob: z
      .boolean("Looking for a job must be true or false")
      .nullish()
      .transform((value) => value ?? false),
    lookingForAJobDescription: optionalText("My skills", 1000),
    contacts: z
      .object(contactShape, "Contacts must be an object")
      .prefault({}),
  },
  "Request body is required",
);

export const statusSchema = z.object(
  {
    status: z
      .string("Status is required")
      .trim()
      .max(300, "Status must be at most 300 characters"),
  },
  "Request body is required",
);
