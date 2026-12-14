import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import http from "http";
import { initSocket } from "./socket";
import "./jobs/priorityCron";
import "./jobs/standupBot";

import authRoutes from "./routes/auth";
import userRoutes from "./routes/users";
import workspaceRoutes from "./routes/workspaces";
import taskRoutes from "./routes/tasks";
import leaveRoutes from "./routes/leaves";
import chatRoutes from "./routes/chat";
import meetingRoutes from "./routes/meetings";
import personalRoutes from "./routes/personal";
import dsrRoutes from "./routes/dsr";
import reportRoutes from "./routes/reports";
import assetRoutes from "./routes/assets";
import publicClientRoutes from "./routes/publicClient";
import erpExtendedRoutes from "./routes/erpExtended";

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:3000" }));
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/leaves", leaveRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/meetings", meetingRoutes);
app.use("/api/personal", personalRoutes);
app.use("/api/dsr", dsrRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/hr-vault", assetRoutes);
app.use("/api", publicClientRoutes);
app.use("/api/erp", erpExtendedRoutes);

const server = http.createServer(app);
initSocket(server);

const port = Number(process.env.PORT || 4000);
server.listen(port, () => {
  console.log(`Hazzino ERP API listening on http://localhost:${port}`);
});
