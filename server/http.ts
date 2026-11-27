import express from "express";
import { clearHistory } from "../harness/bus";

export function createHttpApp() {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });

  app.get("/health", (_req, res) => res.json({ ok: true }));

  app.post("/api/clear", (_req, res) => {
    clearHistory();
    res.json({ ok: true });
  });

  return app;
}