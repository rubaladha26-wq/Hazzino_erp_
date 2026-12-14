import cron from "node-cron";
import { runPriorityEscalationJob } from "../services/priorityEngine";

// Escalate task priorities every 15 minutes
cron.schedule("*/15 * * * *", () => {
  runPriorityEscalationJob().catch((err) => console.error("Priority cron error:", err));
});
