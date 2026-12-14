import { Router } from "express";
import { TaskStatus } from "@prisma/client";
import { prisma } from "../prisma";
import { authenticate, AuthRequest } from "../middleware/auth";
import { computeDeadlinePriority, checkWorkloadCollision } from "../services/priorityEngine";

const router = Router();

const priorityRank: Record<string, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };

// Personal prioritized queue ordered by Open/Done -> Overdue -> Priority -> Earliest Due Date
router.get("/my-queue", authenticate, async (req: AuthRequest, res) => {
  const includeDone = req.query.includeDone === "true";
  const tasks = await prisma.task.findMany({
    where: {
      assignees: { some: { userId: req.user!.id } },
      ...(includeDone ? {} : { status: { not: "DONE" } }),
    },
    include: {
      workspace: { select: { id: true, name: true } },
      assignees: { include: { user: { select: { id: true, fullName: true } } } },
      subtasks: true,
      timeLogs: { where: { userId: req.user!.id } },
    },
  });

  tasks.sort((a, b) => {
    if ((a.status === "DONE") !== (b.status === "DONE")) return a.status === "DONE" ? 1 : -1;
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    const pDiff = (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0);
    if (pDiff !== 0) return pDiff;
    const aTime = a.dueDate ? a.dueDate.getTime() : Number.MAX_SAFE_INTEGER;
    const bTime = b.dueDate ? b.dueDate.getTime() : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });

  res.json(tasks);
});

// Get tasks for a workspace
router.get("/workspace/:workspaceId", authenticate, async (req, res) => {
  const tasks = await prisma.task.findMany({
    where: { workspaceId: req.params.workspaceId as string },
    include: {
      assignees: { include: { user: { select: { id: true, fullName: true, email: true } } } },
      subtasks: true,
      blockedBy: { include: { blockedBy: { select: { id: true, title: true, status: true } } } },
      timeLogs: true,
      comments: { include: { author: { select: { id: true, fullName: true } } }, orderBy: { createdAt: "asc" } },
    },
    orderBy: [{ isOverdue: "desc" }, { dueDate: "asc" }],
  });
  res.json(tasks);
});

// Create task with dynamic deadline priority (or explicit priority) + collision check
router.post("/", authenticate, async (req: AuthRequest, res) => {
  const { workspaceId, title, description, status, priority, estimatedHours, dueDate, assigneeIds = [], subtasks = [], blockedByIds = [] } = req.body;
  if (!workspaceId || !title) return res.status(400).json({ error: "workspaceId and title are required" });

  const parsedDue = dueDate ? new Date(dueDate) : null;
  const computed = computeDeadlinePriority(parsedDue);
  const finalPriority = priority && priority !== "AUTO" ? priority : computed.priority;

  const task = await prisma.task.create({
    data: {
      workspaceId,
      title,
      description,
      status: (status as TaskStatus) || "TODO",
      priority: finalPriority,
      isOverdue: computed.isOverdue,
      estimatedHours: Number(estimatedHours || 0),
      dueDate: parsedDue,
      assignees: { create: assigneeIds.map((userId: string) => ({ userId })) },
      subtasks: { create: subtasks.map((s: string) => ({ title: s })) },
      blockedBy: { create: blockedByIds.map((blockedById: string) => ({ blockedById })) },
    },
    include: {
      assignees: { include: { user: { select: { id: true, fullName: true } } } },
      subtasks: true,
    },
  });

  if (parsedDue) {
    for (const uid of assigneeIds) {
      await checkWorkloadCollision(uid, parsedDue);
    }
  }

  res.status(201).json(task);
});

