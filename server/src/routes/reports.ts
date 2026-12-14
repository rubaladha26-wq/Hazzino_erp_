import { Router } from "express";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { prisma } from "../prisma";
import { authenticate, requireRole } from "../middleware/auth";

const router = Router();

// Admin / Director: Company-wide Project Health + Workload + Bandwidth Radar
router.get("/admin/dashboard", authenticate, requireRole("ADMIN", "HR_MANAGER"), async (_req, res) => {
  const [workspaces, overdueTasks, users] = await Promise.all([
    prisma.workspace.findMany({
      include: { tasks: { select: { id: true, status: true, estimatedHours: true, isOverdue: true, timeLogs: { select: { durationMinutes: true } } } } },
    }),
    prisma.task.findMany({
      where: { isOverdue: true, status: { not: "DONE" } },
      include: {
        workspace: { select: { name: true } },
        assignees: { include: { user: { select: { id: true, fullName: true } } } },
      },
      orderBy: { dueDate: "asc" },
    }),
    prisma.user.findMany({
      where: { isActive: true },
      include: {
        assignedTasks: {
          where: { task: { status: { not: "DONE" } } },
          include: { task: { select: { estimatedHours: true, priority: true } } },
        },
      },
    }),
  ]);

  const projectHealth = workspaces.map((ws) => {
    const total = ws.tasks.length;
    const done = ws.tasks.filter((t) => t.status === "DONE").length;
    const estimatedHours = ws.tasks.reduce((sum, t) => sum + t.estimatedHours, 0);
    const actualHours = Math.round(
      (ws.tasks.reduce((sum, t) => sum + t.timeLogs.reduce((s, l) => s + l.durationMinutes, 0), 0) / 60) * 10
    ) / 10;

    return {
      id: ws.id,
      name: ws.name,
      totalTasks: total,
      doneTasks: done,
      completionRate: total ? Math.round((done / total) * 100) : 0,
      overdueCount: ws.tasks.filter((t) => t.isOverdue && t.status !== "DONE").length,
      estimatedHours,
      actualHours,
    };
  });

  const bandwidthRadar = users.map((u) => {
    const activeHours = u.assignedTasks.reduce((sum, a) => sum + a.task.estimatedHours, 0);
    const utilization = Math.round((activeHours / 40) * 100);
    return {
      userId: u.id,
      fullName: u.fullName,
      department: u.department,
      skills: JSON.parse(u.skillsJson || "[]"),
      activeTaskCount: u.assignedTasks.length,
      activeEstimatedHours: activeHours,
      utilizationPct: utilization,
      bandwidthStatus: utilization > 100 ? "OVERLOADED" : utilization < 50 ? "AVAILABLE" : "BALANCED",
    };
  });

  res.json({ projectHealth, overdueTasks, bandwidthRadar });
});

// Admin & HR: System Audit Logs
router.get("/admin/audit-logs", authenticate, requireRole("ADMIN", "HR_MANAGER"), async (_req, res) => {
  const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  res.json(logs);
});

// HR: Attendance & Leave Export (CSV, Excel, PDF)
router.get("/hr/export", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (req, res) => {
  const format = (req.query.format as string) || "csv";
  const balances = await prisma.leaveBalance.findMany({
    include: { user: { select: { employeeId: true, fullName: true, department: true } } },
    orderBy: [{ user: { employeeId: "asc" } }, { category: "asc" }],
  });

  if (format === "xlsx") {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet("HR Leave & Attendance");
    sheet.addRow(["Employee ID", "Name", "Department", "Category", "Allocated", "Carried Over", "Used", "Remaining"]);
    balances.forEach((b) => {
      sheet.addRow([
        b.user.employeeId,
        b.user.fullName,
        b.user.department,
        b.category,
        b.allocated,
        b.carriedOver,
        b.used,
        b.allocated + b.carriedOver - b.used,
      ]);
    });
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", "attachment; filename=hr-report.xlsx");
    await wb.xlsx.write(res);
    return res.end();
  }

  if (format === "pdf") {
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=hr-report.pdf");
    const doc = new PDFDocument({ margin: 40 });
    doc.pipe(res);
    doc.fontSize(16).text("Hazzino ERP - HR Leave & Balance Report", { underline: true });
    doc.moveDown();
    doc.fontSize(10);
    balances.forEach((b) => {
      const rem = b.allocated + b.carriedOver - b.used;
      doc.text(`${b.user.employeeId} | ${b.user.fullName} | ${b.category}: Used ${b.used} / ${b.allocated + b.carriedOver} (Rem: ${rem})`);
    });
    doc.end();
    return;
  }

  const lines = ["Employee ID,Name,Department,Category,Allocated,Carried Over,Used,Remaining"];
  balances.forEach((b) => {
    lines.push(
      `"${b.user.employeeId}","${b.user.fullName}","${b.user.department}",${b.category},${b.allocated},${b.carriedOver},${b.used},${b.allocated + b.carriedOver - b.used}`
    );
  });
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=hr-report.csv");
  res.send(lines.join("\n"));
});

// HR & Admin: Attendance Logs
router.get("/hr/attendance", authenticate, requireRole("HR_MANAGER", "ADMIN"), async (_req, res) => {
  const logs = await prisma.attendanceLog.findMany({
    include: { user: { select: { id: true, employeeId: true, fullName: true, department: true } } },
    orderBy: [{ date: "desc" }, { checkIn: "desc" }],
    take: 50,
  });
  res.json(logs);
});

export default router;
