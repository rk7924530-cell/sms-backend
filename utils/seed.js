/**
 * Synthetic seed data for local development.
 * Run:  node utils/seed.js
 *
 * Creates:
 *  - 1 Admin
 *  - 4 Devices
 *  - 4 Consent records
 *  - 40 Messages (10 per device)
 */

import dns from "dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);

import "dotenv/config";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Admin from "../models/Admin.js";
import Device from "../models/Device.js";
import Consent from "../models/Consent.js";
import Message from "../models/Message.js";

// ── Helpers ──────────────────────────────────────────────────────────────────
const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
const hoursAgo = (n) => new Date(Date.now() - n * 60 * 60 * 1000);

// ── Seed data definitions ─────────────────────────────────────────────────────
const adminData = {
  name: "Ravya Admin",
  email: "admin@ravya.local",
  status: "ACTIVE",
};

const devicesData = [
  {
    deviceId: "DEV-001-SAMSUNG-A54",
    deviceName: "Samsung Galaxy A54",
    manufacturer: "Samsung",
    model: "SM-A546B",
    androidVersion: "14",
    appVersion: "1.0.0",
    status: "ACTIVE",
    syncStatus: "ENABLED",
    consentStatus: "GRANTED",
    lastSeenAt: hoursAgo(1),
    lastSyncAt: hoursAgo(2),
  },
  {
    deviceId: "DEV-002-PIXEL-7A",
    deviceName: "Google Pixel 7a",
    manufacturer: "Google",
    model: "Pixel 7a",
    androidVersion: "14",
    appVersion: "1.0.0",
    status: "ACTIVE",
    syncStatus: "ENABLED",
    consentStatus: "GRANTED",
    lastSeenAt: hoursAgo(3),
    lastSyncAt: hoursAgo(4),
  },
  {
    deviceId: "DEV-003-ONEPLUS-11",
    deviceName: "OnePlus 11",
    manufacturer: "OnePlus",
    model: "CPH2449",
    androidVersion: "13",
    appVersion: "1.0.0",
    status: "INACTIVE",
    syncStatus: "PAUSED",
    consentStatus: "GRANTED",
    lastSeenAt: daysAgo(3),
    lastSyncAt: daysAgo(3),
  },
  {
    deviceId: "DEV-004-XIAOMI-13",
    deviceName: "Xiaomi 13 Pro",
    manufacturer: "Xiaomi",
    model: "2210132C",
    androidVersion: "13",
    appVersion: "0.9.5",
    status: "ACTIVE",
    syncStatus: "ENABLED",
    consentStatus: "GRANTED",
    lastSeenAt: hoursAgo(6),
    lastSyncAt: hoursAgo(7),
  },
];

const categories = ["delivery", "bank", "promo", "general", "otp-free"];

const messageSenders = [
  "DHL-Express",
  "FedEx",
  "Amazon",
  "HDFC-Bank",
  "Flipkart",
  "Zomato",
  "Uber",
  "Swiggy",
  "Myntra",
  "BigBasket",
];

const messageBodies = [
  "Your order #ORD-{n} has been shipped and will arrive by tomorrow.",
  "Package #PKG-{n} is out for delivery. Expected by 5 PM today.",
  "Your account balance is Rs. 1{n},000. Transaction on {date}.",
  "50% off on your next order! Use code SAVE{n} before midnight.",
  "Your delivery slot for order #{n} is confirmed for 10 AM - 12 PM.",
  "Your Zomato order #{n} has been picked up by the delivery partner.",
  "Ride completed. Trip amount Rs. {n}0. Thank you for choosing Uber.",
  "Your Swiggy order is on the way! Track here: swgy.in/t/{n}",
  "Order #{n} has been successfully placed on Myntra.",
  "Your BigBasket order #{n} will be delivered between 7-9 AM.",
];

const generateMessages = (deviceObjectId, ownerObjectId, deviceIndex) => {
  const messages = [];
  for (let i = 0; i < 10; i++) {
    const msgIndex = deviceIndex * 10 + i + 1;
    const body = messageBodies[i % messageBodies.length]
      .replace("{n}", msgIndex)
      .replace("{date}", new Date().toLocaleDateString());

    messages.push({
      ownerId: ownerObjectId,
      deviceId: deviceObjectId,
      messageId: `MSG-${String(msgIndex).padStart(4, "0")}`,
      sender: messageSenders[i % messageSenders.length],
      messageBody: body,
      messageDate: daysAgo(Math.floor(i / 2)),
      category: categories[i % categories.length],
      sharedAt: daysAgo(Math.floor(i / 2)),
    });
  }
  return messages;
};

// ── Main seed function ────────────────────────────────────────────────────────
const seed = async () => {
  await connectDB();

  console.log("🗑  Clearing existing data...");
  await Promise.all([
    Admin.deleteMany({}),
    Device.deleteMany({}),
    Consent.deleteMany({}),
    Message.deleteMany({}),
  ]);

  console.log("👤 Creating admin...");
  const admin = await Admin.create(adminData);

  console.log("📱 Creating devices...");
  const devices = await Device.insertMany(
    devicesData.map((d) => ({ ...d, ownerId: admin._id }))
  );

  console.log("✅ Creating consent records...");
  await Consent.insertMany(
    devices.map((device) => ({
      ownerId: admin._id,
      deviceId: device._id,
      authorizedCategories: ["delivery", "bank", "promo", "general", "otp-free"],
      status: device.consentStatus === "GRANTED" ? "GRANTED" : "PENDING",
      grantedAt: device.consentStatus === "GRANTED" ? daysAgo(10) : null,
    }))
  );

  console.log("💬 Creating messages...");
  const allMessages = devices.flatMap((device, idx) =>
    generateMessages(device._id, admin._id, idx)
  );
  await Message.insertMany(allMessages);

  console.log("\n✔  Seed complete!");
  console.log(`   Admin ID  : ${admin._id}`);
  console.log(`   Devices   : ${devices.length}`);
  console.log(`   Messages  : ${allMessages.length}`);
  console.log("\n   Copy this Admin ID into your requests or .env if needed.");

  await mongoose.connection.close();
  process.exit(0);
};

seed().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
