import { Router } from "express";
import { z } from "zod";
import { runAttacks } from "../redteam.js";

export const redteamRoutes = Router();
redteamRoutes.post("/redteam/run", async (req, res) => {
  const parsed = z.object({ shield: z.boolean() }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.issues }); return; }
  res.json(await runAttacks(parsed.data.shield));
});
