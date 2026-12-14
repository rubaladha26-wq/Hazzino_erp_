import { Router } from "express";
import { prisma } from "../prisma";
import { authenticate, AuthRequest } from "../middleware/auth";
import { emitToChannel } from "../socket";

const router = Router();

// Get Company Announcements channel & recent messages
router.get("/announcements", authenticate, async (_req, res) => {
  const channel = await prisma.channel.findFirst({ where: { type: "ANNOUNCEMENT" } });
  if (!channel) return res.json({ channelId: null, messages: [] });
  const messages = await prisma.message.findMany({
    where: { channelId: channel.id },
    include: { sender: { select: { id: true, fullName: true, role: true } } },
    orderBy: { createdAt: "desc" },
    take: 15,
  });
  res.json({ channelId: channel.id, messages });
});

// List accessible channels (Announcements, Workspace channels, DMs)
router.get("/channels", authenticate, async (req: AuthRequest, res) => {
  const channels = await prisma.channel.findMany({
    where: {
      OR: [
        { type: "ANNOUNCEMENT" },
        { type: "WORKSPACE", workspace: { members: { some: { userId: req.user!.id } } } },
        { type: "DM", dmKey: { contains: req.user!.id } },
      ],
    },
    include: { workspace: { select: { id: true, name: true } } },
    orderBy: { type: "asc" },
  });
  res.json(channels);
});

// Create or get 1-on-1 DM channel
router.post("/dm", authenticate, async (req: AuthRequest, res) => {
  const targetUserId = req.body.userId as string;
  const dmKey = [req.user!.id, targetUserId].sort().join(":");
  const targetUser = await prisma.user.findUnique({ where: { id: targetUserId }, select: { fullName: true } });

  const channel = await prisma.channel.upsert({
    where: { dmKey },
    update: {},
    create: { type: "DM", dmKey, name: targetUser?.fullName || "Direct Message" },
  });
  res.json(channel);
});

// Fetch messages in a channel
router.get("/channels/:channelId/messages", authenticate, async (req, res) => {
  const messages = await prisma.message.findMany({
    where: { channelId: req.params.channelId as string },
    include: { sender: { select: { id: true, fullName: true, role: true } } },
    orderBy: { createdAt: "asc" },
    take: 100,
  });
  res.json(messages);
});

// HTTP fallback to post message (Announcement restricted to HR/Admin)
router.post("/channels/:channelId/messages", authenticate, async (req: AuthRequest, res) => {
  const channelId = req.params.channelId as string;
  const channel = await prisma.channel.findUnique({ where: { id: channelId } });
  if (!channel) return res.status(404).json({ error: "Channel not found" });

  if (channel.type === "ANNOUNCEMENT" && !["ADMIN", "HR_MANAGER"].includes(req.user!.role)) {
    return res.status(403).json({ error: "Only HR or Admin can post in Announcements" });
  }

  const msg = await prisma.message.create({
    data: {
      channelId,
      senderId: req.user!.id,
      content: req.body.content,
      codeSnippet: req.body.codeSnippet,
      fileUrl: req.body.fileUrl,
    },
    include: { sender: { select: { id: true, fullName: true, role: true } } },
  });

  emitToChannel(channelId, "message:new", msg);
  res.status(201).json(msg);
});

// One-click Chat-to-Task conversion (FRD Sec 5.1)
router.post("/messages/:id/convert-to-task", authenticate, async (req: AuthRequest, res) => {
  const msg = await prisma.message.findUnique({
    where: { id: req.params.id as string },
    include: { channel: true },
  });
  if (!msg) return res.status(404).json({ error: "Message not found" });

  const workspaceId = req.body.workspaceId || msg.channel.workspaceId;
  if (!workspaceId) return res.status(400).json({ error: "Target workspaceId is required" });

  const task = await prisma.$transaction(async (tx) => {
    const created = await tx.task.create({
      data: {
        workspaceId,
        title: req.body.title || msg.content.slice(0, 80),
        description: msg.content,
        status: "TODO",
      },
    });
    await tx.message.update({ where: { id: msg.id }, data: { convertedTaskId: created.id } });
    return created;
  });

  res.status(201).json(task);
});

export default router;
