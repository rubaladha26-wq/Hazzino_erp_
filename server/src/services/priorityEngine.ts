import { Priority } from "@prisma/client";
import { prisma } from "../prisma";
import { emitToUser } from "../socket";

export function computeDeadlinePriority(dueDate: Date | null): { priority: Priority; isOverdue: boolean } {
  if (!dueDate) return { priority: "LOW", isOverdue: false };
  const hoursLeft = (dueDate.getTime() - Date.now()) / (1000 * 60 * 60);

  if (hoursLeft < 0) return { priority: "CRITICAL", isOverdue: true };
  if (hoursLeft <= 24) return { priority: "HIGH", isOverdue: false };
  if (hoursLeft <= 72) return { priority: "MEDIUM", isOverdue: false };
  return { priority: "LOW", isOverdue: false };
}

export async function runPriorityEscalationJob() {
  const openTasks = await prisma.task.findMany({
    where: { status: { not: "DONE" }, dueDate: { not: null } },
  });

  for (const task of openTasks) {
    const next = computeDeadlinePriority(task.dueDate);
    if (next.priority !== task.priority || next.isOverdue !== task.isOverdue) {
      await prisma.task.update({
        where: { id: task.id },
        data: { priority: next.priority, isOverdue: next.isOverdue },
      });

      if (next.isOverdue) {
        const admins = await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } });
        for (const admin of admins) {
          await prisma.notification.create({
            data: {
              userId: admin.id,
              title: "Task Overdue Escalation",
              body: `Task "${task.title}" has passed its deadline and is marked CRITICAL/Overdue.`,
              type: "ALERT",
            },
          });
          emitToUser(admin.id, "notification:new", { title: "Task Overdue Escalation", taskId: task.id });
        }
      }
    }
  }
}

export async function checkWorkloadCollision(userId: string, dueDate: Date | null) {
  if (!dueDate) return;
  const dayStart = new Date(dueDate);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dueDate);
  dayEnd.setHours(23, 59, 59, 999);

  const count = await prisma.task.count({
    where: {
      status: { not: "DONE" },
      priority: { in: ["HIGH", "CRITICAL"] },
      dueDate: { gte: dayStart, lte: dayEnd },
      assignees: { some: { userId } },
    },
  });

  if (count >= 2) {
    const admins = await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } });
    const recipients = new Set([userId, ...admins.map((a) => a.id)]);
    const dateLabel = dayStart.toISOString().slice(0, 10);

    for (const recipientId of recipients) {
      await prisma.notification.create({
        data: {
          userId: recipientId,
          title: "Workload Collision Alert",
          body: `${count} high/critical tasks are due on ${dateLabel} for the same assignee.`,
          type: "WARNING",
        },
      });
      emitToUser(recipientId, "notification:new", { title: "Workload Collision Alert", date: dateLabel });
    }
  }
}
