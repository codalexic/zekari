export function GateTrace() {
  return (
    <svg className="gate-trace shrink-0" width="84" height="26" viewBox="0 0 84 26" fill="none" aria-hidden="true">
      <path d="M4 18H12C21 18 23 6 31 6C38 6 39 12 45 12H48C56 12 57 9 63 9C70 9 71 18 77 18H80" stroke="currentColor" strokeWidth="1" opacity=".24" />
      <path className="gate-trace-ink" pathLength="1" d="M4 18H12C21 18 23 6 31 6C38 6 39 12 45 12H48C56 12 57 9 63 9C70 9 71 18 77 18H80" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path className="gate-trace-rule" pathLength="1" d="M4 23H80" stroke="currentColor" strokeWidth="1" opacity=".3" />
    </svg>
  );
}

export function GateDecisionMotion({ decision }: { decision: "allow" | "block" }) {
  if (decision === "block") {
    return (
      <svg className="gate-decision-motion" width="66" height="22" viewBox="0 0 96 32" fill="none" aria-hidden="true">
        <path className="gate-stop-line" pathLength="1" d="M46 7V25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle className="gate-stop-agent" cx="18" cy="16" r="6" fill="currentColor" />
        <circle cx="74" cy="16" r="6" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }

  return (
    <svg className="gate-decision-motion" width="66" height="22" viewBox="0 0 96 32" fill="none" aria-hidden="true">
      {/* Related Bézier vertices make this contour open and close without a discontinuity. */}
      <path className="gate-neck" d="M23 16C34 16 38 16 46 16C54 16 58 16 69 16C58 16 54 16 46 16C38 16 34 16 23 16Z" fill="currentColor" />
      <circle className="gate-neck-agent" cx="18" cy="16" r="6" fill="currentColor" />
      <circle className="gate-neck-store" cx="74" cy="16" r="6" stroke="currentColor" strokeWidth="1.5" />
      <circle className="gate-receipt-dot" cx="48" cy="16" r="2.7" fill="currentColor" />
    </svg>
  );
}
