import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import auth from "./routes/auth.js";
import hospitals from "./routes/hospitals.js";
import status from "./routes/status.js";
import search from "./routes/search.js";

const app = express();
app.use(cors({ origin: "http://localhost:5173" }));
app.use(express.json());

// Express 4 does not catch async errors, so wrap every route handler
for (const router of [auth, hospitals, status, search]) {
  for (const layer of router.stack) {
    for (const item of layer.route.stack) {
      const handler = item.handle;
      item.handle = (req, res, next) =>
        Promise.resolve(handler(req, res, next)).catch(next);
    }
  }
}

app.use("/api/auth", auth);
app.use("/api/hospitals", hospitals);
app.use("/api/hospitals", status);
app.use("/api/search", search);

app.use((err, req, res, next) => {
  console.error(err);
  const bad = ["ValidationError", "CastError"].includes(err.name);
  res.status(bad ? 400 : 500).json({ message: bad ? err.message : "Server error" });
});

await mongoose.connect(process.env.MONGO_URI);
const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
