import mongoose from "mongoose";
import Device from "../models/Device.js";
import Message from "../models/Message.js";
import { ApiResponse, paginatedData } from "../utils/apiResponse.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// ── Helpers ──────────────────────────────────────────────────────────────────
const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// GET /api/v1/devices
const getDevices = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    search = "",
    status,
    syncStatus,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
  const skip = (pageNum - 1) * limitNum;

  const filter = {};

  if (search.trim()) {
    filter.deviceName = { $regex: search.trim(), $options: "i" };
  }
  if (status) filter.status = status.toUpperCase();
  if (syncStatus) filter.syncStatus = syncStatus.toUpperCase();

  const [devices, totalRecords] = await Promise.all([
    Device.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Device.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      "Devices fetched successfully",
      paginatedData(devices, totalRecords, pageNum, limitNum)
    )
  );
});

// GET /api/v1/devices/:id
const getDeviceById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, "Invalid device ID");

  const device = await Device.findById(id).lean();
  if (!device) throw new ApiError(404, "Device not found");

  res.status(200).json(new ApiResponse(200, "Device fetched successfully", device));
});

// PATCH /api/v1/devices/:id  — update device name / basic info
const updateDevice = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, "Invalid device ID");

  const allowedFields = ["deviceName", "appVersion"];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }

  if (!Object.keys(updates).length) {
    throw new ApiError(400, "No valid fields provided for update");
  }

  const device = await Device.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true }
  ).lean();

  if (!device) throw new ApiError(404, "Device not found");

  res.status(200).json(new ApiResponse(200, "Device updated successfully", device));
});

// PATCH /api/v1/devices/:id/status  — change status or syncStatus
const updateDeviceStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, "Invalid device ID");

  const { status, syncStatus } = req.body;

  const validStatuses = ["ACTIVE", "INACTIVE", "REVOKED"];
  const validSyncStatuses = ["ENABLED", "PAUSED"];

  const updates = {};

  if (status !== undefined) {
    if (!validStatuses.includes(status)) {
      throw new ApiError(400, `status must be one of: ${validStatuses.join(", ")}`);
    }
    updates.status = status;
  }

  if (syncStatus !== undefined) {
    if (!validSyncStatuses.includes(syncStatus)) {
      throw new ApiError(400, `syncStatus must be one of: ${validSyncStatuses.join(", ")}`);
    }
    updates.syncStatus = syncStatus;
  }

  if (!Object.keys(updates).length) {
    throw new ApiError(400, "Provide status or syncStatus to update");
  }

  const device = await Device.findByIdAndUpdate(
    id,
    { $set: updates },
    { new: true, runValidators: true }
  ).lean();

  if (!device) throw new ApiError(404, "Device not found");

  res.status(200).json(
    new ApiResponse(200, "Device status updated successfully", device)
  );
});

// DELETE /api/v1/devices/:id  — revoke and soft-delete (set status REVOKED)
const deleteDevice = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new ApiError(400, "Invalid device ID");

  const device = await Device.findByIdAndUpdate(
    id,
    { $set: { status: "REVOKED", syncStatus: "PAUSED" } },
    { new: true }
  ).lean();

  if (!device) throw new ApiError(404, "Device not found");

  res.status(200).json(
    new ApiResponse(200, "Device revoked successfully", { deviceId: device._id })
  );
});

export {
  getDevices,
  getDeviceById,
  updateDevice,
  updateDeviceStatus,
  deleteDevice,
};
