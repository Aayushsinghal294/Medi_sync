import mongoose from "mongoose";

const hospitalSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  address: { type: String, required: true },
  phone: { type: String, default: "" },
  // GeoJSON order is [longitude, latitude]
  location: {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: { type: [Number], required: true }
  },
  verified: { type: Boolean, default: false },
  source: {
    provider: { type: String, enum: ["openstreetmap"] },
    osmType: { type: String, enum: ["node", "way", "relation"] },
    osmId: { type: String },
    lastImportedAt: { type: Date }
  }
}, { timestamps: true });

hospitalSchema.index({ location: "2dsphere" });
hospitalSchema.index(
  { "source.provider": 1, "source.osmType": 1, "source.osmId": 1 },
  { unique: true, partialFilterExpression: { "source.provider": "openstreetmap" } }
);

export default mongoose.model("Hospital", hospitalSchema);
