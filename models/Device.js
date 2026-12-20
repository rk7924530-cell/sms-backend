import mongoose from "mongoose";

const deviceSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: [true, "Device ID is required"],
      unique: true,
      trim: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: [true, "Owner ID is required"],
    },
    deviceName: {
      type: String,
      required: [true, "Device name is required"],
      trim: true,
      maxlength: [100, "Device name cannot exceed 100 characters"],
    },
    manufacturer: {
      type: String,
      trim: true,
      default: "",
    },
    model: {
      type: String,
      trim: true,
      default: "",
    },
    androidVersion: {
      type: String,
      trim: true,
      default: "",
    },
    appVersion: {
      type: String,
      trim: true,
      default: "",
    },
    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE", "REVOKED"],
      default: "ACTIVE",
    },
    syncStatus: {
      type: String,
      enum: ["ENABLED", "PAUSED"],
      default: "ENABLED",
    },
    consentStatus: {
      type: String,
      enum: ["GRANTED", "PENDING", "REVOKED"],
      default: "PENDING",
    },
    lastSeenAt: {
      type: Date,
      default: null,
    },
    lastSyncAt: {
      type: Date,
      default: null,
    },
    // Opaque token issued to the Android app after successful pairing.
    // The app sends this in every mobile API request as Bearer token.
    deviceToken: {
      type: String,
      default: null,
      select: false, // never returned in normal queries
    },
  },
  { timestamps: true }
);

// Index for owner-level queries and name search
deviceSchema.index({ ownerId: 1, status: 1 });
deviceSchema.index({ deviceName: "text" });

const Device = mongoose.model("Device", deviceSchema);
export default Device;
