import { Router } from "express";
import { LeaveCategory } from "@prisma/client";
import { prisma } from "../prisma";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";
import { emitToUser } from "../socket";

const router = Router();

// Get my leave balances & requests (HR/Admin sees all)
router.get("/", authenticate, async (req: AuthRequest, res) => {
  const year = new Date().getFullYear();
  const isHrOrAdmin = ["HR_MANAGER", "ADMIN"].includes(req.user!.role);

  const [balances, requests, policies, holidays] = await Promise.all([
    prisma.leaveBalance.findMany({ where: { userId: req.user!.id, year } }),
    prisma.leaveRequest.findMany({
      where: isHrOrAdmin && req.query.scope === "all" ? {} : { userId: req.user!.id },
      include: {
        user: { select: { id: true, fullName: true, employeeId: true, department: true } },
        handovers: {
          include: {
            task: { select: { id: true, title: true, dueDate: true } },
            backupUser: { select: { id: true, fullName: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.leavePolicy.findMany(),
    prisma.holiday.findMany({ orderBy: { date: "asc" } }),
  ]);

  res.json({ balances, requests, policies, holidays });
});

// Check active tasks due during requested leave dates
router.get("/handover-check", authenticate, async (req: AuthRequest, res) => {
  const start = new Date(req.query.startDate as string);
  const end = new Date(req.query.endDate as string);
  end.setHours(23, 59, 59, 999);

  const dueTasks = await prisma.task.findMany({
    where: {
      status: { not: "DONE" },
      dueDate: { gte: start, lte: end },
      assignees: { some: { userId: req.user!.id } },
    },
    select: { id: true, title: true, dueDate: true, workspaceId: true },
  });

  res.json({ dueTasks });
});

// Submit leave request with real-time balance validation & mandatory handover enforcement
router.post("/", authenticate, async (req: AuthRequest, res) => {
  const { category, durationType, startDate, endDate, reason, handovers = [] } = req.body;
  const start = new Date(startDate);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  const requestedDays =
    durationType === "HALF_DAY" ? 0.5 : Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400000));

  if (category !== "UNPAID") {
    const bal = await prisma.leaveBalance.findUnique({
      where: {
        userId_category_year: {
          userId: req.user!.id,
          category: category as LeaveCategory,
          year: start.getFullYear(),
        },
      },
    });
    const available = (bal?.allocated ?? 0) + (bal?.carriedOver ?? 0) - (bal?.used ?? 0);
    if (available < requestedDays) {
      return res.status(400).json({ error: `Insufficient ${category} balance (${available} days available)` });
    }
  }

  const dueTasks = await prisma.task.findMany({
    where: {
      status: { not: "DONE" },
      dueDate: { gte: start, lte: end },
      assignees: { some: { userId: req.user!.id } },
    },
    select: { id: true, title: true },
  });

  const provided = new Map<string, string>(handovers.map((h: { taskId: string; backupUserId: string }) => [h.taskId, h.backupUserId]));
  const missing = dueTasks.filter((t) => !provided.get(t.id));
  if (missing.length > 0) {
    return res.status(400).json({ error: "Backup teammate required for all tasks due during leave", missing });
  }

  const leave = await prisma.leaveRequest.create({
    data: {
      userId: req.user!.id,
      category,
      durationType,
      startDate: start,
      endDate: end,
      reason,
      handovers: {
        create: handovers.map((h: { taskId: string; backupUserId: string }) => ({
          taskId: h.taskId,
          backupUserId: h.backupUserId,
        })),
      },
    },
    include: { handovers: true },
  });

  res.status(201).json(leave);
});

// HR Manager approves/rejects; Admin can override
router.patch("/:id/decision", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (req: AuthRequest, res) => {
  const { status, remarks } = req.body; // APPROVED | REJECTED
  const id = req.params.id as string;

  const existing = await prisma.leaveRequest.findUnique({
    where: { id },
    include: { handovers: true },
  });
  if (!existing) return res.status(404).json({ error: "Leave request not found" });

  const days =
    existing.durationType === "HALF_DAY"
      ? 0.5
      : Math.max(1, Math.ceil((existing.endDate.getTime() - existing.startDate.getTime()) / 86400000));

  const updated = await prisma.$transaction(async (tx) => {
    const reqUpdated = await tx.leaveRequest.update({
      where: { id },
      data: { status, remarks, reviewedById: req.user!.id },
    });

    if (status === "APPROVED" && existing.status !== "APPROVED") {
      if (existing.category !== "UNPAID") {
        await tx.leaveBalance.update({
          where: {
            userId_category_year: {
              userId: existing.userId,
              category: existing.category,
              year: existing.startDate.getFullYear(),
            },
          },
          data: { used: { increment: days } },
        });
      }

      // Assign backup teammates onto handed-over tasks
      for (const h of existing.handovers) {
        await tx.taskAssignee.upsert({
          where: { taskId_userId: { taskId: h.taskId, userId: h.backupUserId } },
          update: {},
          create: { taskId: h.taskId, userId: h.backupUserId },
        });
      }
    } else if (status === "REJECTED" && existing.status === "APPROVED" && existing.category !== "UNPAID") {
      await tx.leaveBalance.update({
        where: {
          userId_category_year: {
            userId: existing.userId,
            category: existing.category,
            year: existing.startDate.getFullYear(),
          },
        },
        data: { used: { decrement: days } },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: req.user!.id,
        action: existing.status !== "PENDING" ? "LEAVE_OVERRIDE" : "LEAVE_DECISION",
        entity: "LeaveRequest",
        entityId: id,
        metaJson: JSON.stringify({ from: existing.status, to: status, remarks }),
      },
    });

    await tx.notification.create({
      data: {
        userId: existing.userId,
        title: `Leave ${status}`,
        body: remarks || `Your ${existing.category} leave request has been ${status.toLowerCase()}.`,
      },
    });

    return reqUpdated;
  });

  emitToUser(existing.userId, "notification:new", { title: `Leave ${status}`, leaveId: id });
  res.json(updated);
});

// HR configures policies & holidays
router.put("/policies", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (req, res) => {
  const { category, annualQuota, carryForwardLimit } = req.body;
  const policy = await prisma.leavePolicy.upsert({
    where: { category },
    update: { annualQuota: Number(annualQuota), carryForwardLimit: Number(carryForwardLimit || 0) },
    create: { category, annualQuota: Number(annualQuota), carryForwardLimit: Number(carryForwardLimit || 0) },
  });
  res.json(policy);
});

router.post("/holidays", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (req, res) => {
  const holiday = await prisma.holiday.create({
    data: { name: req.body.name, date: new Date(req.body.date) },
  });
  res.status(201).json(holiday);
});

export default router;
