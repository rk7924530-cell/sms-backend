import Device from "../models/Device.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * Verifies the Bearer device token sent by the Android app.
 *
 * Header:  Authorization: Bearer <deviceToken>
 *
 * On success, attaches `req.device` (the full Device document, including
 * ownerId) to the request so downstream controllers can use it.
 *
 * Rejects:
 *  - Missing / malformed header          → 401
 *  - Unknown token                        → 401
 *  - Device status REVOKED or INACTIVE    → 403
 */
const verifyDeviceToken = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "Device token required. Include Authorization: Bearer <token>");
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, "Device token is empty");
  }

  // deviceToken is excluded by default; use +deviceToken to include it
  const device = await Device.findOne({ deviceToken: token })
    .select("+deviceToken")
    .lean();

  if (!device) {
    throw new ApiError(401, "Invalid or unrecognised device token");
  }

  if (device.status === "REVOKED") {
    throw new ApiError(403, "Device has been revoked. Contact the administrator.");
  }

  if (device.status === "INACTIVE") {
    throw new ApiError(403, "Device is inactive. Contact the administrator.");
  }

  req.device = device;
  next();
});

export { verifyDeviceToken };
