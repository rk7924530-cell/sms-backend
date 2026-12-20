import crypto from "crypto";
import Device from "../models/Device.js";
import Consent from "../models/Consent.js";
import Message from "../models/Message.js";
import Admin from "../models/Admin.js";
import { ApiResponse, paginatedData } from "../utils/apiResponse.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Categories that must never be accepted from a mobile device
const BLOCKED_CATEGORIES = ["otp", "auth", "password-reset", "sensitive-banking"];

// ── POST /api/v1/mobile/auto-register ────────────────────────────────────────
// Called by the app on first launch. No auth required.
// Creates (or recovers) a device record and returns a device token.
// Body: { deviceId, deviceName, manufacturer, model, androidVersion, appVersion }
const autoRegister = asyncHandler(async (req, res) => {
  const {
    deviceId,
    deviceName,
    manufacturer = "",
    model = "",
    androidVersion = "",
    appVersion = "",
  } = req.body;

  if (!deviceId || !deviceName) {
    throw new ApiError(400, "deviceId and deviceName are required");
  }

  // Find the active admin to attach this device to
  const admin = await Admin.findOne({ status: "ACTIVE" }).lean();
  if (!admin) throw new ApiError(500, "No active admin found on server");

  // Check if this device already exists
  let device = await Device.findOne({ deviceId }).select("+deviceToken");

  if (device) {
    // Device already registered — if revoked, refuse re-registration
    if (device.status === "REVOKED") {
      throw new ApiError(403, "This device has been revoked by the administrator.");
    }

    // Return existing token so app can recover after reinstall if token is lost
    if (!device.deviceToken) {
      // Token was wiped (e.g. after selfRevoke) — issue a fresh one
      const newToken = crypto.randomBytes(32).toString("hex");
      device = await Device.findByIdAndUpdate(
        device._id,
        { $set: { deviceToken: newToken, status: "ACTIVE", lastSeenAt: new Date() } },
        { new: true }
      ).select("+deviceToken");
    } else {
      await Device.findByIdAndUpdate(device._id, {
        $set: { lastSeenAt: new Date(), appVersion },
      });
    }

    const { deviceToken, ...safeDevice } = device.toObject();
    return res.status(200).json(
      new ApiResponse(200, "Device already registered", {
        device: safeDevice,
        deviceToken,
        isNew: false,
      })
    );
  }

  // New device — create it
  const newToken = crypto.randomBytes(32).toString("hex");

  device = await Device.create({
    deviceId,
    ownerId: admin._id,
    deviceName,
    manufacturer,
    model,
    androidVersion,
    appVersion,
    status: "ACTIVE",
    syncStatus: "ENABLED",
    consentStatus: "GRANTED",   // auto-granted on registration
    deviceToken: newToken,
    lastSeenAt: new Date(),
  });

  // Auto-grant consent for all safe categories
  await Consent.create({
    ownerId: admin._id,
    deviceId: device._id,
    authorizedCategories: ["delivery", "bank", "promo", "general", "otp-free"],
    status: "GRANTED",
    grantedAt: new Date(),
  });

  const { deviceToken: _t, ...safeDevice } = device.toObject();

  res.status(201).json(
    new ApiResponse(201, "Device registered successfully", {
      device: safeDevice,
      deviceToken: newToken,
      isNew: true,
    })
  );
});

// ── GET /api/v1/mobile/device ─────────────────────────────────────────────────
// Android app polls this to check its own status and consent.
const getMobileDevice = asyncHandler(async (req, res) => {
  const device = await Device.findById(req.device._id).lean();
  if (!device) throw new ApiError(404, "Device not found");

  const consent = await Consent.findOne({ deviceId: device._id }).lean();

  res.status(200).json(
    new ApiResponse(200, "Device status fetched successfully", {
      device,
      consent: consent || null,
    })
  );
});

// ── POST /api/v1/mobile/heartbeat ────────────────────────────────────────────
// App calls this periodically to update lastSeenAt / lastSyncAt.
const heartbeat = asyncHandler(async (req, res) => {
  const { appVersion } = req.body;

  const updates = { lastSeenAt: new Date() };
  if (appVersion) updates.appVersion = appVersion;

  await Device.findByIdAndUpdate(req.device._id, { $set: updates });

  res.status(200).json(new ApiResponse(200, "Heartbeat received", null));
});

// ── GET /api/v1/mobile/consent ───────────────────────────────────────────────
// Returns consent record for this device.
const getConsent = asyncHandler(async (req, res) => {
  const consent = await Consent.findOne({ deviceId: req.device._id }).lean();
  res.status(200).json(
    new ApiResponse(200, "Consent fetched", consent || null)
  );
});

