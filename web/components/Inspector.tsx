"use client";

import type { AuditEntry, Order } from "@zekari/shared";
import { explorerTxUrl, extractTxSig, findBlockCode, formatLari, formatTime, isRealSolanaTx } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { StatusChip } from "./StatusChip";

export function Inspector({
  entries,
  selected,
  orders,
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
    <section className="rounded-panel border border-line bg-surface">
      <header className="border-b border-line px-4 py-3">
        <h2 className="text-panel-title font-medium">{t.workspace.inspector}</h2>
        <p className="mt-0.5 text-xs text-secondary">
          {connectionLabel}{!shieldOn && <> · <span className="text-danger">{t.shield.off}</span></>}
        </p>
      </header>
      <div className="space-y-4 p-4">
        {connectionState === "error" && (
          <button type="button" onClick={onReconnect} className="rounded-md border border-line-strong px-2.5 py-1.5 text-sm hover:bg-recess">
            {t.shield.reconnect}
          </button>
        )}
        {selected ? (
          <article className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-card-title font-semibold">
                {order ? t.shops[order.shop] : t.tools[selected.action] || selected.action}
              </h3>
              {order && <span className="text-base font-semibold tabular-nums">{formatLari(order.total)}</span>}
            </div>
            <StatusChip decision={selected.decision} />
            {code ? (
              <div className="text-sm">
                <p className="font-medium">{t.blocks[code].title}</p>
                <p className="mt-0.5 text-secondary">{t.blocks[code].detail}</p>
              </div>
            ) : selected.reason && !transaction ? (
              <p className="break-words text-sm text-secondary">{selected.reason}</p>
            ) : null}
            <div className="space-y-2 border-t border-line pt-3">
              <h4 className="font-semibold">{t.workspace.receipts}</h4>
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-secondary">{t.approval.order}</dt>
                  <dd className="font-mono">{orderId ? "#" + orderId : "—"}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-secondary">{t.actors[selected.actor]}</dt>
                  <dd><time dateTime={selected.ts}>{formatTime(selected.ts)}</time></dd>
                </div>
                {order?.payment_mandate?.mandate_id && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-secondary">{t.workspace.mandate}</dt>
                    <dd className="font-mono">#{order.payment_mandate.mandate_id}</dd>
                  </div>
                )}
              </dl>
              {order && (
                <button type="button" onClick={() => onOpenOrder(order.order_id)} className="rounded-md border border-line-strong px-2.5 py-1.5 text-sm font-medium hover:bg-recess">
                  {t.product.details}
                </button>
              )}
              <details className="rounded-md bg-recess px-3 py-2">
                <summary className="cursor-pointer text-sm font-medium">{t.workspace.proof}</summary>
                <p className="mt-2 break-all font-mono text-xs text-secondary">{selected.hash}</p>
                {selected.reason && (code || transaction) && (
                  <p className="mt-2 break-words text-xs text-secondary">{selected.reason}</p>
                )}
                {isRealSolanaTx(transaction) && transaction && (
                  <a href={explorerTxUrl(transaction)} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-medium underline underline-offset-2">
                    {t.workspace.viewProof}
                  </a>
                )}
              </details>
            </div>
          </article>
        ) : (
          <p className="text-sm text-secondary">{t.workspace.chooseDecision}</p>
        )}
        <details className="border-t border-line pt-3">
          <summary className="cursor-pointer text-sm font-semibold">{t.workspace.auditHistory} ({entries.length})</summary>
          <ul className="mt-2 space-y-1">
            {[...entries].reverse().map((entry) => (
              <li key={entry.seq}>
                <button
                  type="button"
                  onClick={() => onSelect(entry.seq)}
                  aria-pressed={selected?.seq === entry.seq}
                  className="flex w-full flex-wrap items-center justify-between gap-1 rounded-md px-2 py-1.5 text-left text-xs hover:bg-recess aria-pressed:bg-recess"
                >
                  <span>{t.tools[entry.action] || entry.action}</span>
                  <StatusChip decision={entry.decision} />
                </button>
              </li>
            ))}
          </ul>
        </details>
        <button type="button" onClick={onVerify} className="rounded-md border border-line-strong px-2.5 py-1.5 text-xs font-medium hover:bg-recess">
          {verification}
        </button>
      </div>
    </section>
  );
}
