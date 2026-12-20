import mongoose from "mongoose";
import Message from "../models/Message.js";
import Device from "../models/Device.js";
import { ApiResponse, paginatedData } from "../utils/apiResponse.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// ── Helpers ──────────────────────────────────────────────────────────────────
const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const buildMessageFilter = (query) => {
  const { search, deviceId, startDate, endDate, category } = query;
  const filter = {};

  if (deviceId) {
    if (!isValidObjectId(deviceId)) throw new ApiError(400, "Invalid deviceId");
    filter.deviceId = new mongoose.Types.ObjectId(deviceId);
  }

  if (search?.trim()) {
    filter.sender = { $regex: search.trim(), $options: "i" };
  }

  if (category?.trim()) {
    filter.category = category.trim().toLowerCase();
  }

  if (startDate || endDate) {
    filter.messageDate = {};
    if (startDate) {
      const start = new Date(startDate);
      if (isNaN(start)) throw new ApiError(400, "Invalid startDate");
      filter.messageDate.$gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      if (isNaN(end)) throw new ApiError(400, "Invalid endDate");
      end.setHours(23, 59, 59, 999);
      filter.messageDate.$lte = end;
    }
  }

  return filter;
};

// GET /api/v1/messages
const getMessages = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
  const skip = (pageNum - 1) * limitNum;

  const filter = buildMessageFilter(req.query);

  const [messages, totalRecords] = await Promise.all([
    Message.find(filter)
      .sort({ messageDate: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate("deviceId", "deviceName manufacturer model status")
      .lean(),
    Message.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      "Messages fetched successfully",
      paginatedData(messages, totalRecords, pageNum, limitNum)
    )
  );
});

// GET /api/v1/messages/:id
const getMessageById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, "Invalid message ID");

  const message = await Message.findById(id)
    .populate("deviceId", "deviceName manufacturer model status")
    .lean();

  if (!message) throw new ApiError(404, "Message not found");

  res.status(200).json(
    new ApiResponse(200, "Message fetched successfully", message)
  );
});

// GET /api/v1/devices/:id/messages
const getMessagesByDevice = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, "Invalid device ID");

  const device = await Device.findById(id).lean();
  if (!device) throw new ApiError(404, "Device not found");

  const { page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
  const skip = (pageNum - 1) * limitNum;

  // Merge device id into query filters
  const filter = buildMessageFilter({ ...req.query, deviceId: id });

  const [messages, totalRecords] = await Promise.all([
    Message.find(filter)
      .sort({ messageDate: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Message.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      "Device messages fetched successfully",
      paginatedData(messages, totalRecords, pageNum, limitNum)
    )
  );
});

// DELETE /api/v1/messages/:id
const deleteMessage = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, "Invalid message ID");

  const message = await Message.findByIdAndDelete(id).lean();
  if (!message) throw new ApiError(404, "Message not found");

  res.status(200).json(
    new ApiResponse(200, "Message deleted successfully", { messageId: message._id })
  );
});

export { getMessages, getMessageById, getMessagesByDevice, deleteMessage };