// ── POST /api/v1/mobile/consent ──────────────────────────────────────────────
// Device owner explicitly grants or revokes consent.
// Body: { action: "GRANT" | "REVOKE", authorizedCategories?: string[] }
const updateConsent = asyncHandler(async (req, res) => {
  const { action, authorizedCategories = ["delivery", "bank", "promo", "general", "otp-free"] } =
    req.body;

  if (!["GRANT", "REVOKE"].includes(action)) {
    throw new ApiError(400, "action must be GRANT or REVOKE");
  }

  const now = new Date();
  const consentStatus = action === "GRANT" ? "GRANTED" : "REVOKED";

  const consentUpdate = {
    ownerId: req.device.ownerId,
    deviceId: req.device._id,
    status: consentStatus,
    authorizedCategories: action === "GRANT" ? authorizedCategories : [],
    grantedAt: action === "GRANT" ? now : null,
    revokedAt: action === "REVOKE" ? now : null,
  };

  const consent = await Consent.findOneAndUpdate(
    { deviceId: req.device._id },
    { $set: consentUpdate },
    { upsert: true, new: true, runValidators: true }
  ).lean();

  // Mirror consent status on the device record
  await Device.findByIdAndUpdate(req.device._id, {
    $set: {
      consentStatus,
      syncStatus: action === "GRANT" ? "ENABLED" : "PAUSED",
    },
  });

  res.status(200).json(
    new ApiResponse(200, `Consent ${consentStatus.toLowerCase()} successfully`, consent)
  );
});

// ── POST /api/v1/mobile/messages ─────────────────────────────────────────────
// Android app submits a synced SMS message.
// Body: { messageId, sender, messageBody, messageDate, category }
const submitMessage = asyncHandler(async (req, res) => {
  // 1. Device must be ACTIVE and sync ENABLED
  if (req.device.syncStatus === "PAUSED") {
    throw new ApiError(403, "Message sync is paused for this device.");
  }

  const { messageId, sender, messageBody, messageDate, category = "general" } = req.body;

  if (!messageId || !sender || !messageBody || !messageDate) {
    throw new ApiError(400, "messageId, sender, messageBody and messageDate are required");
  }

  // 2. Block sensitive categories
  const lowerCategory = String(category).toLowerCase().trim();
  if (BLOCKED_CATEGORIES.includes(lowerCategory)) {
    throw new ApiError(
      422,
      `Category "${category}" is not permitted. OTPs, auth codes and sensitive banking messages must not be shared.`
    );
  }

  // 3. OTP content guard
  const otpPattern =
    /\b(?:otp|one.?time.?password|verification code|auth.?code|password reset)\b/i;
  if (otpPattern.test(messageBody)) {
    throw new ApiError(
      422,
      "Message appears to contain an OTP or authentication code and cannot be synced."
    );
  }

  // 4. Store — duplicate-safe via unique index on (deviceId, messageId)
  const msgDateParsed = new Date(messageDate);
  if (isNaN(msgDateParsed)) throw new ApiError(400, "Invalid messageDate");

  let message;
  try {
    message = await Message.create({
      ownerId: req.device.ownerId,
      deviceId: req.device._id,
      messageId,
      sender,
      messageBody,
      messageDate: msgDateParsed,
      category: lowerCategory,
      sharedAt: new Date(),
    });
  } catch (err) {
    // Duplicate key — already synced, return 200 silently
    if (err.code === 11000) {
      return res.status(200).json(
        new ApiResponse(200, "Message already synced", { duplicate: true })
      );
    }
    throw err;
  }

  // 5. Update lastSyncAt
  await Device.findByIdAndUpdate(req.device._id, {
    $set: { lastSyncAt: new Date(), lastSeenAt: new Date() },
  });

  res.status(201).json(
    new ApiResponse(201, "Message synced successfully", { messageId: message._id })
  );
});

// ── GET /api/v1/mobile/messages ──────────────────────────────────────────────
// Returns messages previously submitted by this device (device view).
const getMobileMessages = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit)));
  const skip = (pageNum - 1) * limitNum;

  const [messages, totalRecords] = await Promise.all([
    Message.find({ deviceId: req.device._id })
      .sort({ messageDate: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Message.countDocuments({ deviceId: req.device._id }),
  ]);

  res.status(200).json(
    new ApiResponse(
      200,
      "Messages fetched",
      paginatedData(messages, totalRecords, pageNum, limitNum)
    )
  );
});

// ── DELETE /api/v1/mobile/device ─────────────────────────────────────────────
// Device owner self-revokes (from the Settings screen).
const selfRevoke = asyncHandler(async (req, res) => {
  // Revoke consent
  await Consent.findOneAndUpdate(
    { deviceId: req.device._id },
    {
      $set: {
        status: "REVOKED",
        authorizedCategories: [],
        revokedAt: new Date(),
        grantedAt: null,
      },
    }
  );

  // Revoke device
  await Device.findByIdAndUpdate(req.device._id, {
    $set: {
      status: "REVOKED",
      syncStatus: "PAUSED",
      consentStatus: "REVOKED",
      deviceToken: null,
    },
  });

  res.status(200).json(
    new ApiResponse(200, "Device revoked. Credentials cleared.", null)
  );
});

export {
  autoRegister,
  getMobileDevice,
  heartbeat,
  getConsent,
  updateConsent,
  submitMessage,
  getMobileMessages,
  selfRevoke,
};
