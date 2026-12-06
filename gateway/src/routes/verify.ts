import { Router } from "express";
import type { AuditEntry } from "@zekari/shared";
import { GENESIS, hashOf, list } from "../audit.js";
import { vault } from "../chain/index.js";

export const verifyRoutes = Router();

type Row = AuditEntry & { anchored_seq?: number | null };

// W2: recompute the hash chain, then check every on-chain Memo of this order's rows
verifyRoutes.get("/verify/:order_id", async (req, res) => {
  const all = list();
  if (!all.some((r) => r.order_id === req.params.order_id)) {
    res.status(404).json({ error: `no audit rows for order ${req.params.order_id}` });
    return;
  }

  // every hash the chain had before a row, so a Memo can point at any earlier head
  const seenAt = new Map<string, number>([[GENESIS, 0]]);
  let prev = GENESIS;
  let broken_at: number | undefined;
  const rows: Row[] = [];

  for (const row of all) {
    const { hash, ...body } = row;
    if (broken_at === undefined && (body.prev_hash !== prev || hashOf(body) !== hash)) broken_at = row.seq;

    if (row.order_id === req.params.order_id) {
      const out: Row = { ...row };
      if (row.anchor_tx) {
        // the Memo was written while this row was being made, so it holds some earlier head, usually prev_hash
        let memo: string | null;
        try {
          memo = await vault.memoOf(row.anchor_tx);
        } catch (err) {
          res.status(503).json({ error: `chain not answering: ${(err as Error).message}` });
          return;
        }
        out.anchored_seq = memo !== null ? (seenAt.get(memo) ?? null) : null;
        if (out.anchored_seq === null && broken_at === undefined) broken_at = row.seq;
      }
      rows.push(out);
    }
    seenAt.set(hash, row.seq);
    prev = hash;
  }

  res.json({ ok: broken_at === undefined, rows, ...(broken_at !== undefined && { broken_at }) });
});
