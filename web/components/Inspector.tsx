"use client";

import type { AuditEntry, Order } from "@zekari/shared";
import { explorerTxUrl, extractTxSig, findBlockCode, formatLari, formatTime, isRealSolanaTx } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { StatusChip } from "./StatusChip";
import { WorkspaceIcon } from "./WorkspaceIcon";

export function Inspector({
  entries,
  selected,
  orders,
  orderIds,
  connectionState,
  chainStatus,
  shieldOn,
  onSelect,
  onReconnect,
  onVerify,
  onOpenOrder,
}: {
  entries: AuditEntry[];
  selected: AuditEntry | undefined;
  orders: Record<string, Order>;
  orderIds: string[];
  connectionState: "connecting" | "live" | "error";
  chainStatus: { loading: boolean; ok: boolean | null; broken: number | null };
  shieldOn: boolean;
  onSelect: (seq: number) => void;
  onReconnect: () => void;
  onVerify: () => void;
  onOpenOrder: (orderId: string) => void;
}) {
  const { t } = useLang();
  const code = findBlockCode(selected?.reason);
  const orderId = selected?.order_id;
  const order = orderId ? orders[orderId] : undefined;
  const transaction = selected?.anchor_tx || extractTxSig(selected?.reason);
  const connectionLabel = connectionState === "live" ? t.shield.live
    : connectionState === "connecting" ? t.shield.connecting : t.shield.disconnected;
  const verification = chainStatus.loading ? t.shield.verifying : chainStatus.ok === true
    ? t.shield.chainIntact : chainStatus.ok === false
      ? t.shield.chainBroken(chainStatus.broken) : t.shield.verifyFailed;

  return (
    <section aria-labelledby="inspector-title">
      <header>
        <h2 id="inspector-title" className="text-panel-title font-medium">{t.workspace.inspector}</h2>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-secondary">
          <span aria-hidden="true" className={"size-1.5 rounded-full " + (connectionState === "error" ? "bg-danger" : "bg-muted")} />
          <span>{connectionLabel}</span>
          {!shieldOn && <span className="font-medium text-danger">{t.shield.off}</span>}
        </div>
      </header>

      <div className="mt-5 space-y-5">
        {connectionState === "error" && (
          <button type="button" onClick={onReconnect} className="ui-button ui-outline">{t.shield.reconnect}</button>
        )}

        {selected ? (
          <article key={selected.seq} className="workspace-enter space-y-3">
            <StatusChip decision={selected.decision} />
            <div className="space-y-1">
              <h3 className="break-words text-card-title font-medium">
                {order ? t.shops[order.shop] : t.tools[selected.action] || selected.action}
              </h3>
              {order && <p className="text-amount font-medium tabular-nums">{formatLari(order.total)}</p>}
            </div>
            {code ? (
              <div className="space-y-1 text-sm">
                <p className="font-medium">{t.blocks[code].title}</p>
                <p className="text-secondary">{t.blocks[code].detail}</p>
              </div>
            ) : selected.reason && !transaction ? (
              <p className="break-words text-sm text-secondary">{selected.reason}</p>
            ) : null}
            <dl className="divide-y divide-line border-t border-line text-sm">
              {orderId && (
                <div className="flex flex-wrap justify-between gap-x-2 py-2.5">
                  <dt className="text-secondary">{t.approval.order}</dt>
                  <dd className="break-all font-mono text-xs">#{orderId}</dd>
                </div>
              )}
              <div className="flex flex-wrap justify-between gap-x-2 py-2.5">
                <dt className="text-secondary">{t.workspace.auditTime}</dt>
                <dd className="tabular-nums"><time dateTime={selected.ts}>{formatTime(selected.ts)}</time></dd>
              </div>
              {order?.payment_mandate?.mandate_id && (
                <div className="flex flex-wrap justify-between gap-x-2 py-2.5">
                  <dt className="text-secondary">{t.workspace.mandate}</dt>
                  <dd className="break-all font-mono text-xs">#{order.payment_mandate.mandate_id}</dd>
                </div>
              )}
            </dl>
            {orderId && orderIds.includes(orderId) && (
              <button type="button" onClick={() => onOpenOrder(orderId)} className="ui-button ui-outline">
                {t.product.details}
              </button>
            )}
            <details className="ui-disclosure">
              <summary>
                <span className="flex items-center gap-2"><WorkspaceIcon name="proof" size={17} />{t.workspace.proof}</span>
                <WorkspaceIcon name="chevron" size={16} />
              </summary>
              <div className="space-y-2 pb-2 text-sm text-secondary">
                <p className="break-all font-mono text-xs">{selected.hash}</p>
                {selected.reason && (code || transaction) && <p className="break-words">{selected.reason}</p>}
                {isRealSolanaTx(transaction) && transaction && (
                  <a href={explorerTxUrl(transaction)} target="_blank" rel="noreferrer" className="inline-block font-medium text-ink underline underline-offset-2">
                    {t.workspace.viewProof}
                  </a>
                )}
              </div>
            </details>
          </article>
        ) : (
          <p className="max-w-[17rem] text-sm leading-relaxed text-secondary">{t.workspace.chooseDecision}</p>
        )}

        <div>
          <details className="ui-disclosure">
            <summary>
              <span>{t.workspace.auditHistory} <span className="ml-1 text-xs tabular-nums text-secondary">({entries.length})</span></span>
              <WorkspaceIcon name="chevron" size={16} />
            </summary>
            {entries.length > 0 ? (
              <ul className="divide-y divide-line pb-2">
                {[...entries].reverse().map((entry) => (
                  <li key={entry.seq}>
                    <button
                      type="button"
                      onClick={() => onSelect(entry.seq)}
                      aria-pressed={selected?.seq === entry.seq}
                      className="flex min-h-11 w-full flex-wrap items-center justify-between gap-1.5 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-recess aria-pressed:bg-recess"
                    >
                      <span className="min-w-0 break-words">{t.tools[entry.action] || entry.action}</span>
                      <StatusChip decision={entry.decision} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="pb-2 text-sm text-secondary">{t.shield.emptyTitle}</p>}
          </details>
          <button
            type="button"
            onClick={onVerify}
            disabled={chainStatus.loading}
            className="ui-button ui-quiet -ml-2 !justify-start !px-2 text-left"
          >
            <WorkspaceIcon name="proof" size={17} />
            {verification}
          </button>
        </div>
      </div>
    </section>
  );
}
