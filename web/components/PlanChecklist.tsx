"use client";

import { useLang } from "@/lib/lang";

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
    <div className="rounded-xl border border-ink/15 bg-paper/90 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              streaming && firstPendingIdx !== -1 ? "animate-pulse bg-lime-strong" : "bg-ink"
            }`}
          />
          <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-ink/80">
            {t.plan.title}
          </h3>
        </div>
        <span className="font-display text-xs font-semibold tabular-nums text-ink/60">
          {doneCount} / {steps.length}
        </span>
      </div>

      <ol className="space-y-1.5">
        {steps.map((step, idx) => {
          const isCurrent = streaming && idx === firstPendingIdx;
          return (
            <li
              key={`${idx}-${step.label}`}
              className={`flex items-start gap-2 rounded-lg px-2 py-1 text-xs transition-colors ${
                step.done
                  ? "text-ink/55"
                  : isCurrent
                    ? "bg-lime/35 font-medium text-ink"
                    : "text-ink/80"
              }`}
            >
              <span
                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${
                  step.done
                    ? "border-ink bg-ink text-lime"
                    : isCurrent
                      ? "border-ink bg-lime text-ink"
                      : "border-ink/25 bg-white text-ink/40"
                }`}
              >
                {step.done ? "✓" : idx + 1}
              </span>
              <span className={step.done ? "line-through decoration-ink/35" : ""}>{step.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
