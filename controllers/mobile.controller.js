import Device from "../models/Device.js";
import Consent from "../models/Consent.js";
import Message from "../models/Message.js";
import { ApiResponse, paginatedData } from "../utils/apiResponse.js";
import { ApiError } from "../utils/apiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Categories that must never be accepted from a mobile device
const BLOCKED_CATEGORIES = ["otp", "auth", "password-reset", "sensitive-banking"];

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
// Android app submits an explicitly selected, non-sensitive message.
// Body: { messageId, sender, messageBody, messageDate, category }
const submitMessage = asyncHandler(async (req, res) => {
  // 1. Consent check
  const consent = await Consent.findOne({ deviceId: req.device._id }).lean();
  if (!consent || consent.status !== "GRANTED") {
    throw new ApiError(403, "Consent not granted. Grant consent before sharing messages.");
  }

  // 2. Sync status check
  if (req.device.syncStatus === "PAUSED") {
    throw new ApiError(403, "Message sharing is paused for this device.");
  }

  const { messageId, sender, messageBody, messageDate, category = "general" } = req.body;

  if (!messageId || !sender || !messageBody || !messageDate) {
    throw new ApiError(400, "messageId, sender, messageBody and messageDate are required");
  }

  // 3. Block sensitive categories
  const lowerCategory = String(category).toLowerCase().trim();
  if (BLOCKED_CATEGORIES.includes(lowerCategory)) {
    throw new ApiError(
      422,
      `Category "${category}" is not permitted. OTPs, auth codes and sensitive banking messages must not be shared.`
    );
  }

  // 4. Validate category is in consent's authorised list
  if (
    consent.authorizedCategories.length > 0 &&
    !consent.authorizedCategories.includes(lowerCategory)
  ) {
    throw new ApiError(
      422,
      `Category "${category}" is not in the authorized categories for this device.`
    );
  }

  // 5. Lightweight content guard — reject common OTP patterns
  const otpPattern =
    /\b(?:otp|one.?time.?password|verification code|auth.?code|password reset)\b/i;
  if (otpPattern.test(messageBody)) {
    throw new ApiError(
      422,
      "Message appears to contain an OTP or authentication code and cannot be shared."
    );
  }

  // 6. Store (duplicate-safe via unique index)
  const msgDateParsed = new Date(messageDate);
  if (isNaN(msgDateParsed)) throw new ApiError(400, "Invalid messageDate");

  const message = await Message.create({
    ownerId: req.device.ownerId,
    deviceId: req.device._id,
    messageId,
    sender,
    messageBody,
    messageDate: msgDateParsed,
    category: lowerCategory,
    sharedAt: new Date(),
  });

  // 7. Update lastSyncAt
  await Device.findByIdAndUpdate(req.device._id, {
    $set: { lastSyncAt: new Date(), lastSeenAt: new Date() },
  });

  res.status(201).json(
    new ApiResponse(201, "Message shared successfully", { messageId: message._id })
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
  getMobileDevice,
  heartbeat,
  getConsent,
  updateConsent,
  submitMessage,
  getMobileMessages,
  selfRevoke,
};
