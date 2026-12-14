import { Router } from "express";
import { prisma } from "../prisma";
import { authenticate, requireRole, AuthRequest } from "../middleware/auth";

const router = Router();
const hrOrAdmin = requireRole("HR_MANAGER", "ADMIN");

// ================= PAYSLIPS =================
router.get("/payslips", authenticate, hrOrAdmin, async (_req, res) => {
  const payslips = await prisma.payslip.findMany({
    include: { user: { select: { id: true, employeeId: true, fullName: true, department: true, designation: true } } },
    orderBy: { createdAt: "desc" },
  });
  res.json(payslips);
});

router.post("/payslips", authenticate, hrOrAdmin, async (req: AuthRequest, res) => {
  const { userId, month, basicPay, allowances = 0, deductions = 0, status = "DRAFT" } = req.body;
  const basic = Number(basicPay || 0);
  const allow = Number(allowances || 0);
  const ded = Number(deductions || 0);
  const netPay = basic + allow - ded;

  const slip = await prisma.payslip.create({
    data: {
      userId,
      month,
      basicPay: basic,
      allowances: allow,
      deductions: ded,
      netPay,
      status,
      paidAt: status === "PAID" ? new Date() : null,
    },
    include: { user: { select: { id: true, employeeId: true, fullName: true } } },
  });

  await prisma.auditLog.create({
    data: { actorId: req.user!.id, action: "PAYSLIP_CREATED", entity: "Payslip", entityId: slip.id },
  });
  res.status(201).json(slip);
});

router.patch("/payslips/:id", authenticate, hrOrAdmin, async (req, res) => {
  const status = req.body.status as string;
  const updated = await prisma.payslip.update({
    where: { id: req.params.id as string },
    data: { status, paidAt: status === "PAID" ? new Date() : null },
  });
  res.json(updated);
});

// ================= CLIENT CONTRACTS =================
router.get("/contracts", authenticate, hrOrAdmin, async (_req, res) => {
  const contracts = await prisma.clientContract.findMany({ orderBy: { createdAt: "desc" } });
  res.json(contracts);
});

router.post("/contracts", authenticate, hrOrAdmin, async (req: AuthRequest, res) => {
  const { title, clientName, clientEmail, contractValue, startDate, endDate, status = "ACTIVE", documentUrl, notes } = req.body;
  const contract = await prisma.clientContract.create({
    data: {
      title,
      clientName,
      clientEmail,
      contractValue: Number(contractValue || 0),
      startDate: new Date(startDate),
      endDate: endDate ? new Date(endDate) : null,
      status,
      documentUrl,
      notes,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: req.user!.id, action: "CONTRACT_CREATED", entity: "ClientContract", entityId: contract.id },
  });
  res.status(201).json(contract);
});

router.patch("/contracts/:id", authenticate, hrOrAdmin, async (req, res) => {
  const updated = await prisma.clientContract.update({
    where: { id: req.params.id as string },
    data: { status: req.body.status },
  });
  res.json(updated);
});

// ================= FINANCE SUMMARY =================
router.get("/finance/summary", authenticate, hrOrAdmin, async (_req, res) => {
  const [invoices, expenses, payments, payslips] = await Promise.all([
    prisma.estimateInvoice.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.expense.findMany({ orderBy: { expenseDate: "desc" } }),
    prisma.payment.findMany({ orderBy: { paidAt: "desc" } }),
    prisma.payslip.findMany({ where: { status: "PAID" } }),
  ]);

  const totalRevenue = payments.filter((p) => p.status === "COMPLETED").reduce((s, p) => s + p.amount, 0);
  const totalExpenses = expenses.filter((e) => e.status === "APPROVED").reduce((s, e) => s + e.amount, 0);
  const totalPayroll = payslips.reduce((s, p) => s + p.netPay, 0);
  const pendingInvoices = invoices
    .filter((i) => i.docType === "INVOICE" && i.status !== "PAID")
    .reduce((s, i) => s + i.totalAmount, 0);

  res.json({
    totalRevenue,
    totalExpenses,
    totalPayroll,
    netBalance: totalRevenue - totalExpenses - totalPayroll,
    pendingInvoices,
    recentPayments: payments.slice(0, 6),
    recentExpenses: expenses.slice(0, 6),
  });
});

// ================= EXPENSES =================
router.get("/expenses", authenticate, hrOrAdmin, async (_req, res) => {
  const expenses = await prisma.expense.findMany({ orderBy: { expenseDate: "desc" } });
  res.json(expenses);
});

router.post("/expenses", authenticate, hrOrAdmin, async (req: AuthRequest, res) => {
  const { title, category, amount, expenseDate, notes } = req.body;
  const expense = await prisma.expense.create({
    data: {
      title,
      category,
      amount: Number(amount || 0),
      expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
      notes,
      createdById: req.user!.id,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: req.user!.id, action: "EXPENSE_CREATED", entity: "Expense", entityId: expense.id },
  });
  res.status(201).json(expense);
});

router.patch("/expenses/:id", authenticate, hrOrAdmin, async (req, res) => {
  const updated = await prisma.expense.update({
    where: { id: req.params.id as string },
    data: { status: req.body.status },
  });
  res.json(updated);
});

