"use client";

import { useEffect, useState } from "react";
import type { Mandate } from "@zekari/shared";
import { explorerTxUrl, formatCountdown, formatLari, isRealSolanaTx, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";

export function MandateCard({
  mandate,
  mandateTx,
  phantomSignature,
  revoking,
  error,
  onRevoke,
  onNewMandate,
}: {
  mandate: Mandate;
  mandateTx?: string | null;
  phantomSignature?: string | null;
  revoking: boolean;
  error: string | null;
  onRevoke: () => Promise<void>;
  onNewMandate: () => void;
}) {
  const { t } = useLang();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const expiresMs = Date.parse(mandate.expires_at) - now;
  const expired = expiresMs <= 0;
  const inactive = mandate.revoked || expired;
  const pct =
    mandate.max_total > 0 ? Math.min(100, Math.round((mandate.spent / mandate.max_total) * 100)) : 0;

  return (
    <div className="space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="font-mono text-[10px] text-ink/50">
            {t.mandateCard.mandatePrefix} #{mandate.mandate_id}
          </span>
          <h3 className="font-display text-base font-bold text-ink">{t.mandateCard.title}</h3>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            mandate.revoked
              ? "bg-danger text-white"
              : expired
                ? "bg-warning text-ink"
                : "bg-lime text-ink"
          }`}
        >
          {mandate.revoked
            ? t.mandateCard.statusRevoked
            : expired
              ? t.mandateCard.statusExpired
              : t.mandateCard.statusActive}
        </span>
      </div>

      <div className="rounded-xl border border-ink/15 bg-paper p-3">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-medium text-ink/60">{t.mandateCard.remaining}</span>
          <span className="font-display text-xl font-bold tabular-nums text-ink">
            {formatLari(mandate.remaining)}
          </span>
        </div>

        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-ink/10">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              pct >= 95 ? "bg-danger" : pct >= 75 ? "bg-warning" : "bg-ink"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[11px] tabular-nums text-ink/65">
          <span>
            {t.mandateCard.spent}: {formatLari(mandate.spent)}
          </span>
          <span>
            {t.mandateCard.total}: {formatLari(mandate.max_total)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-ink/12 bg-paper/70 p-2.5">
          <span className="block text-[10px] text-ink/55">{t.mandateCard.threshold}</span>
          <span className="mt-0.5 block font-display font-bold tabular-nums text-ink">
            {formatLari(mandate.approval_threshold)}
          </span>
        </div>
        <div className="rounded-xl border border-ink/12 bg-paper/70 p-2.5">
          <span className="block text-[10px] text-ink/55">{t.mandateCard.perTx}</span>
          <span className="mt-0.5 block font-display font-bold tabular-nums text-ink">
            {formatLari(mandate.max_per_tx)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-ink/12 bg-paper/70 px-3 py-2 text-xs">
        <span className="text-ink/60">{t.mandateCard.expiresIn}</span>
        <span className="font-display font-bold tabular-nums text-ink">
          {expired ? t.mandateCard.expiredText : formatCountdown(expiresMs)}
        </span>
      </div>

      <div>
        <span className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">
          {t.mandateCard.categories}
        </span>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {mandate.categories.map((cat) => (
            <span
              key={cat}
              className="rounded-md bg-ink px-2 py-0.5 text-[11px] font-medium text-lime"
            >
              {t.categories[cat]}
            </span>
          ))}
        </div>
      </div>

      <div>
        <span className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">
          {t.mandateCard.shops}
        </span>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {mandate.shops.map((shop) => (
            <span
              key={shop}
              className="rounded-md border border-ink/15 bg-paper px-2 py-0.5 text-[11px] font-medium text-ink"
            >
              {t.shops[shop]} · {SHOP_META[shop].railLabel}
            </span>
          ))}
        </div>
      </div>

      <p className="rounded-lg bg-paper/80 px-2.5 py-2 text-[11px] leading-relaxed text-ink/70">
        „{mandate.task}“
        <span className="mt-1 block font-mono text-[10px] text-ink/45">
          intent: {mandate.intent_hash.slice(0, 16)}…
        </span>
        {phantomSignature && (
          <span className="mt-1 inline-block rounded bg-lime/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink">
            {t.mandateCard.phantomSigned} ({phantomSignature.slice(0, 10)}…)
          </span>
        )}
        {mandateTx && (
          <span className="mt-1.5 flex items-center justify-between gap-2 border-t border-ink/10 pt-1.5 font-mono text-[10px]">
            <span className="text-ink/50">{t.mandateCard.txLabel}</span>
            {isRealSolanaTx(mandateTx) ? (
              <a
                href={explorerTxUrl(mandateTx)}
                target="_blank"
                rel="noreferrer"
                className="rounded bg-ink px-1.5 py-0.5 text-lime hover:opacity-85"
              >
                {t.mandateCard.explorer}
              </a>
            ) : (
              <span className="rounded bg-white px-1.5 py-0.5 text-ink/65">{mandateTx}</span>
            )}
          </span>
        )}
      </p>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}
        </div>
      )}

      {inactive ? (
        <button
          type="button"
          onClick={onNewMandate}
          className="w-full rounded-xl bg-ink px-4 py-2 font-display text-xs font-bold text-lime transition hover:bg-ink/90"
        >
          {t.mandateCard.newMandate}
        </button>
      ) : (
        <button
          type="button"
          disabled={revoking}
          onClick={onRevoke}
          className="w-full rounded-xl border border-danger/50 bg-white px-4 py-2 font-display text-xs font-bold text-danger transition hover:bg-danger hover:text-white disabled:opacity-50"
        >
          {revoking ? t.mandateCard.revoking : t.mandateCard.revoke}
        </button>
      )}
    </div>
  );
}
