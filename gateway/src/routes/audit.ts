import { Router } from "express";
import { list, onAudit, verify } from "../audit.js";

export const auditRoutes = Router();

auditRoutes.get("/audit", (req, res) => {
  res.json(list(Number(req.query.since ?? 0)));
});

auditRoutes.get("/audit/verify", (_req, res) => {
  const broken = verify();
  res.json({ ok: !broken, broken });
});

auditRoutes.get("/audit/stream", (req, res) => {
  res.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache",
  });
  const send = (e: unknown) => res.write(`data: ${JSON.stringify(e)}\n\n`);
  list(Number(req.query.since ?? 0)).forEach(send);
  const off = onAudit(send);
  // hosting proxies drop idle connections, so ping every 15s
  const ping = setInterval(() => res.write(": ping\n\n"), 15_000);
  req.on("close", () => {
    off();
    clearInterval(ping);
  });
});
