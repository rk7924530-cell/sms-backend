import { Router } from "express";
import {
  getDevices,
  getDeviceById,
  updateDevice,
  updateDeviceStatus,
  deleteDevice,
} from "../controllers/device.controller.js";
import { getMessagesByDevice } from "../controllers/message.controller.js";

const router = Router();

router.get("/",                    getDevices);
router.get("/:id",                 getDeviceById);
router.patch("/:id",               updateDevice);
router.patch("/:id/status",        updateDeviceStatus);
router.delete("/:id",              deleteDevice);

// Messages scoped to a device: GET /api/v1/devices/:id/messages
router.get("/:id/messages",        getMessagesByDevice);

export default router;
