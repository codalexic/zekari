import "./env.js";
import express from "express";
import { ZodError } from "zod";
import { PORTS } from "@zekari/shared";
import { auditRoutes } from "./routes/audit.js";
import { mcpRoutes } from "./routes/mcp.js";
import { redteamRoutes } from "./routes/redteam.js";
import { tbcBankRoutes } from "./rails/tbc-bank.js";
import { mandateRoutes } from "./routes/mandates.js";
import { webhookRoutes } from "./routes/webhooks.js";
import { demoRoutes } from "./routes/demo.js";
import { refundRoutes } from "./routes/refunds.js";
import { approvalRoutes } from "./routes/approvals.js";
import { verifyRoutes } from "./routes/verify.js";
import { disputeRoutes } from "./routes/disputes.js";
import "./noship.js"; // refunds orders that never ship

const app = express();
app.use(express.json({ limit: "10mb" })); // refund photos come in as base64
app.use((req, res, next) => {
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type");
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});
app.use(auditRoutes);
app.use(mcpRoutes);
app.use(mandateRoutes);
app.use(webhookRoutes);
app.use(demoRoutes);
app.use(refundRoutes);
app.use(approvalRoutes);
app.use(redteamRoutes);
app.use(tbcBankRoutes);
app.use(verifyRoutes);
app.use(disputeRoutes);

app.use((err: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(err instanceof ZodError ? 400 : err.status ?? 500).json({ error: err.message });
});

const port = Number(process.env.PORT || PORTS.gateway);
app.listen(port, () => console.log(`gateway on :${port}`));
