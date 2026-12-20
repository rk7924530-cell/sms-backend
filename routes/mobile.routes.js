import { Router } from "express";
import { verifyDeviceToken } from "../middlewares/deviceAuth.middleware.js";
import {
  getMobileDevice,
  heartbeat,
  getConsent,
  updateConsent,
  submitMessage,
  getMobileMessages,
  selfRevoke,
} from "../controllers/mobile.controller.js";

const router = Router();

// All mobile routes require a valid device token
router.use(verifyDeviceToken);

router.get("/device",       getMobileDevice);
router.post("/heartbeat",   heartbeat);
router.get("/consent",      getConsent);
router.post("/consent",     updateConsent);
router.post("/messages",    submitMessage);
router.get("/messages",     getMobileMessages);
router.delete("/device",    selfRevoke);

export default router;
