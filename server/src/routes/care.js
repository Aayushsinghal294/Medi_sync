import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import User from "../models/User.js";
import Hospital from "../models/Hospital.js";
import Appointment from "../models/Appointment.js";
import { requireRole } from "../middleware/auth.js";
import { validate, schemas } from "../validate.js";

const router = Router();
const id = z.string().regex(/^[a-f0-9]{24}$/);
const doctor = schemas.account.extend({ hospital: id, department: z.string().trim().min(1).max(100) });
const booking = z.object({
  doctor: id,
  when: z.coerce.date().refine((d) => d > new Date(), "must be in the future"),
  reason: z.string().trim().min(1).max(500)
});
const change = z.object({
  status: z.enum(["accepted", "declined", "completed"]),
  notes: z.string().trim().min(1).max(2000).optional()
}).refine((value) => value.status !== "completed" || Boolean(value.notes), {
  path: ["notes"],
  message: "Consultation notes are required to complete an appointment"
});
// Which status a doctor may move from, for each new status
const from = { accepted: "pending", declined: "pending", completed: "accepted" };

router.post("/doctors", requireRole("admin"), validate(doctor), async (req, res) => {
  const { password, ...data } = req.body;
  if (!(await Hospital.exists({ _id: data.hospital }))) return res.status(404).json({ message: "Hospital not found" });
  if (await User.exists({ email: data.email })) return res.status(409).json({ message: "Email already registered" });
  await User.create({ ...data, role: "doctor", passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ message: "Doctor created" });
});

router.get("/doctors", requireRole("patient"), async (req, res) => {
  const list = await User.find({ role: "doctor" }, "name department hospital").populate("hospital", "name verified");
  res.json(list.filter((d) => d.hospital?.verified));
});

router.post("/appointments", requireRole("patient"), validate(booking), async (req, res) => {
  const found = await User.findOne({ _id: req.body.doctor, role: "doctor" });
  if (!found || !(await Hospital.exists({ _id: found.hospital, verified: true }))) {
    return res.status(404).json({ message: "Doctor not found" });
  }
  await Appointment.create({ ...req.body, patient: req.user.id, hospital: found.hospital });
  res.status(201).json({ message: "Appointment requested" });
});

router.get("/appointments", requireRole("patient", "doctor"), async (req, res) => {
  res.json(await Appointment.find({ [req.user.role]: req.user.id }).sort("-when")
    .populate("patient doctor", "name").populate("hospital", "name"));
});

router.put("/appointments/:id/cancel", requireRole("patient"), async (req, res) => {
  const updated = await Appointment.findOneAndUpdate(
    { _id: req.params.id, patient: req.user.id, status: "pending" },
    { status: "cancelled" },
    { new: true, runValidators: true }
  );
  if (!updated) {
    const owned = await Appointment.exists({ _id: req.params.id, patient: req.user.id });
    if (!owned) return res.status(404).json({ message: "Appointment not found" });
    return res.status(409).json({ message: "Only pending appointments can be cancelled" });
  }
  res.json({ status: updated.status });
});

router.put("/appointments/:id", requireRole("doctor"), validate(change), async (req, res) => {
  const updated = await Appointment.findOneAndUpdate(
    { _id: req.params.id, doctor: req.user.id, status: from[req.body.status] },
    req.body, { new: true });
  if (!updated) return res.status(409).json({ message: "Cannot change this appointment" });
  res.json({ status: updated.status });
});

export default router;
