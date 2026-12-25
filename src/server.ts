import { createApp } from "./app.ts";
import { attachChat } from "./chat/chatServer.ts";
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
const chat = attachChat(server);

const shutdown = () => {
  // Open chat connections would keep the server from closing.
  chat.close();
  server.close(async () => {
    await disconnectFromDatabase();
    process.exit(0);
  });
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
