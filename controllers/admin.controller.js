import Admin from "../models/Admin.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// GET /api/v1/admin/profile
// For local development returns the first (and only) admin record.
const getAdminProfile = asyncHandler(async (req, res) => {
  const admin = await Admin.findOne({ status: "ACTIVE" })
    .select("-__v")
    .lean();

  if (!admin) throw new ApiError(404, "Admin profile not found. Run the seed script first.");

  res.status(200).json(new ApiResponse(200, "Admin profile fetched successfully", admin));
});

// PATCH /api/v1/admin/profile
const updateAdminProfile = asyncHandler(async (req, res) => {
  const { name, email } = req.body;

  const allowedUpdates = {};
  if (name !== undefined) allowedUpdates.name = name;
  if (email !== undefined) allowedUpdates.email = email;

  if (!Object.keys(allowedUpdates).length) {
    throw new ApiError(400, "No valid fields provided. Allowed: name, email");
  }

  const admin = await Admin.findOneAndUpdate(
    { status: "ACTIVE" },
    { $set: allowedUpdates },
    { new: true, runValidators: true }
  )
    .select("-__v")
    .lean();

  if (!admin) throw new ApiError(404, "Admin profile not found");

  res.status(200).json(new ApiResponse(200, "Admin profile updated successfully", admin));
});

export { getAdminProfile, updateAdminProfile };
