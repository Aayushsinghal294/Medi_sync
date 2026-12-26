import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

import { schemas, validate } from "../validate.js";

const router = Router();

// Public sign-up always creates a patient
router.post("/register", validate(schemas.account), async (req, res) => {
  const { name, email, password } = req.body;
  if (typeof email !== "string" || typeof password !== "string" || password.length < 8) {
    return res.status(400).json({ message: "Email and a password of 8+ characters are required" });
  }
  if (await User.exists({ email: email.toLowerCase().trim() })) {
    return res.status(409).json({ message: "Email already registered" });
  }
  await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ message: "Registered" });
});

router.post("/login", validate(schemas.login), async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ message: "Email and password are required" });
  }
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: "Wrong email or password" });
  }
  const token = jwt.sign(
    { id: user._id, role: user.role, hospital: user.hospital },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
  res.json({ token, role: user.role, name: user.name, hospital: user.hospital });
});

export default router;
