import type { AuditEntry, Order } from "@zekari/shared";
import { findBlockCode, formatLari, formatTime } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { GateRoute } from "./GateMotion";
import { StatusChip } from "./StatusChip";
import { WorkspaceIcon } from "./WorkspaceIcon";

export function PassRequest({
  entry,
  order,
  animateDecision,
  onInspect,
  onEditMandate,
}: {
  entry: AuditEntry;
  order?: Order;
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
    <article className="decision-slip" data-live={animateDecision || undefined} data-state={state}>
      <div className="decision-slip-title">
        <StatusChip decision={entry.decision} />
        <div>
          <h3>{name}</h3>
          {order && <span>{formatLari(order.total)}</span>}
        </div>
      </div>
      {problem && <p>{problem}</p>}
      <div className="decision-slip-footer">
        {state && <GateRoute state={state} animate={animateDecision} />}
        <time dateTime={entry.ts}>{formatTime(entry.ts)}</time>
        <div className="decision-slip-actions">
          {canFixMandate && <button type="button" onClick={onEditMandate} className="ui-button ui-quiet !min-h-9">
            {t.studio.viewLimits}
          </button>}
          <button type="button" onClick={onInspect} className="studio-secondary !min-h-9">
            {t.workspace.inspectDecision}<WorkspaceIcon name="arrow" size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
