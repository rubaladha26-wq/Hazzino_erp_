import { Router } from "express";
import crypto from "crypto";
import { prisma } from "../prisma";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

// Admin generates secure view-only link for external client
router.post("/workspaces/:workspaceId/client-link", authenticate, requireRole("ADMIN"), async (req, res) => {
  const token = crypto.randomBytes(20).toString("hex");
  const created = await prisma.clientShareToken.create({
    data: { workspaceId: req.params.workspaceId as string, token },
  });
  res.status(201).json({ token: created.token, path: `/client/${created.token}` });
});

// Public endpoint: strictly returns milestone titles, statuses, and due dates (no chats/notes/leaves)
router.get("/public/client/:token", async (req, res) => {
  const share = await prisma.clientShareToken.findUnique({ where: { token: req.params.token as string } });
  if (!share || (share.expiresAt && share.expiresAt < new Date())) {
    return res.status(404).json({ error: "Invalid or expired client share link" });
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: share.workspaceId },
    select: {
      name: true,
      description: true,
      tasks: {
        select: { id: true, title: true, status: true, dueDate: true },
        orderBy: { dueDate: "asc" },
      },
    },
  });
  res.json(workspace);
});

export default router;
