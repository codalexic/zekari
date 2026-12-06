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
  const { lang, t } = useLang();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const expiresMs = Date.parse(mandate.expires_at) - now;
  const expired = expiresMs <= 0;
  const inactive = mandate.revoked || expired;
  const remaining = Math.max(0, Math.min(mandate.max_total, mandate.remaining));

  return (
    <div className="space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="font-mono text-[10px] text-muted">
            {t.mandateCard.mandatePrefix} #{mandate.mandate_id}
          </span>
          <h3 className="text-panel-title font-medium text-ink">{t.workspace.mandate}</h3>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            mandate.revoked
              ? "bg-danger-tint text-danger"
              : expired
                ? "bg-warning-tint text-warning"
                : "bg-recess text-ink"
          }`}
        >
          {mandate.revoked
            ? t.mandateCard.statusRevoked
            : expired
              ? t.mandateCard.statusExpired
              : t.mandateCard.statusActive}
        </span>
      </div>

      <div className="space-y-2 border-b border-line pb-4">
        <p className="text-amount font-medium tabular-nums text-ink">{formatLari(mandate.remaining)}</p>
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm text-secondary">
          <span>{t.mandateCard.remaining}</span>
          <span className="tabular-nums">{t.mandateCard.total}: {formatLari(mandate.max_total)}</span>
        </div>
        <div
          role="progressbar"
          aria-label={t.mandateCard.remaining}
          aria-valuenow={remaining}
          aria-valuemin={0}
          aria-valuemax={Math.max(1, mandate.max_total)}
          aria-valuetext={formatLari(mandate.remaining)}
          className="h-1 overflow-hidden rounded-full bg-recess"
        >
          <div className="h-full bg-ink transition-[width] duration-state" style={{ width: (mandate.max_total > 0 ? (remaining / mandate.max_total) * 100 : 0) + "%" }} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-md bg-recess p-2.5">
          <span className="block text-xs text-secondary">{t.mandateCard.threshold}</span>
          <span className="mt-0.5 block font-display font-bold tabular-nums text-ink">
            {formatLari(mandate.approval_threshold)}
          </span>
        </div>
        <div className="rounded-md bg-recess p-2.5">
          <span className="block text-xs text-secondary">{t.mandateCard.perTx}</span>
          <span className="mt-0.5 block font-display font-bold tabular-nums text-ink">
            {formatLari(mandate.max_per_tx)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-ink/12 bg-paper/70 px-3 py-2 text-xs">
        <span className="text-muted">{t.mandateCard.expiresIn}</span>
        <span className="font-display font-bold tabular-nums text-ink">
          {expired ? t.mandateCard.expiredText : formatCountdown(expiresMs, lang)}
        </span>
      </div>

      <div>
        <span className="text-sm font-semibold text-ink">
          {t.mandateCard.categories}
        </span>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {mandate.categories.map((cat) => (
            <span
              key={cat}
              className="rounded-md border border-line bg-recess px-2 py-0.5 text-xs font-medium text-ink"
            >
              {t.categories[cat]}
            </span>
          ))}
        </div>
      </div>

      <div>
        <span className="text-sm font-semibold text-ink">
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

      <p className="rounded-lg bg-paper/80 px-2.5 py-2 text-[11px] leading-relaxed text-secondary">
        „{mandate.task}“
        <span className="mt-1 block font-mono text-[10px] text-muted">
          intent: {mandate.intent_hash.slice(0, 16)}…
        </span>
        {phantomSignature && (
          <span className="mt-1 inline-block rounded bg-recess/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink">
            {t.mandateCard.phantomSigned} ({phantomSignature.slice(0, 10)}…)
          </span>
        )}
        {mandateTx && (
          <span className="mt-1.5 flex items-center justify-between gap-2 border-t border-ink/10 pt-1.5 font-mono text-[10px]">
            <span className="text-muted">{t.mandateCard.txLabel}</span>
            {isRealSolanaTx(mandateTx) ? (
              <a
                href={explorerTxUrl(mandateTx)}
                target="_blank"
                rel="noreferrer"
                className="rounded bg-ink px-1.5 py-0.5 text-inverse hover:opacity-85"
              >
                {t.mandateCard.explorer}
              </a>
            ) : (
              <span className="rounded bg-surface px-1.5 py-0.5 text-secondary">{mandateTx}</span>
            )}
          </span>
        )}
      </p>

      {error && (
        <div className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-2">
        <button
          type="button"
          onClick={onNewMandate}
          className="w-full rounded-md border border-line-strong px-4 py-2 text-sm font-medium hover:bg-recess"
        >
          {inactive ? t.mandateCard.newMandate : t.workspace.editMandate}
        </button>
        {!inactive && (
          <button
            type="button"
            disabled={revoking}
            onClick={onRevoke}
            className="w-full rounded-md border border-danger/50 bg-surface px-4 py-2 font-display text-xs font-bold text-danger transition hover:bg-danger hover:text-on-danger disabled:opacity-50"
          >
            {revoking ? t.mandateCard.revoking : t.mandateCard.revoke}
          </button>
        )}
      </div>
    </div>
  );
}
