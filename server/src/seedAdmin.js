import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "./models/User.js";

const { MONGO_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
await mongoose.connect(MONGO_URI);
await User.findOneAndUpdate(
  { email: ADMIN_EMAIL.toLowerCase() },
  { name: "Admin", role: "admin", passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10) },
  { upsert: true }
);
console.log("Admin ready:", ADMIN_EMAIL);
await mongoose.disconnect();
