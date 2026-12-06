import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { canonicalJson, type AuditEntry } from "@zekari/shared";

const db = new DatabaseSync(process.env.AUDIT_DB || "audit.sqlite");
db.exec(`CREATE TABLE IF NOT EXISTS audit (seq INTEGER PRIMARY KEY, entry TEXT NOT NULL)`);

export const GENESIS = "0".repeat(64);
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

type NewEntry = Pick<AuditEntry, "actor" | "action" | "decision"> &
  Partial<Pick<AuditEntry, "order_id" | "reason" | "anchor_tx">> & { input?: unknown };

const listeners = new Set<(e: AuditEntry) => void>();
export const onAudit = (fn: (e: AuditEntry) => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function list(since = 0): AuditEntry[] {
  return db
    .prepare("SELECT entry FROM audit WHERE seq > ? ORDER BY seq")
    .all(since)
    .map((r) => JSON.parse(r.entry as string));
}

function head(): AuditEntry | undefined {
  const row = db.prepare("SELECT entry FROM audit ORDER BY seq DESC LIMIT 1").get();
  return row && JSON.parse(row.entry as string);
}

// last row's hash, or genesis; goes into the Memo on every pay and refund
export const auditHead = (): string => head()?.hash ?? GENESIS;

export function hashOf(e: Omit<AuditEntry, "hash">) {
  return sha256(e.prev_hash + canonicalJson(e));
}

export function audit({ input, order_id, reason, ...e }: NewEntry): AuditEntry {
  const last = head();
  const body = {
    seq: (last?.seq ?? 0) + 1,
    ts: new Date().toISOString(),
    ...e,
    order_id: order_id ?? null,
    reason: reason ?? null,
    input_hash: sha256(canonicalJson(input ?? null)),
    prev_hash: last?.hash ?? GENESIS,
  };
  const entry = { ...body, hash: hashOf(body) };
  db.prepare("INSERT INTO audit (seq, entry) VALUES (?, ?)").run(entry.seq, JSON.stringify(entry));
  listeners.forEach((fn) => fn(entry));
  return entry;
}

// first entry whose hash or link doesn't add up, or null if the chain is intact
export function verify(): AuditEntry | null {
  let prev = GENESIS;
  for (const { hash, ...body } of list()) {
    if (body.prev_hash !== prev || hashOf(body) !== hash) return { ...body, hash };
    prev = hash;
  }
  return null;
}
