import { useId } from "react";

const approach = "M9 26H24C36 26 37 19 46 19";
const guide = approach + "H83C94 19 99 12 111 12H119";
const lens = "M56 35V16C56 8 62 4 69 4S82 8 82 16V35C77 33 73 32 69 32S61 33 56 35Z";

const routes = {
  checking: { path: approach + "H49", x: 49, y: 19 },
  approval: { path: approach + "H52", x: 52, y: 19 },
  block: { path: "M9 26H24C35 26 37 20 44 20C49 20 49 29 52 29", x: 52, y: 29 },
  allow: {
    path: approach + "C56 19 60 22 69 22S81 19 86 19C95 19 99 12 111 12H119",
    x: 119,
    y: 12,
  },
} as const;

const outcomesFromHold = {
  block: "M52 19C57 19 57 29 52 29",
  allow: "M52 19C59 19 62 22 69 22S81 19 86 19C95 19 99 12 111 12H119",
};

export function GateRoute({
  state,
  animate = false,
  settlement,
}: {
  state: keyof typeof routes;
  animate?: boolean;
  settlement?: "handoff" | "arrive";
}) {
  const id = useId();
  const route = routes[state];
  const transferring = settlement === "handoff";
  const path = settlement && (state === "allow" || state === "block")
    ? outcomesFromHold[state]
    : route.path;
  const moving = animate || settlement === "arrive";
  const glassId = id + "-glass";
  const edgeId = id + "-edge";
  const apertureId = id + "-aperture";

  return (
    <svg
      className="gate-route"
      data-state={transferring ? "approval" : state}
      data-animate={moving || undefined}
      data-settlement={settlement}
      width="132"
      height="42"
      viewBox="0 0 132 42"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={glassId} x1="57" y1="6" x2="83" y2="36" gradientUnits="userSpaceOnUse">
          <stop className="gate-glass-light" />
          <stop offset=".43" className="gate-glass-center" />
          <stop offset="1" className="gate-glass-shade" />
        </linearGradient>
        <linearGradient id={edgeId} x1="54" y1="5" x2="84" y2="35" gradientUnits="userSpaceOnUse">
          <stop className="gate-edge-light" />
          <stop offset=".53" className="gate-edge-center" />
          <stop offset="1" className="gate-edge-dark" />
        </linearGradient>
        <clipPath id={apertureId}>
          <path className="gate-lens-contour" d={lens} />
        </clipPath>
      </defs>
      <path className="gate-route-guide" d={guide} />
      <ellipse className="gate-lens-foot" cx="69" cy="36" rx="14" ry="2.5" />
      <path className="gate-lens-contour" fill={"url(#" + glassId + ")"} stroke={"url(#" + edgeId + ")"} strokeWidth="1.1" d={lens} />
      <g clipPath={"url(#" + apertureId + ")"}>
        <path className="gate-lens-refraction" d="M52 19C58 19 61 22 69 22S80 19 86 19" />
        <path className="gate-lens-specular" d="M58 17C58 10 63 6.5 69 6.5C72 6.5 74.5 7.2 76.5 9" />
        <path className="gate-lens-caustic" d="M80 23v6.5c-3-.8-5.5-1.3-8.5-1.3" />
      </g>
      {settlement && <path className="gate-route-lead" d={routes.approval.path} />}
      {!transferring && <path className="gate-route-line" pathLength="1" d={path} />}
      {moving && (
        <>
          <path className="gate-route-pulse" pathLength="1" d={path} />
          <path className="gate-route-pulse-core" pathLength="1" d={path} />
        </>
      )}
      <circle cx="9" cy="26" r="2.25" className="gate-route-origin" />
      <g className="gate-route-end" visibility={transferring ? "hidden" : undefined}>
        {state === "block" && <rect x={route.x - 2.75} y={route.y - 2.75} width="5.5" height="5.5" rx="1" />}
        {state === "approval" && <path d="M48.5 16.5v5m4-5v5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />}
        {state === "allow" && <circle cx={route.x} cy={route.y} r="3" />}
        {state === "checking" && <circle cx={route.x} cy={route.y} r="2.75" fill="var(--gate-route-surface)" stroke="currentColor" strokeWidth="1.3" />}
      </g>
    </svg>
  );
}
