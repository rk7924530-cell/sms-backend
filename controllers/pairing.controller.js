import crypto from "crypto";
import Admin from "../models/Admin.js";
import Device from "../models/Device.js";
import PairingToken from "../models/PairingToken.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const TOKEN_TTL_MINUTES = 10;

// ── POST /api/v1/pairing/generate ────────────────────────────────────────────
// Called by the web admin dashboard.
// Generates a fresh 6-character code valid for 10 minutes.
const generatePairingToken = asyncHandler(async (req, res) => {
  // Resolve the active admin (single-admin MVP; no login yet)
  const admin = await Admin.findOne({ status: "ACTIVE" }).lean();
  if (!admin) throw new ApiError(404, "No active admin found. Run the seed script.");

  // Expire any previously ACTIVE tokens for this admin so only one is live
  await PairingToken.updateMany(
    { ownerId: admin._id, status: "ACTIVE" },
    { $set: { status: "EXPIRED" } }
  );

  // Generate a 6-char uppercase alphanumeric code
  const code = crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 6);

  const expiresAt = new Date(Date.now() + TOKEN_TTL_MINUTES * 60 * 1000);

  const token = await PairingToken.create({
    ownerId: admin._id,
    code,
    expiresAt,
  });

  res.status(201).json(
    new ApiResponse(201, "Pairing code generated successfully", {
      code: token.code,
      expiresAt: token.expiresAt,
      expiresInMinutes: TOKEN_TTL_MINUTES,
    })
  );
});

// ── POST /api/v1/pairing/verify ──────────────────────────────────────────────
// Called by the Android app.
// Body: { code, deviceId, deviceName, manufacturer, model, androidVersion, appVersion }
// Returns the device record and a device-specific Bearer token.
const verifyPairingToken = asyncHandler(async (req, res) => {
  const {
    code,
    deviceId,
    deviceName,
    manufacturer = "",
    model = "",
    androidVersion = "",
    appVersion = "",
  } = req.body;

  if (!code || !deviceId || !deviceName) {
    throw new ApiError(400, "code, deviceId and deviceName are required");
  }

  const upperCode = String(code).trim().toUpperCase();

  // Find a valid ACTIVE token
  const pairingToken = await PairingToken.findOne({
    code: upperCode,
    status: "ACTIVE",
    expiresAt: { $gt: new Date() },
  });

  if (!pairingToken) {
    throw new ApiError(400, "Invalid or expired pairing code");
  }

  // Check whether this device has already been paired
  const existing = await Device.findOne({ deviceId }).select("+deviceToken").lean();
  if (existing) {
    // If not revoked, return existing credentials so the app can recover
    if (existing.status !== "REVOKED") {
      await PairingToken.findByIdAndUpdate(pairingToken._id, {
        status: "USED",
        usedByDeviceId: existing._id,
      });
      // Strip the token from the response — the app should already have it
      const { deviceToken: _t, ...safeDevice } = existing;
      return res.status(200).json(
        new ApiResponse(200, "Device already registered", {
          device: safeDevice,
          alreadyPaired: true,
        })
      );
    }
    throw new ApiError(409, "This device has been revoked and cannot be re-paired");
  }

  // Generate a new opaque device token
  const newDeviceToken = crypto.randomBytes(32).toString("hex");

  const device = await Device.create({
    deviceId,
    ownerId: pairingToken.ownerId,
    deviceName,
    manufacturer,
    model,
    androidVersion,
    appVersion,
    status: "ACTIVE",
    syncStatus: "ENABLED",
    consentStatus: "PENDING",
    deviceToken: newDeviceToken,
    lastSeenAt: new Date(),
  });

  // Mark token as used
  await PairingToken.findByIdAndUpdate(pairingToken._id, {
    status: "USED",
    usedByDeviceId: device._id,
  });

  // Return device data without the token field for the response body;
  // the token is returned separately so the app can store it securely.
  const { deviceToken: _t, ...safeDevice } = device.toObject();

  res.status(201).json(
    new ApiResponse(201, "Device paired successfully", {
      device: safeDevice,
      deviceToken: newDeviceToken,
    })
  );
});

// ── GET /api/v1/pairing/tokens ───────────────────────────────────────────────
// Called by the web dashboard to list recent tokens (admin view).
const listPairingTokens = asyncHandler(async (req, res) => {
  const admin = await Admin.findOne({ status: "ACTIVE" }).lean();
  if (!admin) throw new ApiError(404, "No active admin found");

  const tokens = await PairingToken.find({ ownerId: admin._id })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  res.status(200).json(new ApiResponse(200, "Pairing tokens fetched", tokens));
});

export { generatePairingToken, verifyPairingToken, listPairingTokens };
