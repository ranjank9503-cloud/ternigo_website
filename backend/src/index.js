import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();
const port = Number(process.env.PORT) || 4000;
const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:3000";

app.use(cors({ origin: corsOrigin }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "terningo-api" });
});

app.get("/api", (_req, res) => {
  res.json({ name: "Terningo API", version: "0.1.0" });
});

app.listen(port, () => {
  console.log(`Terningo API listening on http://localhost:${port}`);
});
