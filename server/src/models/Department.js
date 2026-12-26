import mongoose from "mongoose";

const departmentSchema = new mongoose.Schema({
  hospital: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", required: true },
  name: { type: String, required: true, lowercase: true, trim: true },
  treatments: [{ type: String, lowercase: true, trim: true }],
  doctorOnDuty: { type: Boolean, default: false },
  avgWaitMin: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

departmentSchema.index({ hospital: 1, name: 1 }, { unique: true });

export default mongoose.model("Department", departmentSchema);
