"use client";

import { useLang } from "@/lib/lang";
import { WorkspaceIcon } from "./WorkspaceIcon";

export type PlanStep = {
  label: string;
  done: boolean;
};

export function PlanChecklist({ steps, streaming }: { steps: PlanStep[]; streaming?: boolean }) {
  const { t } = useLang();
  if (steps.length === 0) return null;

  const doneCount = steps.filter((s) => s.done).length;
  const firstPendingIdx = steps.findIndex((s) => !s.done);

  return (
    <details className="ui-disclosure border-y border-line">
      <summary>
        <span>{t.plan.title} <span className="ml-1 text-xs tabular-nums text-secondary">{doneCount} / {steps.length}</span></span>
        <WorkspaceIcon name="chevron" size={16} />
      </summary>
      <ol className="space-y-1 pb-3">
        {steps.map((step, index) => (
          <li
            key={index + "-" + step.label}
            aria-current={streaming && index === firstPendingIdx ? "step" : undefined}
            className="flex items-start gap-2.5 rounded-md px-2 py-1.5 text-sm text-secondary aria-[current=step]:bg-recess aria-[current=step]:text-ink"
          >
            <span className="min-w-4 font-medium tabular-nums">{step.done ? "✓" : index + 1}</span>
            <span>{step.label}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
