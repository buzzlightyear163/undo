// The UNDO mark: a drop with a rewind arrow curling back over it.
export function Mark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg data-mark className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path
        d="M44.6 15.4A21 21 0 1 1 15.4 19.4"
        style={{ fill: "none", stroke: "var(--ink)", strokeWidth: 5.2, strokeLinecap: "round" }}
      />
      <path d="M8.6 12.2 17.6 10.4 18.9 19.6Z" style={{ fill: "var(--ink)", stroke: "var(--ink)", strokeWidth: 2.4, strokeLinejoin: "round" }} />
      <path d="M32 20.5c4.6 6 7.3 10.2 7.3 13.6a7.3 7.3 0 0 1-14.6 0c0-3.4 2.7-7.6 7.3-13.6Z" style={{ fill: "var(--accent)" }} />
    </svg>
  );
}

export function Wordmark({ size = 24 }: { size?: number }) {
  return (
    <span className="wordmark">
      <Mark size={size} />
      <span>UNDO</span>
    </span>
  );
}
