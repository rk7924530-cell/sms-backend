import { Router } from "express";
import {
  getDashboardStats,
  getDeviceSummary,
  getRecentMessages,
} from "../controllers/dashboard.controller.js";

const router = Router();

router.get("/stats",           getDashboardStats);
router.get("/device-summary",  getDeviceSummary);
router.get("/recent-messages", getRecentMessages);

export default router;
