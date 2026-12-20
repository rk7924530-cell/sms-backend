import { Router } from "express";
import mongoose from "mongoose";
import { ApiResponse } from "../utils/apiResponse.js";

const router = Router();

router.get("/", (req, res) => {
  const dbState = mongoose.connection.readyState;
  const dbStatus = dbState === 1 ? "connected" : "disconnected";

  res.status(200).json(
    new ApiResponse(200, "Server is running", { database: dbStatus })
  );
});

export default router;
