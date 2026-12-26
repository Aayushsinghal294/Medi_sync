import mongoose from "mongoose";

const bedSchema = new mongoose.Schema({
  hospital: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true },
  type: { type: String, enum: ["general", "icu", "ventilator"], required: true },
  total: { type: Number, required: true, min: 0 },
  available: { type: Number, required: true, min: 0 },
  nextFreeInMin: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

bedSchema.index({ hospital: 1, type: 1 }, { unique: true });

export default mongoose.model("Bed", bedSchema);