// Update task status / dueDate (Kanban drag or edit)
router.patch("/:id", authenticate, async (req, res) => {
  const id = req.params.id as string;
  const { status, priority, title, description, dueDate, estimatedHours, assigneeIds } = req.body;

  const existing = await prisma.task.findUnique({ where: { id }, include: { blockedBy: { include: { blockedBy: true } } } });
  if (!existing) return res.status(404).json({ error: "Task not found" });

  if (status === "IN_PROGRESS" || status === "DONE") {
    const unresolvedBlockers = existing.blockedBy.filter((b) => b.blockedBy.status !== "DONE");
    if (unresolvedBlockers.length > 0) {
      return res.status(400).json({ error: "Task is blocked by incomplete dependencies" });
    }
  }

  const nextDue = dueDate !== undefined ? (dueDate ? new Date(dueDate) : null) : existing.dueDate;
  const computed = computeDeadlinePriority(nextDue);
  const nextStatus = status || existing.status;
  const nextPriority = priority
    ? priority
    : dueDate !== undefined && nextStatus !== "DONE"
    ? computed.priority
    : existing.priority;

  const updated = await prisma.task.update({
    where: { id },
    data: {
      ...(status ? { status } : {}),
      ...(title ? { title } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(estimatedHours !== undefined ? { estimatedHours: Number(estimatedHours) } : {}),
      ...(dueDate !== undefined ? { dueDate: nextDue } : {}),
      priority: nextPriority,
      isOverdue: nextStatus === "DONE" ? false : computed.isOverdue,
      ...(assigneeIds
        ? {
            assignees: {
              deleteMany: {},
              create: assigneeIds.map((userId: string) => ({ userId })),
            },
          }
        : {}),
    },
    include: {
      assignees: { include: { user: { select: { id: true, fullName: true } } } },
      subtasks: true,
    },
  });

  if (nextDue && assigneeIds) {
    for (const uid of assigneeIds) await checkWorkloadCollision(uid, nextDue);
  }
  res.json(updated);
});

// Toggle subtask
router.patch("/subtasks/:subtaskId", authenticate, async (req, res) => {
  const subtask = await prisma.subtask.update({
    where: { id: req.params.subtaskId as string },
    data: { isDone: Boolean(req.body.isDone) },
  });
  res.json(subtask);
});

// Get active running timer + today's logged minutes + selectable tasks
router.get("/timer/active", authenticate, async (req: AuthRequest, res) => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [active, todayLogs, availableTasks] = await Promise.all([
    prisma.timeLog.findFirst({
      where: { userId: req.user!.id, endedAt: null },
      include: { task: { select: { id: true, title: true, workspace: { select: { name: true } } } } },
    }),
    prisma.timeLog.findMany({
      where: { userId: req.user!.id, startedAt: { gte: todayStart }, endedAt: { not: null } },
      select: { durationMinutes: true },
    }),
    prisma.task.findMany({
      where: {
        status: { not: "DONE" },
        OR: [
          { assignees: { some: { userId: req.user!.id } } },
          { workspace: { members: { some: { userId: req.user!.id } } } },
        ],
      },
      select: { id: true, title: true, workspace: { select: { name: true } } },
      orderBy: { updatedAt: "desc" },
      take: 30,
    }),
  ]);

  const todayMinutes = todayLogs.reduce((sum, l) => sum + l.durationMinutes, 0);
  res.json({ active, todayMinutes, availableTasks });
});

// Start / Stop work timer
router.post("/:id/timer/start", authenticate, async (req: AuthRequest, res) => {
  const active = await prisma.timeLog.findFirst({ where: { userId: req.user!.id, endedAt: null } });
  if (active) {
    const mins = Math.max(1, Math.round((Date.now() - active.startedAt.getTime()) / 60000));
    await prisma.timeLog.update({ where: { id: active.id }, data: { endedAt: new Date(), durationMinutes: mins } });
  }
  const log = await prisma.timeLog.create({ data: { taskId: req.params.id as string, userId: req.user!.id } });
  res.status(201).json(log);
});

router.post("/:id/timer/stop", authenticate, async (req: AuthRequest, res) => {
  const active = await prisma.timeLog.findFirst({
    where: { taskId: req.params.id as string, userId: req.user!.id, endedAt: null },
  });
  if (!active) return res.status(400).json({ error: "No active timer for this task" });
  const mins = Math.max(1, Math.round((Date.now() - active.startedAt.getTime()) / 60000));
  const updated = await prisma.timeLog.update({
    where: { id: active.id },
    data: { endedAt: new Date(), durationMinutes: mins },
  });
  res.json(updated);
});

// Add inline comment with @mentions
router.post("/:id/comments", authenticate, async (req: AuthRequest, res) => {
  const { body, mentions = [] } = req.body;
  const comment = await prisma.taskComment.create({
    data: {
      taskId: req.params.id as string,
      authorId: req.user!.id,
      body,
      mentionsJson: JSON.stringify(mentions),
    },
    include: { author: { select: { id: true, fullName: true } } },
  });
  for (const mentionedId of mentions) {
    await prisma.notification.create({
      data: { userId: mentionedId, title: "You were @mentioned", body: `${req.user!.fullName}: ${body.slice(0, 100)}` },
    });
  }
  res.status(201).json(comment);
});

export default router;
