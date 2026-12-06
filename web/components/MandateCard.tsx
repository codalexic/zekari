"use client";

import { useEffect, useState } from "react";
import type { Mandate } from "@zekari/shared";
import { explorerTxUrl, formatCountdown, formatLari, isRealSolanaTx, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { WorkspaceIcon } from "./WorkspaceIcon";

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
    <div className="workspace-enter space-y-5">
      <header>
        <h2 className="text-panel-title font-medium">{t.workspace.mandate}</h2>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary">
          <span className="font-mono">#{mandate.mandate_id}</span>
          <span className={inactive ? "font-medium text-warning" : "font-medium"}>
            {mandate.revoked
              ? t.mandateCard.statusRevoked
              : expired
                ? t.mandateCard.statusExpired
                : t.mandateCard.statusActive}
          </span>
        </div>
      </header>

      <section className="space-y-3 border-y border-line py-5" aria-label={t.mandateCard.remaining}>
        <div>
          <p className="text-sm font-medium text-secondary">{t.mandateCard.remaining}</p>
          <p className="mt-2 break-words text-[clamp(1.9rem,3.4vw,2.75rem)] font-medium leading-none tabular-nums">
            {formatLari(mandate.remaining)}
          </p>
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
          <div className="h-full rounded-full bg-ink transition-[width] duration-state" style={{ width: (mandate.max_total > 0 ? (remaining / mandate.max_total) * 100 : 0) + "%" }} />
        </div>
        <p className="text-xs tabular-nums text-secondary">{t.mandateCard.total}: {formatLari(mandate.max_total)}</p>
      </section>

      <div>
        {error && <p role="alert" className="mb-3 break-words text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={onNewMandate} className="ui-button ui-outline">
            {inactive ? t.mandateCard.newMandate : t.workspace.editMandate}
          </button>
          {!inactive && (
            <button type="button" disabled={revoking} onClick={onRevoke} className="ui-button ui-quiet !text-danger">
              {revoking ? t.mandateCard.revoking : t.mandateCard.revoke}
            </button>
          )}
        </div>
      </div>

      <dl className="divide-y divide-line text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 pb-2.5">
          <dt className="text-secondary">{t.mandateCard.threshold}</dt>
          <dd className="font-medium tabular-nums">{formatLari(mandate.approval_threshold)}</dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2.5">
          <dt className="text-secondary">{t.mandateCard.perTx}</dt>
          <dd className="font-medium tabular-nums">{formatLari(mandate.max_per_tx)}</dd>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 pt-2.5">
          <dt className="text-secondary">{t.mandateCard.expiresIn}</dt>
          <dd className="font-medium tabular-nums">{expired ? t.mandateCard.expiredText : formatCountdown(expiresMs, lang)}</dd>
        </div>
      </dl>

      <div className="space-y-4">
        <div>
          <h3 className="text-sm font-medium">{t.mandateCard.categories}</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {mandate.categories.map((category) => (
              <li key={category} className="rounded-md bg-recess px-2.5 py-1 text-xs text-secondary">{t.categories[category]}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-medium">{t.mandateCard.shops}</h3>
          <ul className="mt-1 divide-y divide-line">
            {mandate.shops.map((shop) => (
              <li key={shop} className="flex flex-wrap justify-between gap-x-2 py-2 text-sm">
                <span>{t.shops[shop]}</span>
                <span className="self-center text-xs text-secondary">{SHOP_META[shop].railLabel}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div>
        <details className="ui-disclosure">
          <summary>
            {t.workspace.intentDetails}
            <WorkspaceIcon name="chevron" size={16} />
          </summary>
          <div className="space-y-2 pb-3 text-sm text-secondary">
            <p className="break-words">{mandate.task}</p>
            <p className="break-all font-mono text-xs">{mandate.intent_hash}</p>
            {phantomSignature && <p>{t.mandateCard.phantomSigned} <span className="font-mono text-xs">{phantomSignature.slice(0, 10)}…</span></p>}
            {mandateTx && (
              <p className="flex flex-wrap items-baseline gap-x-2">
                {t.mandateCard.txLabel}
                {isRealSolanaTx(mandateTx) ? (
                  <a href={explorerTxUrl(mandateTx)} target="_blank" rel="noreferrer" className="font-medium text-ink underline underline-offset-2">{t.mandateCard.explorer}</a>
                ) : <span className="break-all font-mono text-xs">{mandateTx}</span>}
              </p>
            )}
          </div>
        </details>

      </div>
    </div>
  );
}
