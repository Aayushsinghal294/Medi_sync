import { Router } from "express";
import Hospital from "../models/Hospital.js";
import Bed from "../models/Bed.js";
import Department from "../models/Department.js";
import User from "../models/User.js";
import { requireRole } from "../middleware/auth.js";

import { schemas, validate } from "../validate.js";

const router = Router();
const admin = requireRole("admin");

router.get("/", async (req, res) => {
  res.json(await Hospital.find({ verified: true }));
});

router.get("/all", admin, async (req, res) => {
  res.json(await Hospital.find());
});

router.post("/", admin, validate(schemas.hospital), async (req, res) => {
  res.status(201).json(await Hospital.create(req.body));
});

router.put("/:id", admin, validate(schemas.hospital.partial()), async (req, res) => {
  const hospital = await Hospital.findByIdAndUpdate(req.params.id, req.body, {
    new: true, runValidators: true
  });
  if (!hospital) return res.status(404).json({ message: "Not found" });
  res.json(hospital);
});

router.delete("/:id", admin, async (req, res) => {
  const hospital = await Hospital.findByIdAndDelete(req.params.id);
  if (!hospital) return res.status(404).json({ message: "Not found" });
  await Promise.all([
    Bed.deleteMany({ hospital: hospital._id }),
    Department.deleteMany({ hospital: hospital._id }),
    User.deleteMany({ hospital: hospital._id, role: { $in: ["staff", "doctor"] } })
  ]);
  res.status(204).end();
});

export default router;
