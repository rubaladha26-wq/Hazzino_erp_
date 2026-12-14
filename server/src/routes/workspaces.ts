import { Router } from "express";
import { prisma } from "../prisma";
import { authenticate, requireRole, requireWorkspaceManager, AuthRequest } from "../middleware/auth";

const router = Router();

// List workspaces accessible to current user (Admin sees all)
router.get("/", authenticate, async (req: AuthRequest, res) => {
  const where = req.user!.role === "ADMIN" ? {} : { members: { some: { userId: req.user!.id } } };
  const workspaces = await prisma.workspace.findMany({
    where,
    include: {
      members: { include: { user: { select: { id: true, fullName: true, designation: true, role: true } } } },
      channels: { select: { id: true, name: true, type: true } },
      _count: { select: { tasks: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json(workspaces);
});

// Get single workspace details with wiki notes and member On-Leave status
router.get("/:workspaceId", authenticate, async (req: AuthRequest, res) => {
  const now = new Date();
  const workspace = await prisma.workspace.findUnique({
    where: { id: req.params.workspaceId as string },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              designation: true,
              skillsJson: true,
              leaveRequests: {
                where: { status: "APPROVED", startDate: { lte: now }, endDate: { gte: now } },
                select: { id: true, endDate: true },
              },
            },
          },
        },
      },
      channels: true,
      notes: { where: { isPublicToWiki: true }, orderBy: { updatedAt: "desc" } },
    },
  });
  if (!workspace) return res.status(404).json({ error: "Workspace not found" });
  res.json(workspace);
});

// Admin creates workspace + auto-creates linked team chat channel
router.post("/", authenticate, requireRole("ADMIN"), async (req: AuthRequest, res) => {
  const { name, description, memberIds = [] } = req.body;
  if (!name) return res.status(400).json({ error: "Workspace name is required" });

  const uniqueMembers = Array.from(new Set([req.user!.id, ...memberIds]));
  const workspace = await prisma.workspace.create({
    data: {
      name,
      description,
      members: {
        create: uniqueMembers.map((uid) => ({ userId: uid, isCoordinator: uid === req.user!.id })),
      },
      channels: {
        create: { type: "WORKSPACE", name: `${name} Chat` },
      },
    },
    include: { members: true, channels: true },
  });
  res.status(201).json(workspace);
});

// Admin or HR designates a Workspace Coordinator
router.patch("/:workspaceId/coordinator", authenticate, requireRole("ADMIN", "HR_MANAGER"), async (req, res) => {
  const workspaceId = req.params.workspaceId as string;
  const { userId, isCoordinator } = req.body;
  const member = await prisma.workspaceMember.upsert({
    where: { workspaceId_userId: { workspaceId, userId } },
    update: { isCoordinator: Boolean(isCoordinator) },
    create: { workspaceId, userId, isCoordinator: Boolean(isCoordinator) },
  });
  res.json(member);
});

// Add member to workspace (Admin or Workspace Coordinator)
router.post("/:workspaceId/members", authenticate, requireWorkspaceManager, async (req, res) => {
  const workspaceId = req.params.workspaceId as string;
  const { userId, isCoordinator = false } = req.body;
  const member = await prisma.workspaceMember.upsert({
    where: { workspaceId_userId: { workspaceId, userId } },
    update: { isCoordinator },
    create: { workspaceId, userId, isCoordinator },
  });
  res.status(201).json(member);
});

export default router;
