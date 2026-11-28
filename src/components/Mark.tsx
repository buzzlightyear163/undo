import { useId } from "react";

// The UNDO mark, in the hero's language: a backlit drop, and a thin arc of light over it
// ending in the last sea-glass droplet coming home. Drawn by scripts/logo.py; the same shapes
// make the favicon, the app icons, the pfp and the share card.
const INNER = `<defs>
<radialGradient id="__P__b" cx="50%" cy="50%" fx="43%" fy="40%" r="50%">
  <stop offset="0" stop-color="#14110f"/><stop offset=".6" stop-color="#1e1a17"/><stop offset=".84" stop-color="#5c554d"/>
  <stop offset=".95" stop-color="#d9d0c3"/><stop offset="1" stop-color="#f5eee4"/></radialGradient>
<radialGradient id="__P__c" cx="50%" cy="78%" r="34%"><stop offset="0" stop-color="#e8dcc8" stop-opacity=".62"/><stop offset="1" stop-color="#e8dcc8" stop-opacity="0"/></radialGradient>
<radialGradient id="__P__h" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fffcf6" stop-opacity=".95"/><stop offset="1" stop-color="#fffcf6" stop-opacity="0"/></radialGradient>
<radialGradient id="__P__g" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#ebdecc" stop-opacity=".22"/><stop offset="1" stop-color="#ebdecc" stop-opacity="0"/></radialGradient>
</defs><circle cx="32" cy="35" r="28.50" fill="url(#__P__g)"/><circle cx="32" cy="35" r="15" fill="url(#__P__b)"/><circle cx="32" cy="35" r="14.55" fill="url(#__P__c)"/><path d="M20.05 41.90A13.80 13.80 0 0 1 20.05 28.10" fill="none" stroke="#6cf0c2" stroke-opacity=".7" stroke-width="1.05" stroke-linecap="round"/><ellipse cx="26.60" cy="29.00" rx="3.90" ry="3.00" fill="url(#__P__h)" transform="rotate(-28 26.60 29.00)"/><defs><linearGradient id="__P__a" x1="54.35" y1="27.74" x2="8.51" y2="34.18" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#edeee9" stop-opacity="0"/><stop offset=".6" stop-color="#edeee9" stop-opacity=".55"/><stop offset="1" stop-color="#edeee9" stop-opacity=".9"/></linearGradient></defs><path d="M54.35 27.74A23.5 23.5 0 0 0 8.51 34.18" fill="none" stroke="url(#__P__a)" stroke-width="2.2" stroke-linecap="round"/><circle cx="8.51" cy="35.38" r="3.6" fill="#6cf0c2"/><circle cx="7.41" cy="34.18" r="1.1" fill="#fff" fill-opacity=".8"/>`;

export function Mark({ size = 28, className }: { size?: number; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg
      data-mark
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: INNER.split("__P__").join(`m${id}`) }}
    />
  );
}

export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <span className="wordmark">
      <Mark size={size} />
      <span>UNDO</span>
    </span>
  );
}
