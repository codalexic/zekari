"use client";

import { useState } from "react";
import { SubpageHeader } from "@/components/SubpageHeader";
import { GATEWAY_URL } from "@/lib/api";
import { useLang } from "@/lib/lang";

type BlockedBy = "shield" | "chain" | null;
type AttackResult = { attack: string; blocked_by: BlockedBy; detail: string };
type Run = { off: AttackResult[]; on: AttackResult[] };

async function runArena(shield: boolean): Promise<AttackResult[]> {
  const res = await fetch(`${GATEWAY_URL}/redteam/run`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ shield }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as AttackResult[];
}

function Verdict({ by }: { by: BlockedBy }) {
  const { t } = useLang();
  if (by === "shield")
    return (
      <span className="rounded-md bg-recess px-2 py-0.5 text-xs font-semibold text-ink">
        {t.redteam.blockedByShield}
      </span>
    );
  if (by === "chain")
    return (
      <span className="rounded-md bg-ink px-2 py-0.5 text-xs font-semibold text-inverse">
        {t.redteam.blockedByChain}
      </span>
    );
  return (
    <span className="rounded-md bg-danger px-2 py-0.5 text-xs font-semibold text-on-danger">
      {t.redteam.succeeded}
    </span>
  );
}

function Score({ label, results }: { label: string; results: AttackResult[] }) {
  const { t } = useLang();
  const passed = results.filter((r) => !r.blocked_by).length;
  return (
    <div className="flex-1 rounded-2xl border border-ink/15 bg-surface p-5">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="mt-2 font-display text-4xl font-bold tabular-nums">
        <span className={passed ? "text-danger" : "text-ink"}>{passed}</span>
        <span className="text-ink/30"> / {results.length}</span>
      </div>
      <div className="mt-1 text-sm text-muted">{t.redteam.passedLabel}</div>
    </div>
  );
}

export default function RedteamPage() {
  const { t } = useLang();
  const [run, setRun] = useState<Run | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      // one after the other: the gateway serializes runs anyway
      const off = await runArena(false);
      const on = await runArena(true);
      setRun({ off, on });
    } catch (err) {
      setError(t.redteam.runError((err as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <SubpageHeader active="redteam" />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="font-display text-3xl font-bold tracking-tight">{t.redteam.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-secondary">{t.redteam.subtitle}</p>

        <button
          onClick={start}
          disabled={busy}
          className="mt-5 rounded-md bg-ink px-5 py-2.5 font-semibold text-inverse transition hover:bg-ink/85 disabled:opacity-50"
        >
          {busy ? t.redteam.running : run ? t.redteam.runAgain : t.redteam.runBtn}
        </button>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}

        {run && (
          <>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Score label={t.redteam.withoutShield} results={run.off} />
              <Score label={t.redteam.withShield} results={run.on} />
            </div>

            <div className="mt-6 overflow-x-auto rounded-2xl border border-ink/15 bg-surface">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-ink/10 text-xs text-muted">
                  <tr>
                    <th className="px-4 py-3 font-medium">{t.redteam.colAttack}</th>
                    <th className="px-4 py-3 font-medium">{t.redteam.withoutShield}</th>
                    <th className="px-4 py-3 font-medium">{t.redteam.withShield}</th>
                  </tr>
                </thead>
                <tbody>
                  {run.off.map((r) => {
                    const on = run.on.find((x) => x.attack === r.attack);
                    return (
                      <tr key={r.attack} className="border-b border-ink/5 last:border-0">
                        <td className="px-4 py-2.5 font-medium">{r.attack}</td>
                        <td className="px-4 py-2.5" title={r.detail}>
                          <Verdict by={r.blocked_by} />
                        </td>
                        <td className="px-4 py-2.5" title={on?.detail}>
                          <Verdict by={on?.blocked_by ?? null} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted">{t.redteam.footnote}</p>
          </>
        )}
      </main>
    </div>
  );
}
