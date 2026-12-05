import express from "express";
import { ZodError } from "zod";
import { PORTS } from "@probo/shared";
import { catalogRoutes } from "./routes/catalog.js";

const app = express();
app.use((_req, res, next) => {
  res.setHeader("access-control-allow-origin", "*");
  next();
});

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});
app.use("/ucp", catalogRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(err instanceof ZodError ? 400 : 500).json({ error: err.message });
});

const port = Number(process.env.PORT ?? PORTS.merchants);
app.listen(port, () => console.log(`merchants on :${port}`));
