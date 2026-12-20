import "dotenv/config";
import dns from "dns";
import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";

// Force Google DNS to fix Atlas SRV resolution on restrictive networks
dns.setServers(["8.8.8.8", "8.8.4.4"]);
import { errorMiddleware } from "./middlewares/error.middleware.js";

// Route imports
import healthRouter from "./routes/health.routes.js";
import adminRouter from "./routes/admin.routes.js";
import deviceRouter from "./routes/device.routes.js";
import messageRouter from "./routes/message.routes.js";
import dashboardRouter from "./routes/dashboard.routes.js";
import pairingRouter from "./routes/pairing.routes.js";
import mobileRouter from "./routes/mobile.routes.js";

const app = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Routes ──────────────────────────────────────────────────────────────────
app.use("/api/v1/health", healthRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/devices", deviceRouter);
app.use("/api/v1/messages", messageRouter);
app.use("/api/v1/dashboard", dashboardRouter);
app.use("/api/v1/pairing", pairingRouter);
app.use("/api/v1/mobile", mobileRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, statusCode: 404, message: "Route not found" });
});

// ── Global error handler ────────────────────────────────────────────────────
app.use(errorMiddleware);

// ── Start ───────────────────────────────────────────────────────────────────
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT} [${process.env.NODE_ENV}]`);
  });
});
