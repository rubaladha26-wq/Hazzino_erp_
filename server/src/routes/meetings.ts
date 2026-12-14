import { Router } from "express";
import { prisma } from "../prisma";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();

router.get("/", authenticate, async (req: AuthRequest, res) => {
  const meetings = await prisma.meeting.findMany({ orderBy: { startTime: "asc" } });
  const visible = meetings.filter((m) => {
    const participants: string[] = JSON.parse(m.participantIdsJson || "[]");
    return m.organizerId === req.user!.id || participants.includes(req.user!.id) || req.user!.role === "ADMIN";
  });
  res.json(visible);
});

// Schedule meeting with automatic approved-leave conflict warning (FRD Sec 5.2)
router.post("/", authenticate, async (req: AuthRequest, res) => {
  const { title, agenda, startTime, endTime, recurrenceRule, meetingLink, participantIds = [] } = req.body;
  const start = new Date(startTime);
  const end = new Date(endTime);

  const conflicts = await prisma.leaveRequest.findMany({
    where: {
      userId: { in: participantIds },
      status: "APPROVED",
      startDate: { lte: end },
      endDate: { gte: start },
    },
    include: { user: { select: { id: true, fullName: true } } },
  });

  const meeting = await prisma.meeting.create({
    data: {
      title,
      agenda,
      startTime: start,
      endTime: end,
      recurrenceRule,
      meetingLink,
      organizerId: req.user!.id,
      participantIdsJson: JSON.stringify(participantIds),
    },
  });

  res.status(201).json({
    meeting,
    leaveConflicts: conflicts.map((c) => ({ userId: c.user.id, fullName: c.user.fullName })),
  });
});

// Update collaborative Minutes of Meeting (MoM)
router.patch("/:id/mom", authenticate, async (req, res) => {
  const updated = await prisma.meeting.update({
    where: { id: req.params.id as string },
    data: { momContent: req.body.momContent },
  });
  res.json(updated);
});

export default router;
