import { Router } from "express";
import { verifyDeviceToken } from "../middlewares/deviceAuth.middleware.js";
import {
  autoRegister,
  getMobileDevice,
  heartbeat,
  getConsent,
  updateConsent,
  submitMessage,
  getMobileMessages,
  selfRevoke,
} from "../controllers/mobile.controller.js";

const router = Router();

// ── Public route (no token needed) ──────────────────────────────────────────
// App calls this on first launch to self-register without any pairing code
router.post("/auto-register", autoRegister);

// ── All routes below require a valid device token ────────────────────────────
router.use(verifyDeviceToken);

router.get("/device", getMobileDevice);
router.post("/heartbeat", heartbeat);
router.get("/consent", getConsent);
router.post("/consent", updateConsent);
router.post("/messages", submitMessage);
router.get("/messages", getMobileMessages);
router.delete("/device", selfRevoke);

export default router;
