import { User } from "../models/User.ts";
import { hashPassword } from "../utils/password.ts";

export const DEMO_USERS_COUNT = 60;
export const DEMO_PASSWORD = "demo-password";

const FIRST_NAMES = ["Anna", "Boris", "Clara", "Daniel", "Emma", "Felix", "Greta", "Hugo", "Irina", "Jonas"];
const LAST_NAMES = ["Novak", "Keller", "Larsen", "Moreau", "Petrov", "Silva"];
const STATUSES = ["Learning Node.js", "Open to new projects", "On vacation", ""];
const SKILLS = ["React, TypeScript", "Node.js, MongoDB", "CSS, design systems"];

const pick = (values: string[], index: number) =>
  values[index % values.length] ?? "";

const createDemoUser = (index: number, passwordHash: string) => {
  const login = `demo${index + 1}`;
  const firstName = pick(FIRST_NAMES, index);
  const lastName = pick(LAST_NAMES, Math.floor(index / FIRST_NAMES.length));
  const lookingForAJob = index % 3 === 0;

  return {
    login,
    email: `${login}@example.com`,
    passwordHash,
    fullName: `${firstName} ${lastName}`,
    status: pick(STATUSES, index),
    aboutMe: `Hi, I'm ${firstName}, a demo user.`,
    lookingForAJob,
    lookingForAJobDescription: lookingForAJob ? pick(SKILLS, index / 3) : "",
    contacts: { github: `https://github.com/${login}` },
  };
};

// Adds only the missing demo users and returns how many were added.
export const addDemoUsers = async (): Promise<number> => {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const demoUsers = Array.from({ length: DEMO_USERS_COUNT }, (_, index) =>
    createDemoUser(index, passwordHash),
  );

  const existing = await User.find({
    login: { $in: demoUsers.map((user) => user.login) },
  });
  const existingLogins = new Set(existing.map((user) => user.login));
  const missing = demoUsers.filter((user) => !existingLogins.has(user.login));

  await User.insertMany(missing);
  return missing.length;
};
