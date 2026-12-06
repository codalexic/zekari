import type { AuditEntry, BlockCode, Order } from "@zekari/shared";
import { findBlockCode, formatLari, formatTime } from "@/lib/format";
import { useLang } from "@/lib/lang";
import { WorkspaceIcon } from "./WorkspaceIcon";
import { GateDecisionMotion } from "./GateMotion";
import { StatusChip } from "./StatusChip";

const failedRules = {
  OVER_LIMIT: "budget",
  CATEGORY_NOT_ALLOWED: "category",
  MERCHANT_NOT_ALLOWED: "shop",
  MANDATE_EXPIRED: "time",
} as const satisfies Partial<Record<BlockCode, string>>;

type Rule = (typeof failedRules)[keyof typeof failedRules];
const ruleByBlockCode: Partial<Record<BlockCode, Rule>> = failedRules;
const ruleOrder: Rule[] = ["budget", "category", "shop", "time"];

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
  const problem = code ? t.blocks[code] : null;
  const rule = code ? ruleByBlockCode[code] : undefined;
  const showPassedRules = entry.decision === "allow";

  const decisionMotion = animateDecision && (entry.decision === "allow" || entry.decision === "block")
    ? entry.decision : undefined;

  return (
    <article
      data-gate-decision={decisionMotion}
      className={"gate-decision rounded-xl border bg-surface px-4 py-4 transition-colors sm:px-5 " + (selected ? "border-line-strong" : "border-line")}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <p className="text-xs font-medium text-secondary">
            {t.workspace.passRequest} · <time dateTime={entry.ts}>{formatTime(entry.ts)}</time>
          </p>
          <h3 className="mt-1 text-card-title font-semibold">
            {order ? t.shops[order.shop] : entry.order_id ? t.shield.orderPrefix + " #" + entry.order_id : t.workspace.passRequest}
          </h3>
        </div>
        {order && <p className="text-base font-semibold tabular-nums">{formatLari(order.total)}</p>}
      </div>
      {!!order?.items.length && (
        <p className="mt-1 text-sm text-secondary break-words">
          {order.items.map((item) => item.sku + " ×" + item.qty).join(", ")}
        </p>
      )}
      {(showPassedRules || rule || entry.decision === "approval") && (
        <ul className="my-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs font-medium sm:flex sm:flex-wrap sm:gap-x-4">
          {(showPassedRules ? ruleOrder : [rule ?? "budget"]).map((name) => (
            <li
              key={name}
              className={'gate-rule py-0.5 ' + (showPassedRules ? "text-approved" : entry.decision === "approval" ? "text-warning" : "text-danger")}
            >
              <span aria-hidden="true">{showPassedRules ? "✓" : entry.decision === "approval" ? "Ⅱ" : "×"} </span>
              {t.workspace.rules[name]}
              <span className="sr-only">: {showPassedRules ? t.workspace.rulePassed : entry.decision === "approval" ? t.workspace.ruleAwaiting : t.workspace.ruleFailed}</span>
            </li>
          ))}
        </ul>
      )}
      {problem && <p className="my-2 text-sm text-secondary">{problem.detail}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
        <div className="flex items-center gap-2">
          <StatusChip decision={entry.decision} />
          {(entry.decision === "allow" || entry.decision === "block") && (
            <span className="gate-motion-slot" aria-hidden="true">
              {decisionMotion && <GateDecisionMotion decision={decisionMotion} />}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {rule && entry.decision === "block" && (
            <button type="button" onClick={onEditMandate} className="ui-button ui-outline !min-h-9 !text-xs">
              {t.workspace.editMandate}
            </button>
          )}
          <button type="button" onClick={onInspect} className="ui-button ui-quiet !min-h-9 !text-xs">
            {t.product.details}
            <WorkspaceIcon name="arrow" size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
