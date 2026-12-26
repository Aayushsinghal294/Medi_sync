import { Router } from "express";
import { z } from "zod";
import Medication from "../models/Medication.js";
import MedicationDose from "../models/MedicationDose.js";
import { requireRole } from "../middleware/auth.js";
import { validate } from "../validate.js";

const router = Router();
const patientOnly = requireRole("patient");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "must be a valid 24-hour time");
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "must be a valid calendar date");
const medicationInput = z.object({
  name: z.string().trim().min(1).max(120),
  dosage: z.string().trim().min(1).max(100),
  times: z.array(time).min(1).max(6).refine((values) => new Set(values).size === values.length, "must not contain duplicate times"),
  instructions: z.string().trim().max(500).optional().default(""),
  startDate: dateKey,
  endDate: dateKey.optional()
}).refine((value) => !value.endDate || value.endDate >= value.startDate, {
  path: ["endDate"],
  message: "must be on or after the start date"
});
const doseInput = z.object({
  dateKey,
  scheduledTime: time
});

function utcDateKey() {
  return new Date().toISOString().slice(0, 10);
}

function isCurrentDateKey(value) {
  if (!dateKey.safeParse(value).success) return false;
  const requestedDay = new Date(`${value}T00:00:00.000Z`).getTime();
  const currentDay = new Date(`${utcDateKey()}T00:00:00.000Z`).getTime();
  return Math.abs(requestedDay - currentDay) <= 24 * 60 * 60 * 1000;
}

router.get("/", patientOnly, async (req, res) => {
  const today = typeof req.query.dateKey === "string" ? req.query.dateKey : utcDateKey();
  if (!isCurrentDateKey(today)) {
    return res.status(400).json({ message: "dateKey must be today in your local time zone" });
  }
  const [medications, doses] = await Promise.all([
    Medication.find({ patient: req.user.id }).sort({ status: 1, name: 1 }),
    MedicationDose.find({ patient: req.user.id, dateKey: today }).select("medication scheduledTime takenAt")
  ]);
  res.json({ today, medications, doses });
});

router.post("/", patientOnly, validate(medicationInput), async (req, res) => {
  const medication = await Medication.create({ ...req.body, patient: req.user.id });
  res.status(201).json(medication);
});

router.put("/:id", patientOnly, validate(medicationInput), async (req, res) => {
  const medication = await Medication.findOneAndUpdate(
    { _id: req.params.id, patient: req.user.id, status: { $ne: "completed" } },
    req.body,
    { new: true, runValidators: true }
  );
  if (!medication) return res.status(404).json({ message: "Active medication not found" });
  res.json(medication);
});

router.put("/:id/status", patientOnly, async (req, res) => {
  const parsed = z.object({ status: z.enum(["active", "paused", "completed"]) }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "status must be active, paused, or completed" });
  }

  const allowedFrom = parsed.data.status === "active"
    ? ["paused"]
    : ["active", "paused"];
  const medication = await Medication.findOneAndUpdate(
    { _id: req.params.id, patient: req.user.id, status: { $in: allowedFrom } },
    { status: parsed.data.status },
    { new: true, runValidators: true }
  );
  if (!medication) return res.status(409).json({ message: "Medication cannot be changed to that status" });
  res.json(medication);
});

router.post("/:id/doses", patientOnly, validate(doseInput), async (req, res) => {
  const { dateKey: day, scheduledTime } = req.body;
  if (!isCurrentDateKey(day)) {
    return res.status(400).json({ message: "Dose logs can only be recorded for today" });
  }

  const medication = await Medication.findOne({
    _id: req.params.id,
    patient: req.user.id,
    status: "active",
    times: scheduledTime,
    startDate: { $lte: day },
    $or: [{ endDate: { $exists: false } }, { endDate: { $gte: day } }]
  });
  if (!medication) {
    return res.status(404).json({ message: "Active medication or scheduled dose not found" });
  }

  try {
    const dose = await MedicationDose.create({
      patient: req.user.id,
      medication: medication._id,
      dateKey: day,
      scheduledTime
    });
    res.status(201).json(dose);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "This scheduled dose is already marked as taken" });
    }
    throw error;
  }
});

export default router;
