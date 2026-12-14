import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "../prisma";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();

// HR creates employee with mandatory fields + temp password + annual leave balances
router.post("/", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (req: AuthRequest, res) => {
  const { employeeId, fullName, email, department, designation, joinDate, role, skills } = req.body;
  if (!employeeId || !fullName || !email || !department || !designation || !joinDate) {
    return res.status(400).json({ error: "Missing mandatory onboarding fields" });
  }

  const tempPassword = crypto.randomBytes(4).toString("hex") + "A1!";
  const passwordHash = await bcrypt.hash(tempPassword, 10);
  const year = new Date().getFullYear();
  const policies = await prisma.leavePolicy.findMany();

  const created = await prisma.user.create({
    data: {
      employeeId,
      fullName,
      email,
      passwordHash,
      department,
      designation,
      joinDate: new Date(joinDate),
      role: role || "EMPLOYEE",
      skillsJson: JSON.stringify(skills || []),
      mustResetPassword: true,
      leaveBalances: {
        create: policies.map((p) => ({ category: p.category, year, allocated: p.annualQuota })),
      },
    },
  });

  await prisma.auditLog.create({
    data: { actorId: req.user!.id, action: "USER_ONBOARDED", entity: "User", entityId: created.id },
  });

  res.status(201).json({ id: created.id, email: created.email, tempPassword });
});

// Employee Directory & Skill Matrix + On-Leave availability status
router.get("/directory", authenticate, async (req, res) => {
  const skill = (req.query.skill as string | undefined)?.toLowerCase();
  const q = (req.query.q as string | undefined)?.toLowerCase();
  const now = new Date();

  const users = await prisma.user.findMany({
    where: { isActive: req.query.includeInactive === "true" ? undefined : true },
    select: {
      id: true,
      employeeId: true,
      fullName: true,
      email: true,
      department: true,
      designation: true,
      role: true,
      skillsJson: true,
      isActive: true,
      joinDate: true,
      leaveRequests: {
        where: { status: "APPROVED", startDate: { lte: now }, endDate: { gte: now } },
        select: { id: true, endDate: true },
      },
    },
    orderBy: { fullName: "asc" },
  });

  const mapped = users
    .map((u) => {
      const skills: string[] = JSON.parse(u.skillsJson || "[]");
      return {
        ...u,
        skills,
        onLeave: u.leaveRequests.length > 0,
      };
    })
    .filter((u) => {
      if (skill && !u.skills.some((s) => s.toLowerCase().includes(skill))) return false;
      if (q && !`${u.fullName} ${u.department} ${u.designation} ${u.employeeId}`.toLowerCase().includes(q)) return false;
      return true;
    });

  res.json(mapped);
});

router.patch("/:id", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (req: AuthRequest, res) => {
  const { fullName, department, designation, skills, role } = req.body;
  const updated = await prisma.user.update({
    where: { id: req.params.id as string },
    data: {
      ...(fullName ? { fullName } : {}),
      ...(department ? { department } : {}),
      ...(designation ? { designation } : {}),
      ...(role ? { role } : {}),
      ...(skills ? { skillsJson: JSON.stringify(skills) } : {}),
    },
    select: { id: true, fullName: true, department: true, designation: true, role: true, skillsJson: true },
  });
  res.json(updated);
});

router.patch("/:id/role", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (req: AuthRequest, res) => {
  const updated = await prisma.user.update({
    where: { id: req.params.id as string },
    data: { role: req.body.role },
    select: { id: true, fullName: true, role: true },
  });
  await prisma.auditLog.create({
    data: { actorId: req.user!.id, action: "ROLE_UPDATED", entity: "User", entityId: updated.id, metaJson: JSON.stringify({ role: req.body.role }) },
  });
  res.json(updated);
});

// Instant Offboarding: revokes active sessions while preserving historical records
router.patch("/:id/deactivate", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (req: AuthRequest, res) => {
  const userId = req.params.id as string;
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { isActive: false } }),
    prisma.session.deleteMany({ where: { userId } }),
    prisma.auditLog.create({
      data: { actorId: req.user!.id, action: "USER_OFFBOARDED", entity: "User", entityId: userId },
    }),
  ]);
  res.json({ status: "Deactivated and active sessions revoked" });
});

router.get("/notifications/me", authenticate, async (req: AuthRequest, res) => {
  const notifications = await prisma.notification.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  res.json(notifications);
});

export default router;
