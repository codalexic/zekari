import type { AuditEntry, Order } from "@zekari/shared";
import { findBlockCode, formatLari, formatTime } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { GateRoute } from "./GateMotion";
import { StatusChip } from "./StatusChip";
import { WorkspaceIcon } from "./WorkspaceIcon";

export function PassRequest({
  entry,
  order,
  selected,
  animateDecision,
  onInspect,
  onEditMandate,
}: {
  entry: AuditEntry;
  order?: Order;
  selected: boolean;
  animateDecision: boolean;
  onInspect: () => void;
  onEditMandate: () => void;
}) {
  const { t } = useLang();
  const code = findBlockCode(entry.reason);
  const problem = entry.decision !== "allow" && code ? t.blocks[code].detail : null;
  const canFixMandate = entry.decision === "block" &&
    (code === "OVER_LIMIT" || code === "CATEGORY_NOT_ALLOWED" || code === "MERCHANT_NOT_ALLOWED" || code === "MANDATE_EXPIRED");
  const name = order ? t.shops[order.shop] : entry.order_id ? t.shield.orderPrefix + " #" + entry.order_id : t.workspace.passRequest;
  const state = entry.decision === "info" ? undefined : entry.decision;

  return (
    <article className={"min-w-0 overflow-hidden rounded-2xl border bg-surface " + (selected ? "border-line-strong" : "border-line")}>
      <div className="space-y-2 px-4 pb-3 pt-4 sm:px-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="min-w-0 break-words text-card-title font-semibold">{name}</h3>
          {order && <p className="text-lg font-semibold tabular-nums">{formatLari(order.total)}</p>}
        </div>
        {!!order?.items.length && (
          <p className="break-words text-sm text-secondary">
            {order.items.map((item) => item.sku + " × " + item.qty).join(", ")}
          </p>
        )}
        {problem && <p className="text-sm leading-relaxed text-secondary">{problem}</p>}
      </div>

      <div className="authorization-strip flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-y border-line px-4 py-1.5 sm:px-5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <StatusChip decision={entry.decision} />
          <time dateTime={entry.ts} className="text-xs tabular-nums text-secondary">{formatTime(entry.ts)}</time>
        </div>
        {state && <GateRoute state={state} animate={animateDecision} />}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 px-3 py-2 sm:px-4">
        {canFixMandate && (
          <button type="button" onClick={onEditMandate} className="ui-button ui-outline !min-h-10 !text-xs">
            {t.workspace.editMandate}
          </button>
        )}
        <button type="button" onClick={onInspect} aria-controls="workspace-receipts" className="ui-button ui-quiet !min-h-10 !text-xs">
          {t.workspace.inspectDecision}
          <WorkspaceIcon name="arrow" size={15} />
        </button>
      </div>
    </article>
  );
}
