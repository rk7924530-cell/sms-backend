import { Router } from "express";
import {
  generatePairingToken,
  verifyPairingToken,
  listPairingTokens,
} from "../controllers/pairing.controller.js";

const router = Router();

// Web dashboard calls this to create a one-time pairing code
router.post("/generate", generatePairingToken);

// Android app calls this to complete device registration
router.post("/verify", verifyPairingToken);

// Web dashboard view of recent pairing tokens
router.get("/tokens", listPairingTokens);

export default router;
