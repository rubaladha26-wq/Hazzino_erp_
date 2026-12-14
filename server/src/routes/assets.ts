import { Router } from "express";
import { prisma } from "../prisma";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

router.get("/assets", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (_req, res) => {
  const assets = await prisma.iTAsset.findMany({
    include: { user: { select: { id: true, employeeId: true, fullName: true } } },
    orderBy: { assignedAt: "desc" },
  });
  res.json(assets);
});

router.post("/assets", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (req, res) => {
  const { userId, assetType, name, serialNumber } = req.body;
  const asset = await prisma.iTAsset.create({
    data: { userId: userId || null, assetType, name, serialNumber },
  });
  res.status(201).json(asset);
});

router.get("/documents", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (_req, res) => {
  const docs = await prisma.employeeDocument.findMany({
    include: { user: { select: { id: true, employeeId: true, fullName: true } } },
    orderBy: { uploadedAt: "desc" },
  });
  res.json(docs);
});

router.post("/documents", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (req, res) => {
  const { userId, docType, title, fileUrl } = req.body;
  const doc = await prisma.employeeDocument.create({
    data: { userId, docType, title, fileUrl },
  });
  res.status(201).json(doc);
});

export default router;
