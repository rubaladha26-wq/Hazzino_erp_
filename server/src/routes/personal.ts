import { Router } from "express";
import { prisma } from "../prisma";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();

// Private To-Dos (only visible to creator)
router.get("/todos", authenticate, async (req: AuthRequest, res) => {
  const todos = await prisma.personalTodo.findMany({
    where: { userId: req.user!.id },
    orderBy: [{ isDone: "asc" }, { createdAt: "desc" }],
  });
  res.json(todos);
});

router.post("/todos", authenticate, async (req: AuthRequest, res) => {
  const todo = await prisma.personalTodo.create({
    data: {
      userId: req.user!.id,
      title: req.body.title,
      dueAt: req.body.dueAt ? new Date(req.body.dueAt) : null,
    },
  });
  res.status(201).json(todo);
});

router.patch("/todos/:id", authenticate, async (req: AuthRequest, res) => {
  const updated = await prisma.personalTodo.updateMany({
    where: { id: req.params.id as string, userId: req.user!.id },
    data: { isDone: req.body.isDone, title: req.body.title },
  });
  res.json(updated);
});

// One-click promotion of personal to-do into a workspace task
router.post("/todos/:id/promote", authenticate, async (req: AuthRequest, res) => {
  const todo = await prisma.personalTodo.findFirst({
    where: { id: req.params.id as string, userId: req.user!.id },
  });
  if (!todo) return res.status(404).json({ error: "To-do not found" });

  const task = await prisma.$transaction(async (tx) => {
    const created = await tx.task.create({
      data: {
        workspaceId: req.body.workspaceId,
        title: todo.title,
        dueDate: todo.dueAt,
        status: "TODO",
        assignees: { create: [{ userId: req.user!.id }] },
      },
    });
    await tx.personalTodo.update({ where: { id: todo.id }, data: { promotedTaskId: created.id } });
    return created;
  });
  res.status(201).json(task);
});

// Private Notes + Publish to Workspace Wiki
router.get("/notes", authenticate, async (req: AuthRequest, res) => {
  const notes = await prisma.note.findMany({
    where: { authorId: req.user!.id },
    orderBy: { updatedAt: "desc" },
  });
  res.json(notes);
});

router.post("/notes", authenticate, async (req: AuthRequest, res) => {
  const note = await prisma.note.create({
    data: {
      authorId: req.user!.id,
      title: req.body.title,
      content: req.body.content,
      isPublicToWiki: false, // Strictly private by default
    },
  });
  res.status(201).json(note);
});

router.patch("/notes/:id/publish", authenticate, async (req: AuthRequest, res) => {
  const existing = await prisma.note.findFirst({ where: { id: req.params.id as string, authorId: req.user!.id } });
  if (!existing) return res.status(404).json({ error: "Note not found" });

  const updated = await prisma.note.update({
    where: { id: existing.id },
    data: { isPublicToWiki: true, workspaceId: req.body.workspaceId },
  });
  res.json(updated);
});

export default router;
