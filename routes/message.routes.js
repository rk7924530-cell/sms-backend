import { Router } from "express";
import {
  getMessages,
  getMessageById,
  deleteMessage,
} from "../controllers/message.controller.js";

const router = Router();

router.get("/",        getMessages);
router.get("/:id",     getMessageById);
router.delete("/:id",  deleteMessage);

export default router;
