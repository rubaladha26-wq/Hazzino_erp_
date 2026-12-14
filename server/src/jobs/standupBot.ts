import cron from "node-cron";
import { prisma } from "../prisma";
import { emitToChannel } from "../socket";

// Daily Standup Bot: 9:30 AM Monday-Friday
cron.schedule("30 9 * * 1-5", async () => {
  try {
    const admin = await prisma.user.findFirst({ where: { role: "ADMIN" }, select: { id: true } });
    if (!admin) return;

    const workspaceChannels = await prisma.channel.findMany({ where: { type: "WORKSPACE" } });
    for (const ch of workspaceChannels) {
      const msg = await prisma.message.create({
        data: {
          channelId: ch.id,
          senderId: admin.id,
          isBot: true,
          content: "Standup Bot: Good morning! Please share (1) Yesterday's progress, (2) Today's plan, (3) Any blockers.",
        },
        include: { sender: { select: { id: true, fullName: true, role: true } } },
      });
      emitToChannel(ch.id, "message:new", msg);
    }
  } catch (err) {
    console.error("Standup bot error:", err);
  }
});
