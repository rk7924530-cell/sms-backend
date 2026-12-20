import mongoose from "mongoose";

const consentSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: [true, "Owner ID is required"],
    },
    deviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Device",
      required: [true, "Device ID is required"],
    },
    authorizedCategories: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["GRANTED", "REVOKED", "PENDING"],
      default: "PENDING",
    },
    grantedAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// One consent record per device
consentSchema.index({ deviceId: 1 }, { unique: true });
consentSchema.index({ ownerId: 1, status: 1 });

const Consent = mongoose.model("Consent", consentSchema);
export default Consent;