// ================= ESTIMATES & INVOICES =================
router.get("/invoices", authenticate, hrOrAdmin, async (_req, res) => {
  const list = await prisma.estimateInvoice.findMany({ orderBy: { createdAt: "desc" } });
  res.json(list);
});

router.post("/invoices", authenticate, hrOrAdmin, async (req: AuthRequest, res) => {
  const { docType = "INVOICE", number, clientName, clientEmail, subtotal, taxAmount = 0, dueDate, status = "SENT" } = req.body;
  const sub = Number(subtotal || 0);
  const tax = Number(taxAmount || 0);
  const doc = await prisma.estimateInvoice.create({
    data: {
      docType,
      number,
      clientName,
      clientEmail,
      subtotal: sub,
      taxAmount: tax,
      totalAmount: sub + tax,
      dueDate: dueDate ? new Date(dueDate) : null,
      status,
    },
  });
  await prisma.auditLog.create({
    data: { actorId: req.user!.id, action: `${docType}_CREATED`, entity: "EstimateInvoice", entityId: doc.id },
  });
  res.status(201).json(doc);
});

router.patch("/invoices/:id", authenticate, hrOrAdmin, async (req, res) => {
  const { docType, status } = req.body;
  const updated = await prisma.estimateInvoice.update({
    where: { id: req.params.id as string },
    data: { ...(docType ? { docType } : {}), ...(status ? { status } : {}) },
  });
  res.json(updated);
});

// ================= PAYMENTS =================
router.get("/payments", authenticate, hrOrAdmin, async (_req, res) => {
  const list = await prisma.payment.findMany({
    include: { invoice: { select: { id: true, number: true, clientName: true } } },
    orderBy: { paidAt: "desc" },
  });
  res.json(list);
});

router.post("/payments", authenticate, hrOrAdmin, async (req: AuthRequest, res) => {
  const { invoiceId, payerName, amount, method = "BANK_TRANSFER", referenceNo, status = "COMPLETED" } = req.body;
  const payment = await prisma.$transaction(async (tx) => {
    const p = await tx.payment.create({
      data: {
        invoiceId: invoiceId || null,
        payerName,
        amount: Number(amount || 0),
        method,
        referenceNo,
        status,
      },
    });
    if (invoiceId && status === "COMPLETED") {
      await tx.estimateInvoice.update({ where: { id: invoiceId }, data: { status: "PAID" } });
    }
    await tx.auditLog.create({
      data: { actorId: req.user!.id, action: "PAYMENT_RECORDED", entity: "Payment", entityId: p.id },
    });
    return p;
  });
  res.status(201).json(payment);
});

// ================= SETTINGS & SMS GATEWAY =================
router.get("/settings", authenticate, hrOrAdmin, async (req, res) => {
  const category = req.query.category as string | undefined;
  const rows = await prisma.systemSetting.findMany({
    where: category ? { category } : undefined,
  });
  const mapped: Record<string, any> = {};
  for (const r of rows) {
    mapped[r.key] = JSON.parse(r.valueJson);
  }
  res.json(mapped);
});

router.put("/settings", authenticate, hrOrAdmin, async (req: AuthRequest, res) => {
  const { key, category, value } = req.body;
  const saved = await prisma.systemSetting.upsert({
    where: { key },
    update: { category, valueJson: JSON.stringify(value) },
    create: { key, category, valueJson: JSON.stringify(value) },
  });
  await prisma.auditLog.create({
    data: { actorId: req.user!.id, action: "SETTING_UPDATED", entity: "SystemSetting", entityId: key },
  });
  res.json({ key: saved.key, category: saved.category, value });
});

router.post("/sms/test", authenticate, hrOrAdmin, async (req: AuthRequest, res) => {
  const { phone, message } = req.body;
  await prisma.auditLog.create({
    data: {
      actorId: req.user!.id,
      action: "SMS_TEST_SENT",
      entity: "SMS",
      entityId: phone || "unknown",
      metaJson: JSON.stringify({ phone, message }),
    },
  });
  res.json({ status: "Queued test SMS", phone, message });
});

// ================= TAGS & FAVOURITE TAGS =================
router.get("/tags", authenticate, async (_req, res) => {
  const tags = await prisma.tag.findMany({ orderBy: [{ isFavourite: "desc" }, { name: "asc" }] });
  res.json(tags);
});

router.post("/tags", authenticate, async (req, res) => {
  const { name, color = "#4f46e5", isFavourite = false } = req.body;
  const tag = await prisma.tag.create({ data: { name, color, isFavourite: Boolean(isFavourite) } });
  res.status(201).json(tag);
});

router.patch("/tags/:id", authenticate, async (req, res) => {
  const tag = await prisma.tag.update({
    where: { id: req.params.id as string },
    data: {
      ...(req.body.isFavourite !== undefined ? { isFavourite: Boolean(req.body.isFavourite) } : {}),
      ...(req.body.name ? { name: req.body.name } : {}),
      ...(req.body.color ? { color: req.body.color } : {}),
    },
  });
  res.json(tag);
});

router.delete("/tags/:id", authenticate, async (req, res) => {
  await prisma.tag.delete({ where: { id: req.params.id as string } });
  res.json({ deleted: true });
});

export default router;
