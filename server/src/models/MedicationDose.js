import mongoose from "mongoose";

const medicationDoseSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  medication: { type: mongoose.Schema.Types.ObjectId, ref: "Medication", required: true },
  dateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  scheduledTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  takenAt: { type: Date, default: Date.now, required: true }
}, { timestamps: true });

medicationDoseSchema.index(
  { medication: 1, dateKey: 1, scheduledTime: 1 },
  { unique: true }
);

export default mongoose.model("MedicationDose", medicationDoseSchema);
