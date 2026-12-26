import { Router } from "express";
import Hospital from "../models/Hospital.js";
import Bed from "../models/Bed.js";
import Department from "../models/Department.js";

import { trafficMinutes } from "../travel.js";
import { compareRankedHospitals, rankHospital } from "../searchRanking.js";

const router = Router();
const SPEED_KMH = 25;   // rough city speed until live traffic is added
const STALE_MIN = 60;

router.get("/", async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const treatment = String(req.query.treatment || "").toLowerCase().trim();
  const bedType = String(req.query.bed || "general");
  if (!req.query.lat || !req.query.lng || !Number.isFinite(lat) || !Number.isFinite(lng) || !treatment) {
    return res.status(400).json({ message: "lat, lng and treatment are required" });
  }

  const nearby = await Hospital.aggregate([
    { $geoNear: {
        near: { type: "Point", coordinates: [lng, lat] },
        distanceField: "meters", maxDistance: 30000,
        query: { verified: true }, spherical: true
    } }
  ]);
  const ids = nearby.map((h) => h._id);
  const [departments, beds] = await Promise.all([
    Department.find({ hospital: { $in: ids }, $or: [{ name: treatment }, { treatments: treatment }] }),
    Bed.find({ hospital: { $in: ids }, type: bedType })
  ]);

  const results = [];
  for (const h of nearby) {
    const depts = departments.filter((d) => d.hospital.equals(h._id) && d.doctorOnDuty);
    const bed = beds.find((b) => b.hospital.equals(h._id));
    if (!depts.length || !bed) continue;
    // No free bed and no estimate means we cannot rank this hospital
    if (bed.available === 0 && !bed.nextFreeInMin) continue;

    const age = Math.round((Date.now() - bed.updatedAt) / 60000);
    const bedWait = bed.available > 0 ? 0 : Math.max(bed.nextFreeInMin - age, 0);
    const doctorWait = Math.min(...depts.map((d) => d.avgWaitMin));
    const travelMin = Math.round((h.meters / 1000 / SPEED_KMH) * 60);

    results.push({
      id: h._id, name: h.name, address: h.address, phone: h.phone,
      source: h.source?.provider === "openstreetmap" ? {
        provider: h.source.provider,
        osmType: h.source.osmType,
        osmId: h.source.osmId
      } : null,
      km: +(h.meters / 1000).toFixed(1),
      travelMin,
      liveTraffic: false,
      lat: h.location.coordinates[1],
      lng: h.location.coordinates[0],
      waitMin: Math.max(bedWait, doctorWait),
      bedWaitMin: bedWait,
      doctorWaitMin: doctorWait,
      bedsAvailable: bed.available,
      bedsTotal: bed.total,
      bedType: bed.type,
      departmentName: depts[0].name,
      timeToCare: Math.max(travelMin, bedWait, doctorWait),
      updatedMinAgo: age,
      stale: age > STALE_MIN
    });
  }

  // Live traffic for the 10 nearest only, 4 at a time, to respect free limits
  const top = results.slice(0, 10);
  for (let i = 0; i < top.length; i += 4) {
    await Promise.all(top.slice(i, i + 4).map(async (r) => {
      const min = await trafficMinutes({ lat, lng }, r);
      if (min === null) return;
      r.travelMin = min;
      r.liveTraffic = true;
      r.timeToCare = Math.max(min, r.waitMin);
    }));
  }

  for (const result of results) {
    Object.assign(result, rankHospital(result));
  }
  results.sort(compareRankedHospitals);
  res.json(results.slice(0, 10));
});

export default router;
