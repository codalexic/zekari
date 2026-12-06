"use client";

import type { AuditEntry } from "@zekari/shared";
import {
  BLOCK_EXPLANATIONS,
  explorerTxUrl,
  extractTxSig,
  findBlockCode,
  formatTime,
  isRealSolanaTx,
} from "@/lib/format";

const ACTOR_LABELS: Record<AuditEntry["actor"], string> = {
  agent: "აგენტი",
  gateway: "Shield",
  merchant: "მაღაზია",
  human: "მფლობელი",
  arbiter: "არბიტრი",
};

const DECISION_STYLE: Record<
  AuditEntry["decision"],
  { border: string; bg: string; badge: string; label: string }
> = {
  allow: {
    border: "border-l-lime-strong",
    bg: "bg-white",
    badge: "bg-lime text-ink",
    label: "დაშვებულია",
  },
  block: {
    border: "border-l-danger",
    bg: "bg-danger/[0.04]",
    badge: "bg-danger text-white",
    label: "დაბლოკილია",
  },
  approval: {
    border: "border-l-warning",
    bg: "bg-warning/[0.09]",
    badge: "bg-warning text-ink",
    label: "დადასტურება",
  },
  info: {
    border: "border-l-ink/35",
    bg: "bg-paper/60",
    badge: "bg-ink/10 text-ink/80",
    label: "ინფო",
  },
};

export function ShieldFeed({
  entries,
  connectionState,
  chainStatus,
  shieldOn,
  onReconnect,
  onVerify,
  onOpenOrder,
}: {
  entries: AuditEntry[];
  connectionState: "connecting" | "live" | "error";
  chainStatus: { loading: boolean; ok: boolean | null; broken: number | null; error?: string };
  shieldOn: boolean;
  onReconnect: () => void;
  onVerify: () => void;
  onOpenOrder: (orderId: string) => void;
}) {
  const ordered = [...entries].reverse();

  return (
    <section className="flex h-full min-h-[460px] flex-col rounded-2xl border border-ink/15 bg-white shadow-sm lg:min-h-0">
      <div className="border-b border-ink/10 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-sm font-bold tracking-tight text-ink">
              Zekari Shield
            </h2>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                shieldOn ? "bg-lime text-ink" : "bg-danger text-white"
              }`}
            >
              {shieldOn ? "ფარი ჩართულია" : "ფარი გამორთულია"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px]">
            <span
              className={`h-2 w-2 rounded-full ${
                connectionState === "live"
                  ? "bg-lime-strong"
                  : connectionState === "connecting"
                    ? "animate-pulse bg-warning"
                    : "bg-danger"
              }`}
            />
            <span className="font-medium text-ink/65">
              {connectionState === "live"
                ? "ცოცხალი"
                : connectionState === "connecting"
                  ? "კავშირი..."
                  : "გათიშულია"}
            </span>
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onVerify}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
              chainStatus.loading
                ? "border-ink/15 bg-paper text-ink/60"
                : chainStatus.ok === true
                  ? "border-ink/15 bg-lime/40 text-ink hover:bg-lime/60"
                  : chainStatus.ok === false
                    ? "border-danger bg-danger/10 text-danger"
                    : "border-ink/15 bg-paper text-ink/65"
            }`}
          >
            <span>
              {chainStatus.loading
                ? "ჯაჭვის შემოწმება..."
                : chainStatus.ok === true
                  ? "✓ ჰეშ-ჯაჭვი დაცულია"
                  : chainStatus.ok === false
                    ? `✕ ჯაჭვი დარღვეულია (#${chainStatus.broken})`
                    : "შემოწმება ვერ მოხერხდა"}
            </span>
          </button>

          <span className="font-mono text-[11px] text-ink/45">
            {entries.length} ჩანაწერი
          </span>
        </div>
      </div>

      {connectionState === "error" && (
        <div className="flex items-center justify-between gap-2 border-b border-danger/20 bg-danger/10 px-4 py-2 text-xs text-danger">
          <span>აუდიტის ნაკადთან კავშირი გაწყდა</span>
          <button
            type="button"
            onClick={onReconnect}
            className="rounded-md border border-danger/40 bg-white px-2 py-0.5 font-semibold text-danger hover:bg-danger hover:text-white"
          >
            თავიდან
          </button>
        </div>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {connectionState === "connecting" && ordered.length === 0 ? (
          <div className="space-y-2 py-2">
            {[0, 1, 2].map((n) => (
              <div
                key={n}
                className="h-16 animate-pulse rounded-xl border border-ink/10 bg-paper/70"
              />
            ))}
          </div>
        ) : ordered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-10 text-center">
            <p className="font-display text-sm font-semibold text-ink/75">
              აუდიტის ჩანაწერები ჯერ არ არის
            </p>
            <p className="mt-1 max-w-[230px] text-xs text-ink/50">
              მანდატის შექმნისა და აგენტის თითოეული ნაბიჯის ჰეშ-დაცული ჩანაწერი აქ გამოჩნდება.
            </p>
          </div>
        ) : (
          ordered.map((entry) => {
            const style = DECISION_STYLE[entry.decision];
            const blockCode = findBlockCode(entry.reason);
            const explained = blockCode ? BLOCK_EXPLANATIONS[blockCode] : null;
            const tx = entry.anchor_tx || extractTxSig(entry.reason);
            const realTx = isRealSolanaTx(tx);

            return (
              <article
                key={entry.seq}
                className={`rounded-xl border border-ink/12 border-l-4 p-2.5 text-xs ${style.border} ${style.bg}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${style.badge}`}>
                      {style.label}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-ink">
                      {entry.action}
                    </span>
                    <span className="rounded bg-ink/[0.06] px-1.5 py-0.5 text-[10px] text-ink/65">
                      {ACTOR_LABELS[entry.actor]}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] tabular-nums text-ink/45">
                    {formatTime(entry.ts)}
                  </span>
                </div>

                {explained && (
                  <div className="mt-1.5 space-y-0.5">
                    <p
                      className={`font-semibold ${
                        blockCode === "NEEDS_APPROVAL" ? "text-ink" : "text-danger"
                      }`}
                    >
                      {blockCode}: {explained.title}
                    </p>
                    <p className="text-[11px] leading-snug text-ink/70">{explained.detail}</p>
                  </div>
                )}

                {entry.reason && (
                  <p className="mt-1 break-words text-[11px] leading-snug text-ink/75">
                    {entry.reason}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-ink/[0.07] pt-1.5 font-mono text-[10px] text-ink/45">
                  <span>
                    #{entry.seq} · {entry.hash.slice(0, 10)}
                  </span>

                  <div className="flex items-center gap-2">
                    {entry.order_id && (
                      <button
                        type="button"
                        onClick={() => onOpenOrder(entry.order_id!)}
                        className="rounded bg-paper px-1.5 py-0.5 text-ink/75 hover:bg-lime/50 hover:text-ink"
                      >
                        შეკვეთა #{entry.order_id}
                      </button>
                    )}

                    {tx &&
                      (realTx ? (
                        <a
                          href={explorerTxUrl(tx)}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded bg-ink px-1.5 py-0.5 text-lime hover:opacity-85"
                        >
                          Explorer ↗
                        </a>
                      ) : (
                        <span className="rounded bg-ink/[0.06] px-1.5 py-0.5 text-ink/60">
                          {tx}
                        </span>
                      ))}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
