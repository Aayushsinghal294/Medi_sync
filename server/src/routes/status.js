import { Router } from "express";
import bcrypt from "bcryptjs";
import Hospital from "../models/Hospital.js";
import Bed from "../models/Bed.js";
import Department from "../models/Department.js";
import User from "../models/User.js";
import { requireRole } from "../middleware/auth.js";

import { schemas, validate } from "../validate.js";

const router = Router();
const editor = requireRole("admin", "staff");
const options = { new: true, upsert: true, runValidators: true };

// Staff may only change their own hospital
async function ownHospital(req, res, next) {
  if (req.user.role === "staff" && req.user.hospital !== req.params.id) {
    return res.status(403).json({ message: "Not your hospital" });
  }
  if (!(await Hospital.exists({ _id: req.params.id }))) {
    return res.status(404).json({ message: "Hospital not found" });
  }
  next();
}

router.post("/:id/staff", requireRole("admin"), ownHospital, validate(schemas.account), async (req, res) => {
  const { name, email, password } = req.body;
  if (typeof email !== "string" || typeof password !== "string" || password.length < 8) {
    return res.status(400).json({ message: "Email and a password of 8+ characters are required" });
  }
  if (await User.exists({ email: email.toLowerCase().trim() })) {
    return res.status(409).json({ message: "Email already registered" });
  }
  await User.create({
    name, email, role: "staff", hospital: req.params.id,
    passwordHash: await bcrypt.hash(password, 10)
  });
  res.status(201).json({ message: "Staff account created" });
});

router.put("/:id/beds/:type", editor, ownHospital, validate(schemas.bed), async (req, res) => {
  const { total, available, nextFreeInMin } = req.body;
  if (!["general", "icu", "ventilator"].includes(req.params.type)) {
    return res.status(400).json({ message: "Unknown bed type" });
  }
  if (!Number.isInteger(total) || !Number.isInteger(available) || available > total) {
    return res.status(400).json({ message: "Send whole numbers, with available not above total" });
  }
  res.json(await Bed.findOneAndUpdate(
    { hospital: req.params.id, type: req.params.type },
    { total, available, nextFreeInMin },
    options
  ));
});

router.put("/:id/departments/:name", editor, ownHospital, validate(schemas.department), async (req, res) => {
  const { treatments, doctorOnDuty, avgWaitMin } = req.body;
  res.json(await Department.findOneAndUpdate(
    { hospital: req.params.id, name: req.params.name.toLowerCase() },
    { treatments, doctorOnDuty, avgWaitMin },
    options
  ));
});

// Current values for the dashboard, including unverified hospitals
router.get("/:id/manage", editor, ownHospital, async (req, res) => {
  const [beds, departments] = await Promise.all([
    Bed.find({ hospital: req.params.id }),
    Department.find({ hospital: req.params.id })
  ]);
  res.json({ beds, departments });
});

router.get("/:id/status", async (req, res) => {
  const hospital = await Hospital.findOne({ _id: req.params.id, verified: true });
  if (!hospital) return res.status(404).json({ message: "Hospital not found" });
  const [beds, departments] = await Promise.all([
    Bed.find({ hospital: hospital._id }),
    Department.find({ hospital: hospital._id })
  ]);
  res.json({ hospital, beds, departments });
});

export default router;
