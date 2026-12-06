import "./env.js";
import express from "express";
import { ZodError } from "zod";
import { PORTS } from "@zekari/shared";
import { catalogRoutes } from "./routes/catalog.js";
import { checkoutRoutes } from "./routes/checkout.js";
import { mcpRoutes } from "./routes/mcp.js";
import { orderRoutes } from "./routes/orders.js";
import { demoRoutes } from "./routes/demo.js";
import { merchantRoutes } from "./routes/merchant.js";

const app = express();
app.use(express.json());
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
app.use("/ucp", catalogRoutes);
app.use("/ucp", checkoutRoutes);
app.use("/ucp", orderRoutes);
app.use(demoRoutes);
app.use(merchantRoutes);
app.use(mcpRoutes);

app.use((err: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(err instanceof ZodError ? 400 : err.status ?? 500).json({ error: err.message });
});

const port = Number(process.env.PORT || PORTS.merchants);
app.listen(port, () => console.log(`merchants on :${port}`));
