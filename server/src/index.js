import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";
import { createServer } from "node:http";
import { Server } from "socket.io";
import auth from "./routes/auth.js";
import hospitals from "./routes/hospitals.js";
import status from "./routes/status.js";
import search from "./routes/search.js";
import requests from "./routes/requests.js";
import care from "./routes/care.js";
import medications from "./routes/medications.js";
import { videoSignalling } from "./video.js";

const app = express();
const origin = process.env.CLIENT_URL || "http://localhost:5173";
const limit = (max, minutes) => rateLimit({
  windowMs: minutes * 60 * 1000, limit: max, standardHeaders: true, legacyHeaders: false,
  message: { message: "Too many requests, try again later" }
});
app.set("trust proxy", 1);   // needed behind a host's proxy, such as Render
app.use(cors({ origin }));
app.use(express.json());
const server = createServer(app);
const io = new Server(server, { cors: { origin } });

videoSignalling(io);

// Tell open pages to refresh after any successful hospital change
app.use("/api/hospitals", (req, res, next) => {
  res.on("finish", () => {
    if (req.method !== "GET" && res.statusCode < 300) io.emit("updated");
  });
  next();
});

// Express 4 does not catch async errors, so wrap every route handler
for (const router of [auth, hospitals, status, search, requests, care, medications]) {
  for (const layer of router.stack) {
    for (const item of layer.route.stack) {
      const handler = item.handle;
      item.handle = (req, res, next) =>
        Promise.resolve(handler(req, res, next)).catch(next);
    }
  }
}

app.use("/api/auth", limit(20, 15), auth);
app.use("/api/hospitals", hospitals);
app.use("/api/hospitals", status);
const createLimit = limit(5, 15);
app.use("/api/requests", (req, res, next) =>
  req.method === "POST" ? createLimit(req, res, next) : next());
// Staff and patients both poll this route, so the limit is generous
app.use("/api/requests", limit(120, 1), requests);
app.use("/api/care", limit(120, 1), care);
app.use("/api/medications", limit(120, 1), medications);
app.use("/api/search", limit(30, 1), search);

app.use((err, req, res, next) => {
  console.error(err);
  const bad = ["ValidationError", "CastError"].includes(err.name);
  res.status(bad ? 400 : 500).json({ message: bad ? err.message : "Server error" });
});

await mongoose.connect(process.env.MONGO_URI);
const port = process.env.PORT || 5000;
server.listen(port, () => console.log(`API running on http://localhost:${port}`));
