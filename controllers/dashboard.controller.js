import Device from "../models/Device.js";
import Message from "../models/Message.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// GET /api/v1/dashboard/stats
const getDashboardStats = asyncHandler(async (req, res) => {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [
    totalDevices,
    activeDevices,
    inactiveDevices,
    totalMessages,
    todayMessages,
  ] = await Promise.all([
    Device.countDocuments({}),
    Device.countDocuments({ status: "ACTIVE" }),
    Device.countDocuments({ status: "INACTIVE" }),
    Message.countDocuments({}),
    Message.countDocuments({ messageDate: { $gte: todayStart } }),
  ]);

  res.status(200).json(
    new ApiResponse(200, "Dashboard stats fetched successfully", {
      totalDevices,
      activeDevices,
      inactiveDevices,
      totalMessages,
      todayMessages,
    })
  );
});

// GET /api/v1/dashboard/device-summary
const getDeviceSummary = asyncHandler(async (req, res) => {
  const summary = await Device.aggregate([
    {
      $lookup: {
        from: "messages",
        localField: "_id",
        foreignField: "deviceId",
        as: "messages",
      },
    },
    {
      $project: {
        deviceId: "$deviceId",
        deviceName: 1,
        manufacturer: 1,
        model: 1,
        status: 1,
        syncStatus: 1,
        lastSyncAt: 1,
        totalMessages: { $size: "$messages" },
      },
    },
    { $sort: { totalMessages: -1 } },
  ]);

  res.status(200).json(
    new ApiResponse(200, "Device summary fetched successfully", summary)
  );
});

// GET /api/v1/dashboard/recent-messages
const getRecentMessages = asyncHandler(async (req, res) => {
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10));

  const messages = await Message.find({})
    .sort({ messageDate: -1 })
    .limit(limit)
    .populate("deviceId", "deviceName manufacturer model status")
    .lean();

  res.status(200).json(
    new ApiResponse(200, "Recent messages fetched successfully", messages)
  );
});

export { getDashboardStats, getDeviceSummary, getRecentMessages };
