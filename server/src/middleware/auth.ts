import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { prisma } from "../prisma";

export interface AuthRequest extends Request {
  user?: {
    id: string;
    role: Role;
    fullName: string;
    email: string;
    mustResetPassword: boolean;
  };
}

export async function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) {
    return res.status(401).json({ error: "Missing authorization token" });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as { sub: string; jti: string };
    const session = await prisma.session.findUnique({
      where: { tokenJti: payload.jti },
      include: { user: true },
    });

    if (!session || session.expiresAt < new Date() || !session.user.isActive) {
      return res.status(401).json({ error: "Session revoked or expired" });
    }

    if (session.user.mustResetPassword && !req.originalUrl.endsWith("/auth/reset-password") && !req.originalUrl.endsWith("/auth/me")) {
      return res.status(403).json({ error: "PASSWORD_RESET_REQUIRED" });
    }

    req.user = {
      id: session.user.id,
      role: session.user.role,
      fullName: session.user.fullName,
      email: session.user.email,
      mustResetPassword: session.user.mustResetPassword,
    };
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

export function requireRole(...roles: Role[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Insufficient role permissions" });
    }
    next();
  };
}

export async function requireWorkspaceManager(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) return res.status(401).json({ error: "Unauthorized" });
  if (req.user.role === "ADMIN") return next();

  const workspaceId = (req.params.workspaceId as string) || req.body.workspaceId;
  if (!workspaceId) return res.status(400).json({ error: "workspaceId is required" });

  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: req.user.id } },
  });

  if (!membership?.isCoordinator) {
    return res.status(403).json({ error: "Admin or Workspace Coordinator access required" });
  }
  next();
}
