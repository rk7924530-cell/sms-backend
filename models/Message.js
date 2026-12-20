import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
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
    messageId: {
      type: String,
      required: [true, "Message ID is required"],
      trim: true,
    },
    sender: {
      type: String,
      required: [true, "Sender is required"],
      trim: true,
    },
    messageBody: {
      type: String,
      required: [true, "Message body is required"],
      trim: true,
    },
    messageDate: {
      type: Date,
      required: [true, "Message date is required"],
    },
    category: {
      type: String,
      trim: true,
      default: "general",
    },
    sharedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Prevent duplicate messages per device
messageSchema.index({ deviceId: 1, messageId: 1 }, { unique: true });

// Efficient queries for owner-level data isolation + date sorting
messageSchema.index({ ownerId: 1, messageDate: -1 });
messageSchema.index({ deviceId: 1, messageDate: -1 });
messageSchema.index({ sender: "text" });

const Message = mongoose.model("Message", messageSchema);
export default Message;
