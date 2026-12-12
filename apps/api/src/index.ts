import express from "express";
import helmet from "helmet";
import cors from "cors";
import { config } from "./config.js";

/**
 * Point d'entrée de l'API centrale.
 * Phase 1 : squelette + /health. Les routes métier arrivent en Phase 2.
 */

const app = express();

app.use(helmet());
app.use(cors({ origin: config.corsOrigins, credentials: true }));
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "barpos-api", time: new Date().toISOString() });
});

app.use((_req, res) => {
  res.status(404).json({ error: "Route introuvable" });
});

app.listen(config.port, () => {
  console.log(`API bar-pos à l'écoute sur le port ${config.port}`);
});
