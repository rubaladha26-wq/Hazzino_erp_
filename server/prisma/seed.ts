import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminHash = await bcrypt.hash("Admin@123", 10);
  const hrHash = await bcrypt.hash("Hr@123", 10);
  const empHash = await bcrypt.hash("Emp@123", 10);
  const year = new Date().getFullYear();

  const policies = [
    { category: "CASUAL" as const, annualQuota: 12, carryForwardLimit: 0 },
    { category: "SICK" as const, annualQuota: 10, carryForwardLimit: 0 },
    { category: "EARNED" as const, annualQuota: 15, carryForwardLimit: 5 },
    { category: "COMP_OFF" as const, annualQuota: 2, carryForwardLimit: 0 },
    { category: "UNPAID" as const, annualQuota: 365, carryForwardLimit: 0 },
  ];

  for (const p of policies) {
    await prisma.leavePolicy.upsert({
      where: { category: p.category },
      update: {},
      create: p,
    });
  }

  const admin = await prisma.user.upsert({
    where: { employeeId: "EMP-001" },
    update: { email: "admin@gmail.com" },
    create: {
      employeeId: "EMP-001",
      fullName: "System Director",
      email: "admin@gmail.com",
      passwordHash: adminHash,
      department: "Executive",
      designation: "Director",
      joinDate: new Date("2024-01-01"),
      role: "ADMIN",
      skillsJson: JSON.stringify(["Architecture", "Leadership"]),
      mustResetPassword: false,
    },
  });

  const hr = await prisma.user.upsert({
    where: { employeeId: "EMP-002" },
    update: { email: "hr@gmail.com" },
    create: {
      employeeId: "EMP-002",
      fullName: "Priya HR Manager",
      email: "hr@gmail.com",
      passwordHash: hrHash,
      department: "Human Resources",
      designation: "HR Manager",
      joinDate: new Date("2024-02-01"),
      role: "HR_MANAGER",
      skillsJson: JSON.stringify(["HR Operations", "Compliance"]),
      mustResetPassword: false,
    },
  });

  const emp1 = await prisma.user.upsert({
    where: { employeeId: "EMP-003" },
    update: { email: "rubalatha@gmail.com" },
    create: {
      employeeId: "EMP-003",
      fullName: "Asha Nair",
      email: "rubalatha@gmail.com",
      passwordHash: empHash,
      department: "Engineering",
      designation: "Full Stack Developer",
      joinDate: new Date("2025-03-10"),
      role: "EMPLOYEE",
      skillsJson: JSON.stringify(["React", "Node.js", "TypeScript"]),
      mustResetPassword: false,
    },
  });

  const emp2 = await prisma.user.upsert({
    where: { email: "rahul@hazzino.com" },
    update: {},
    create: {
      employeeId: "EMP-004",
      fullName: "Rahul Menon",
      email: "rahul@hazzino.com",
      passwordHash: empHash,
      department: "QA & Engineering",
      designation: "QA Engineer",
      joinDate: new Date("2025-05-15"),
      role: "EMPLOYEE",
      skillsJson: JSON.stringify(["QA", "Python", "Playwright"]),
      mustResetPassword: false,
    },
  });

  for (const user of [admin, hr, emp1, emp2]) {
    for (const p of policies) {
      await prisma.leaveBalance.upsert({
        where: { userId_category_year: { userId: user.id, category: p.category, year } },
        update: {},
        create: { userId: user.id, category: p.category, year, allocated: p.annualQuota },
      });
    }
  }

  const existingAnn = await prisma.channel.findFirst({ where: { type: "ANNOUNCEMENT" } });
  if (!existingAnn) {
    await prisma.channel.create({ data: { type: "ANNOUNCEMENT", name: "Company Announcements" } });
  }

  const existingWs = await prisma.workspace.findFirst({ where: { name: "Core ERP Platform" } });
  if (!existingWs) {
    const dueTomorrow = new Date(Date.now() + 18 * 60 * 60 * 1000);
    const dueInTwoDays = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const overdueDate = new Date(Date.now() - 12 * 60 * 60 * 1000);

    await prisma.workspace.create({
      data: {
        name: "Core ERP Platform",
        description: "Internal employee, task, leave, and collaboration platform",
        members: {
          create: [
            { userId: admin.id, isCoordinator: true },
            { userId: emp1.id, isCoordinator: true },
            { userId: emp2.id, isCoordinator: false },
          ],
        },
        channels: {
          create: { type: "WORKSPACE", name: "Core ERP Platform Chat" },
        },
        tasks: {
          create: [
            {
              title: "Implement RBAC & Session Revocation",
              description: "JWT + Session validation with instant offboarding",
              status: "IN_PROGRESS",
              priority: "HIGH",
              estimatedHours: 8,
              dueDate: dueTomorrow,
              assignees: { create: [{ userId: emp1.id }] },
              subtasks: {
                create: [
                  { title: "Create Session table", isDone: true },
                  { title: "Add deactivate endpoint", isDone: false },
                ],
              },
            },
            {
              title: "Verify Leave Handover E2E Flow",
              description: "Ensure due tasks require a backup teammate",
              status: "TODO",
              priority: "CRITICAL",
              isOverdue: true,
              estimatedHours: 4,
              dueDate: overdueDate,
              assignees: { create: [{ userId: emp1.id }, { userId: emp2.id }] },
            },
            {
              title: "Build HR Excel & PDF Export",
              description: "Monthly attendance and leave balances report",
              status: "BACKLOG",
              priority: "MEDIUM",
              estimatedHours: 6,
              dueDate: dueInTwoDays,
              assignees: { create: [{ userId: emp2.id }] },
            },
          ],
        },
      },
    });
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
