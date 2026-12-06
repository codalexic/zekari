export function ZekariMark({ size = 24, draw = false }: { size?: number; draw?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={size <= 24 ? 4.5 : 3.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path className={draw ? "gate-mark-saddle" : undefined} pathLength={draw ? 1 : undefined} d="M5 31 C9 31 11.5 15 15.5 15 C19.5 15 20.5 25 24.5 25 H27.5 C31 25 32.5 20 35.5 20 C38.5 20 40 31 43 31" />
      <path className={draw ? "gate-mark-lintel" : undefined} pathLength={draw ? 1 : undefined} d="M5 38 H43" />
    </svg>
  );
}
