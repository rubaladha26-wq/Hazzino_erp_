import { Server } from "socket.io";
import http from "http";
import jwt from "jsonwebtoken";
import { prisma } from "./prisma";

let ioInstance: Server | null = null;
const onlineUsers = new Map<string, string>(); // userId -> "ONLINE" | "AWAY"

export function initSocket(server: http.Server) {
  ioInstance = new Server(server, {
    cors: { origin: process.env.CLIENT_URL || "http://localhost:3000" },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Missing token"));
      const payload = jwt.verify(token, process.env.JWT_SECRET!) as { sub: string; jti: string };
      const session = await prisma.session.findUnique({
        where: { tokenJti: payload.jti },
        include: { user: true },
      });
      if (!session || !session.user.isActive || session.expiresAt < new Date()) {
        return next(new Error("Session invalid"));
      }
      socket.data.user = {
        id: session.user.id,
        role: session.user.role,
        fullName: session.user.fullName,
      };
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  ioInstance.on("connection", (socket) => {
    const user = socket.data.user as { id: string; role: string; fullName: string };
    socket.join(`user:${user.id}`);
    onlineUsers.set(user.id, "ONLINE");
    ioInstance?.emit("presence:sync", Object.fromEntries(onlineUsers));

    socket.on("channel:join", (channelId: string) => {
      socket.join(`channel:${channelId}`);
    });

    socket.on("message:send", async (payload: { channelId: string; content: string; codeSnippet?: string; fileUrl?: string }) => {
      const channel = await prisma.channel.findUnique({ where: { id: payload.channelId } });
      if (!channel) return;

      if (channel.type === "ANNOUNCEMENT" && !["ADMIN", "HR_MANAGER"].includes(user.role)) {
        return socket.emit("error:message", { error: "Only HR or Admin can post in Announcements." });
      }

      const message = await prisma.message.create({
        data: {
          channelId: payload.channelId,
          senderId: user.id,
          content: payload.content,
          codeSnippet: payload.codeSnippet,
          fileUrl: payload.fileUrl,
        },
        include: { sender: { select: { id: true, fullName: true, role: true } } },
      });

      ioInstance?.to(`channel:${payload.channelId}`).emit("message:new", message);
    });

    socket.on("disconnect", () => {
      onlineUsers.set(user.id, "AWAY");
      ioInstance?.emit("presence:sync", Object.fromEntries(onlineUsers));
    });
  });

  return ioInstance;
}

export function emitToUser(userId: string, event: string, data: unknown) {
  ioInstance?.to(`user:${userId}`).emit(event, data);
}

export function emitToChannel(channelId: string, event: string, data: unknown) {
  ioInstance?.to(`channel:${channelId}`).emit(event, data);
}
