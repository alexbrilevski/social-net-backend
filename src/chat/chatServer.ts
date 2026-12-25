import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import type { Request, Response } from "express";
import { WebSocket, WebSocketServer } from "ws";
import { env } from "../config/env.ts";
import { createSessionMiddleware } from "../config/session.ts";
import { User } from "../models/User.ts";
import { getHistory, MAX_MESSAGE_LENGTH, saveMessage } from "./chatMessages.ts";
import { createRateLimiter } from "./rateLimiter.ts";

// The same path as the original API, so the front end only changes the host.
export const CHAT_PATH = "/handlers/ChatHandler.ashx";

const HEARTBEAT_INTERVAL_MS = 30_000;
const MESSAGES_PER_SECOND = 5;

type ChatClient = WebSocket & { isAlive?: boolean };

// Open connections by session id, so signing out can close them.
const connectionsBySession = new Map<string, Set<ChatClient>>();

export const closeChatConnections = (sessionId: string) => {
  for (const client of connectionsBySession.get(sessionId) ?? []) {
    client.close(1000, "Signed out");
  }
};

const rejectUpgrade = (socket: Duplex, status: string) => {
  socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
};

type SessionMiddleware = ReturnType<typeof createSessionMiddleware>;

const loadSession = (
  sessionMiddleware: SessionMiddleware,
  req: IncomingMessage,
) =>
  new Promise<Request>((resolve, reject) => {
    const request = req as Request;
    // The session middleware only reads the cookie here; it never responds.
    sessionMiddleware(request, {} as Response, (error?: unknown) =>
      error ? reject(error) : resolve(request),
    );
  });

export const attachChat = (server: Server) => {
  const wss = new WebSocketServer({
    noServer: true,
    // Enough for the longest message in any characters.
    maxPayload: MAX_MESSAGE_LENGTH * 4 + 1024,
  });
  const sessionMiddleware = createSessionMiddleware();
  const canSend = createRateLimiter(MESSAGES_PER_SECOND, 1000);

  const broadcast = (data: string) => {
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(data);
    }
  };

  const handleUpgrade = async (
    req: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ) => {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    if (pathname !== CHAT_PATH) {
      rejectUpgrade(socket, "404 Not Found");
      return;
    }
    // WebSockets aren't covered by CORS, so without this check any website
    // could chat in the name of a signed-in visitor.
    if (req.headers.origin !== env.CLIENT_ORIGIN) {
      rejectUpgrade(socket, "403 Forbidden");
      return;
    }

    const request = await loadSession(sessionMiddleware, req);
    const { userId } = request.session;
    if (!userId || !(await User.exists({ _id: userId }))) {
      rejectUpgrade(socket, "401 Unauthorized");
      return;
    }

    wss.handleUpgrade(req, socket, head, (client: ChatClient) => {
      void handleConnection(client, userId, request.sessionID);
    });
  };

  const handleConnection = async (
    client: ChatClient,
    userId: string,
    sessionId: string,
  ) => {
    const connections = connectionsBySession.get(sessionId) ?? new Set();
    connections.add(client);
    connectionsBySession.set(sessionId, connections);

    client.isAlive = true;
    client.on("pong", () => {
      client.isAlive = true;
    });
    client.on("close", () => {
      connections.delete(client);
      if (connections.size === 0) connectionsBySession.delete(sessionId);
    });
    client.on("message", async (data, isBinary) => {
      // Invalid messages are ignored, because the original format has no way
      // to report errors.
      if (isBinary || !canSend(userId)) return;
      try {
        const message = await saveMessage(userId, data.toString());
        if (message) broadcast(JSON.stringify([message]));
      } catch (error) {
        console.error(error);
      }
    });

    try {
      const history = await getHistory();
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(history));
      }
    } catch (error) {
      console.error(error);
    }
  };

  server.on("upgrade", (req, socket, head) => {
    handleUpgrade(req, socket, head).catch((error: unknown) => {
      console.error(error);
      rejectUpgrade(socket, "500 Internal Server Error");
    });
  });

  // Closes connections that stopped answering, such as after a lost network.
  const heartbeat = setInterval(() => {
    for (const client of wss.clients as Set<ChatClient>) {
      if (!client.isAlive) {
        client.terminate();
        continue;
      }
      client.isAlive = false;
      client.ping();
    }
  }, HEARTBEAT_INTERVAL_MS);

  return {
    close: () => {
      clearInterval(heartbeat);
      for (const client of wss.clients) client.terminate();
      wss.close();
    },
  };
};
