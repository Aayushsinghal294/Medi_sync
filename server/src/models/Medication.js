import mongoose from "mongoose";

const medicationSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  dosage: { type: String, required: true, trim: true, maxlength: 100 },
  times: [{ type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ }],
  instructions: { type: String, trim: true, maxlength: 500, default: "" },
  startDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  endDate: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
  status: { type: String, enum: ["active", "paused", "completed"], default: "active" }
}, { timestamps: true });

medicationSchema.index({ patient: 1, status: 1, startDate: 1 });

export default mongoose.model("Medication", medicationSchema);
