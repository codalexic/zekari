import express from "express";
import { ZodError } from "zod";
import { PORTS } from "@probo/shared";
import { auditRoutes } from "./routes/audit.js";

const app = express();
app.use(express.json());
app.use((_req, res, next) => {
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type");
  next();
});

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});
app.use(auditRoutes);

app.use((err: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(err instanceof ZodError ? 400 : err.status ?? 500).json({ error: err.message });
});

const port = Number(process.env.PORT ?? PORTS.gateway);
app.listen(port, () => console.log(`gateway on :${port}`));
