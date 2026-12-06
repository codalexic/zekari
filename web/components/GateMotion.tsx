const routes = {
  checking: { path: "M8 22H22C33 22 34 17 43 17H46", x: 46, y: 17 },
  approval: { path: "M8 22H22C33 22 34 17 43 17H49", x: 49, y: 17 },
  block: { path: "M8 22H22C32 22 34 18 41 18C46 18 46 26 50 26", x: 50, y: 26 },
  allow: { path: "M8 22H22C33 22 34 17 43 17H70C82 17 85 11 97 11H106", x: 106, y: 11 },
} as const;

export function GateRoute({
  state,
  animate = false,
}: {
  state: keyof typeof routes;
  animate?: boolean;
}) {
  const route = routes[state];

  return (
    <svg
      className="gate-route"
      data-state={state}
      data-animate={animate || undefined}
      width="114"
      height="34"
      viewBox="0 0 114 34"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path className="gate-route-guide" d="M8 22H22C33 22 34 17 43 17H70C82 17 85 11 97 11H106" />
      <path
        className="gate-aperture"
        d="M57 30V13C57 7 60 4 64 4S71 7 71 13V30C68 28 66 28 64 28S60 28 57 30Z"
      />
      <path className="gate-route-line" pathLength="1" d={route.path} />
      {animate && <path className="gate-route-pulse" pathLength="1" d={route.path} />}
      <circle cx="8" cy="22" r="2.25" className="gate-route-origin" />
      <g className="gate-route-end">
        {state === "block" && <rect x={route.x - 2.75} y={route.y - 2.75} width="5.5" height="5.5" rx="1" />}
        {state === "approval" && <path d="M46.5 14.5v5m4-5v5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />}
        {state === "allow" && <circle cx={route.x} cy={route.y} r="3" />}
        {state === "checking" && <circle cx={route.x} cy={route.y} r="2.75" fill="var(--gate-route-surface)" stroke="currentColor" strokeWidth="1.3" />}
      </g>
    </svg>
  );
}
