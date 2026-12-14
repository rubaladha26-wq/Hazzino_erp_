import { Router } from "express";
import { prisma } from "../prisma";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

// Pre-populate DSR draft from today's task & timer activity (FRD Sec 7)
router.get("/draft", authenticate, async (req: AuthRequest, res) => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [completedTasks, todayLogs] = await Promise.all([
    prisma.task.findMany({
      where: { status: "DONE", updatedAt: { gte: todayStart }, assignees: { some: { userId: req.user!.id } } },
      select: { title: true },
    }),
    prisma.timeLog.findMany({
      where: { userId: req.user!.id, startedAt: { gte: todayStart } },
      include: { task: { select: { title: true, status: true } } },
    }),
  ]);

  const ongoingTitles = Array.from(new Set(todayLogs.filter((l) => l.task.status !== "DONE").map((l) => l.task.title)));
  res.json({
    completedDraft: completedTasks.map((t) => `- ${t.title}`).join("\n"),
    ongoingDraft: ongoingTitles.map((t) => `- ${t}`).join("\n"),
    blockersDraft: "",
  });
});

router.post("/", authenticate, async (req: AuthRequest, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const { completed, ongoing, blockers } = req.body;

  const dsr = await prisma.dailyStatusReport.upsert({
    where: { userId_date: { userId: req.user!.id, date: today } },
    update: { completed, ongoing, blockers, submittedAt: new Date() },
    create: { userId: req.user!.id, date: today, completed, ongoing, blockers },
  });
  res.status(201).json(dsr);
});

router.get("/compliance", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (_req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const users = await prisma.user.findMany({
    where: { isActive: true, role: "EMPLOYEE" },
    select: {
      id: true,
      employeeId: true,
      fullName: true,
      department: true,
      dsrs: { where: { date: today } },
    },
  });

  res.json(
    users.map((u) => ({
      userId: u.id,
      employeeId: u.employeeId,
      fullName: u.fullName,
      department: u.department,
      submittedToday: u.dsrs.length > 0,
      dsr: u.dsrs[0] || null,
    }))
  );
});

export default router;
