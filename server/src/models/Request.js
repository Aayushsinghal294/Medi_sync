import mongoose from "mongoose";

const requestSchema = new mongoose.Schema({
  hospital: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true, index: true },
  name: String,
  phone: String,
  bedType: String,
  etaMin: Number,
  status: { type: String, enum: ["pending", "accepted", "declined"], default: "pending" },
  // MongoDB deletes each request about 6 hours after creation
  createdAt: { type: Date, default: Date.now, expires: 6 * 60 * 60 }
});

export default mongoose.model("Request", requestSchema);
