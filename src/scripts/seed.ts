import mongoose from "mongoose";
import { connectToDatabase, disconnectFromDatabase } from "../config/db.ts";
import { addDemoUsers, DEMO_PASSWORD, DEMO_USERS_COUNT } from "./demoUsers.ts";

await connectToDatabase();

try {
  const { host, name } = mongoose.connection;
  // Demo users have a publicly known password.
  if (!["127.0.0.1", "localhost"].includes(host)) {
    throw new Error(`Demo users can only be added to a local database, not ${host}`);
  }

  const added = await addDemoUsers();
  console.log(`Added ${added} of ${DEMO_USERS_COUNT} demo users to "${name}"`);
  console.log(`Sign in as demo1@example.com with password "${DEMO_PASSWORD}"`);
} finally {
  await disconnectFromDatabase();
}
