import { Router } from "express";
import { z } from "zod";
import Request from "../models/Request.js";
import Hospital from "../models/Hospital.js";
import { requireRole } from "../middleware/auth.js";
import { validate } from "../validate.js";

const router = Router();
const editor = requireRole("admin", "staff");
const ownOnly = (user, hospital) => user.role === "staff" && user.hospital !== String(hospital);

const newRequest = z.object({
  hospital: z.string().regex(/^[a-f0-9]{24}$/),
  name: z.string().trim().min(1).max(100),
  phone: z.string().trim().regex(/^\+?\d{10,15}$/, "must be 10 to 15 digits"),
  bedType: z.enum(["general", "icu", "ventilator"]),
  etaMin: z.number().int().min(0).max(1000)
});
const decision = z.object({ status: z.enum(["accepted", "declined"]) });

router.post("/", validate(newRequest), async (req, res) => {
  if (!(await Hospital.exists({ _id: req.body.hospital, verified: true }))) {
    return res.status(404).json({ message: "Hospital not found" });
  }
  const request = await Request.create(req.body);
  res.status(201).json({ id: request._id });
});

// Patient sees only the status, never anyone's details
router.get("/:id/status", async (req, res) => {
  const request = await Request.findById(req.params.id);
  if (!request) return res.status(404).json({ message: "Request expired" });
  res.json({ status: request.status });
});

router.get("/hospital/:id", editor, async (req, res) => {
  if (ownOnly(req.user, req.params.id)) return res.status(403).json({ message: "Not your hospital" });
  res.json(await Request.find({ hospital: req.params.id }).sort("-createdAt"));
});

router.put("/:id", editor, validate(decision), async (req, res) => {
  const request = await Request.findById(req.params.id);
  if (!request) return res.status(404).json({ message: "Request expired" });
  if (ownOnly(req.user, request.hospital)) return res.status(403).json({ message: "Not your hospital" });
  const updated = await Request.findOneAndUpdate(
    { _id: request._id, status: "pending" },
    { status: req.body.status },
    { new: true, runValidators: true }
  );
  if (!updated) return res.status(409).json({ message: "This request has already been decided" });
  res.json(updated);
});

export default router;
