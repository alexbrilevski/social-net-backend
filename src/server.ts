import { createApp } from "./app.ts";
import { connectToDatabase, disconnectFromDatabase } from "./config/db.ts";
import { env } from "./config/env.ts";

await connectToDatabase();
console.log("Connected to MongoDB");

const server = createApp().listen(env.PORT, (error) => {
  if (error) {
    throw error;
  }
  console.log(`Server is running on http://localhost:${env.PORT}`);
});

const shutdown = () => {
  server.close(async () => {
    await disconnectFromDatabase();
    process.exit(0);
  });
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
