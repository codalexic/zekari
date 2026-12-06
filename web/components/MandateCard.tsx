"use client";

import { useEffect, useState } from "react";
import type { Mandate } from "@zekari/shared";
import { explorerTxUrl, formatCountdown, formatLari, isRealSolanaTx, SHOP_META } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { BudgetAmount } from "./BudgetAmount";
import { WorkspaceIcon } from "./WorkspaceIcon";

export function MandateCard({
  mandate, mandateTx, revoking, error, onRevoke, onNewMandate,
}: {
  mandate: Mandate;
  mandateTx?: string | null;
  revoking: boolean;
  error: string | null;
  onRevoke: () => Promise<void>;
  onNewMandate: () => void;
}) {
  const { lang, t } = useLang();
  const [now, setNow] = useState(() => Date.now());
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const expiresMs = Date.parse(mandate.expires_at) - now;
  const expired = expiresMs <= 0;
  const active = !mandate.revoked && !expired;
  const remaining = Math.max(0, Math.min(mandate.max_total, mandate.remaining));
  const status = mandate.revoked ? t.mandateCard.statusRevoked : expired ? t.mandateCard.statusExpired : t.mandateCard.statusActive;

  return (
    <div className="limits-layout">
      <section className="limits-balance" aria-label={t.studio.remaining}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="limits-balance-meta">{t.studio.remaining}</span>
          <span className="limits-balance-status">{status}</span>
        </div>
        <div className="py-3">
          <BudgetAmount key={mandate.mandate_id} amount={mandate.remaining} />
          <div className="authority-meter mt-3" role="progressbar" aria-label={t.studio.remaining}
            aria-valuemin={0} aria-valuemax={Math.max(1, mandate.max_total)} aria-valuenow={remaining} aria-valuetext={formatLari(mandate.remaining)}>
            <span style={{ width: (mandate.max_total > 0 ? remaining / mandate.max_total * 100 : 0) + "%" }} />
          </div>
        </div>
        <div className="limits-balance-meta flex flex-wrap justify-between gap-2">
          <span>{t.mandateCard.total} · {formatLari(mandate.max_total)}</span>
          <span>{t.mandateCard.spent} · {formatLari(mandate.spent)}</span>
        </div>
      </section>

      <section className="limits-surface" aria-label={t.workspace.mandate}>
        <dl className="limits-details text-sm">
          <div><dt>{t.mandateCard.threshold}</dt><dd>{formatLari(mandate.approval_threshold)}</dd></div>
          <div><dt>{t.mandateCard.perTx}</dt><dd>{formatLari(mandate.max_per_tx)}</dd></div>
          <div><dt>{t.mandateCard.expiresIn}</dt><dd>{expired ? t.mandateCard.expiredText : formatCountdown(expiresMs, lang)}</dd></div>
        </dl>
        <div className="limits-choices">
          <section>
            <h2>{t.mandateCard.categories}</h2>
            <ul className="limits-tags">{mandate.categories.map((category) => <li key={category}>{t.categories[category]}</li>)}</ul>
          </section>
          <section>
            <h2>{t.mandateCard.shops}</h2>
            <ul className="limits-shops">{mandate.shops.map((shop) => <li key={shop}>{t.shops[shop]} <small>{SHOP_META[shop].railLabel}</small></li>)}</ul>
          </section>
        </div>
        <details className="ui-disclosure">
          <summary>{t.workspace.intentDetails}<WorkspaceIcon name="chevron" size={16} /></summary>
          <div className="space-y-2 pb-2 text-sm text-secondary">
            <p className="font-mono text-xs">#{mandate.mandate_id}</p>
            {mandate.task && <p className="break-words">{mandate.task}</p>}
            {mandate.intent_hash && <p className="break-all font-mono text-xs">{mandate.intent_hash}</p>}
            {mandateTx && isRealSolanaTx(mandateTx) && (
              <a href={explorerTxUrl(mandateTx)} target="_blank" rel="noreferrer" className="underline underline-offset-4">{t.mandateCard.explorer}</a>
            )}
          </div>
        </details>
        {error && <p role="alert" className="studio-message">{error}</p>}
        {confirmRevoke && active ? (
          <div className="space-y-2">
            <p className="text-sm text-secondary">{t.studio.confirmRevoke}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className="studio-secondary" disabled={revoking} onClick={() => setConfirmRevoke(false)}>{t.workspace.cancelEdit}</button>
              <button type="button" className="ui-button ui-outline !border-danger/50 !text-danger" disabled={revoking} onClick={onRevoke}>
                {revoking ? t.mandateCard.revoking : t.mandateCard.revoke}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap justify-end gap-2">
            {active && <button type="button" className="ui-button ui-quiet" onClick={() => setConfirmRevoke(true)}>{t.mandateCard.revoke}</button>}
            <button type="button" className="studio-secondary" disabled={revoking} onClick={onNewMandate}>{t.mandateCard.newMandate}</button>
          </div>
        )}
      </section>
    </div>
  );
}
