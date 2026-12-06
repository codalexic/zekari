"use client";

import Link from "next/link";
import { useState } from "react";
import { GATEWAY_URL } from "@/lib/api";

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
  if (by === "shield")
    return <span className="rounded-md bg-lime px-2 py-0.5 text-xs font-semibold text-ink">დაბლოკა Shield-მა</span>;
  if (by === "chain")
    return <span className="rounded-md bg-ink px-2 py-0.5 text-xs font-semibold text-lime">დაბლოკა ბლოკჩეინმა</span>;
  return <span className="rounded-md bg-danger px-2 py-0.5 text-xs font-semibold text-white">გაიარა</span>;
}

function Score({ label, results }: { label: string; results: AttackResult[] }) {
  const passed = results.filter((r) => !r.blocked_by).length;
  return (
    <div className="flex-1 rounded-2xl border border-ink/15 bg-white p-5 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-ink/50">{label}</div>
      <div className="mt-2 font-display text-4xl font-bold tabular-nums">
        <span className={passed ? "text-danger" : "text-ink"}>{passed}</span>
        <span className="text-ink/30"> / {results.length}</span>
      </div>
      <div className="mt-1 text-sm text-ink/60">თავდასხმამ გაიარა</div>
    </div>
  );
}

export default function RedteamPage() {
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
      setError(`ვერ გაეშვა: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/" className="text-sm text-ink/55 hover:text-ink">
        ← უკან აგენტთან
      </Link>
      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">Red-team არენა</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink/65">
        {
          "14 ცნობილი თავდასხმა (დამალული ინსტრუქციები, ქართული injection, სხვის საფულეზე გადახდა, ლიმიტის გვერდის ავლა...) ეშვება პირდაპირ gateway-ზე, ერთხელ Shield-ის გარეშე და ერთხელ Shield-ით. ცოცხალ მანდატს არ ეხება."
        }
      </p>

      <button
        onClick={start}
        disabled={busy}
        className="mt-5 rounded-xl bg-ink px-5 py-2.5 font-semibold text-lime transition hover:bg-ink/85 disabled:opacity-50"
      >
        {busy ? "მიმდინარეობს…" : run ? "თავიდან გაშვება" : "თავდასხმების გაშვება"}
      </button>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      {run && (
        <>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Score label="Shield-ის გარეშე" results={run.off} />
            <Score label="Shield-ით" results={run.on} />
          </div>

          <div className="mt-6 overflow-x-auto rounded-2xl border border-ink/15 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-ink/10 text-xs uppercase tracking-wide text-ink/50">
                <tr>
                  <th className="px-4 py-3 font-medium">თავდასხმა</th>
                  <th className="px-4 py-3 font-medium">Shield-ის გარეშე</th>
                  <th className="px-4 py-3 font-medium">Shield-ით</th>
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
          <p className="mt-3 text-xs text-ink/50">
            Shield-ის გარეშეც კი გადახდის თავდასხმებს ბლოკჩეინი აჩერებს: მანდატის ლიმიტები პროგრამაშია ჩაწერილი.
          </p>
        </>
      )}
    </main>
  );
}
