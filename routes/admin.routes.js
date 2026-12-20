import { Router } from "express";
import {
  getAdminProfile,
  updateAdminProfile,
} from "../controllers/admin.controller.js";

const router = Router();

router.get("/profile", getAdminProfile);
router.patch("/profile", updateAdminProfile);

export default router;
