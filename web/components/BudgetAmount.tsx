"use client";

import { useState, type AnimationEvent } from "react";
import { formatLari } from "@/lib/format";

export function BudgetAmount({ amount }: { amount: number }) {
  const [observed, setObserved] = useState(amount);
  const [previous, setPrevious] = useState<number | null>(null);

  if (amount !== observed) {
    setPrevious(observed);
    setObserved(amount);
  }

  function finish(event: AnimationEvent<HTMLSpanElement>) {
    if (event.animationName === "budget-amount-in") setPrevious(null);
  }

  return (
    <p
      className="budget-amount mt-2 break-words text-[clamp(1.9rem,3.4vw,2.75rem)] font-medium leading-none tabular-nums"
      data-change={previous === null ? undefined : amount < previous ? "spent" : "returned"}
    >
      {previous !== null && (
        <span key={"previous-" + amount} className="budget-amount-previous" aria-hidden="true">
          {formatLari(previous)}
        </span>
      )}
      <span key={amount} className="budget-amount-current" onAnimationEnd={finish}>{formatLari(amount)}</span>
    </p>
  );
}
