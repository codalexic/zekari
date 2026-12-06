const paths = {
  mandate: "M8 3.5h8a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM9 8h6m-6 4h6m-6 4h3",
  gate: "M4 19V7h16v12M8 19V11h8v8M3 19h18",
  receipts: "M6 4h12v16l-3-1.5-3 1.5-3-1.5L6 20V4Zm3 5h6m-6 4h4",
  pause: "M9 5v14m6-14v14",
  play: "m9 5 10 7-10 7V5Z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  chevron: "m9 6 6 6-6 6",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  send: "M12 19V5m-6 6 6-6 6 6",
  stop: "M7 7h10v10H7z",
  close: "m6 6 12 12M18 6 6 18",
  proof: "M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M8 12l3 3 5-6",
} as const;

export function WorkspaceIcon({
  name,
  size = 20,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "more" ? 2.8 : 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
