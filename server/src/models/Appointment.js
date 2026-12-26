import mongoose from "mongoose";
const ref = (model) => ({ type: mongoose.Schema.Types.ObjectId, ref: model, required: true });

export default mongoose.model("Appointment", new mongoose.Schema({
  patient: ref("User"), doctor: ref("User"), hospital: ref("Hospital"),
  when: { type: Date, required: true },
  reason: String,
  status: { type: String, enum: ["pending", "accepted", "declined", "completed", "cancelled"], default: "pending" },
  notes: { type: String, default: "" }   // the completed notes form the medical history
}, { timestamps: true }));
