import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { prisma } from "../prisma";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();

router.post("/login", async (req, res) => {
  const { email, password, expectedRole } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: "Invalid credentials or deactivated account" });
  }

  if (expectedRole && user.role !== expectedRole) {
    return res.status(403).json({ error: `This account is registered as ${user.role}, not ${expectedRole}. Please switch to the correct login tab.` });
  }

  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.session.create({ data: { userId: user.id, tokenJti: jti, expiresAt } });

  // Record daily attendance check-in on login
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  await prisma.attendanceLog.upsert({
    where: { userId_date: { userId: user.id, date: today } },
    update: {},
    create: { userId: user.id, date: today, status: "PRESENT" },
  });

  const token = jwt.sign({ sub: user.id, jti }, process.env.JWT_SECRET!, { expiresIn: "7d" });
  res.json({
    token,
    user: {
      id: user.id,
      employeeId: user.employeeId,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      department: user.department,
      designation: user.designation,
      mustResetPassword: user.mustResetPassword,
    },
  });
});

router.get("/me", authenticate, async (req: AuthRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      employeeId: true,
      fullName: true,
      email: true,
      role: true,
      department: true,
      designation: true,
      skillsJson: true,
      mustResetPassword: true,
    },
  });
  res.json(user);
});

router.post("/reset-password", authenticate, async (req: AuthRequest, res) => {
  const { newPassword } = req.body;
  if (!newPassword || typeof newPassword !== "string" || newPassword.length < 8) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: req.user!.id },
    data: { passwordHash, mustResetPassword: false },
  });
  res.json({ message: "Password updated successfully" });
});

router.post("/logout", authenticate, async (req: AuthRequest, res) => {
  const token = req.headers.authorization?.replace("Bearer ", "") || "";
  const payload = jwt.decode(token) as { jti?: string } | null;
  if (payload?.jti) {
    await prisma.session.deleteMany({ where: { tokenJti: payload.jti } });
  }
  res.json({ message: "Logged out" });
});

export default router;
