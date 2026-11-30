import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useWallet } from "@solana/wallet-adapter-react";
import { Wordmark } from "./Mark";
import { useSite } from "../lib/site";
import { short } from "../lib/format";

const X_FALLBACK = "https://x.com/UndoLaunchPad";

export function XIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.8-6.3L6.4 22H3.3l7.3-8.3L1 2h6.3l4.4 5.8L18.9 2Zm-1.1 18.2h1.7L6.3 3.7H4.5l13.3 16.5Z" />
    </svg>
  );
}

export function ConnectButton({ className = "" }: { className?: string }) {
  const { publicKey, disconnect, connected } = useWallet();
  const { openWallet } = useSite();
  if (connected && publicKey)
    return (
      <button className={`btn-connect on ${className}`} onClick={() => disconnect().catch(() => {})} title="Disconnect">
        <span className="dot" />
        {short(publicKey.toBase58(), 4)}
      </button>
    );
  return (
    <button className={`btn-connect ${className}`} onClick={openWallet}>
      Connect
    </button>
  );
}

export function Header() {
  const { config } = useSite();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const overHero = loc.pathname === "/" && !scrolled;
  const links = (
    <>
      <NavLink to="/live" className={({ isActive }) => `u-nav-a${isActive ? " on" : ""}`}>
        Explore
      </NavLink>
      <NavLink to="/launch" className={({ isActive }) => `u-nav-a${isActive ? " on" : ""}`}>
        Launch
      </NavLink>
      <NavLink to="/burns" className={({ isActive }) => `u-nav-a${isActive ? " on" : ""}`}>
        Burns
      </NavLink>
      <NavLink to="/treasury" className={({ isActive }) => `u-nav-a${isActive ? " on" : ""}`}>
        Treasury
      </NavLink>
      <NavLink to="/docs" className={({ isActive }) => `u-nav-a${isActive ? " on" : ""}`}>
        Docs
      </NavLink>
    </>
  );
  return (
    <header className={`u-hdr${overHero ? " over" : " solid"}`}>
      <div className="u-hdr-in">
        <Link to="/" className="u-brand" aria-label="UNDO home">
          <Wordmark />
        </Link>
        <nav className="u-nav">{links}</nav>
        <div className="u-hdr-r">
          <span className="u-live">
            <i /> Live
          </span>
          <a className="u-icon" href={config?.x || X_FALLBACK} target="_blank" rel="noreferrer" aria-label="UNDO on X">
            <XIcon />
          </a>
          <button className="u-icon u-menu" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 8h16M4 16h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <ConnectButton className="u-connect" />
        </div>
      </div>
      {open && <nav className="u-nav-m">{links}</nav>}
    </header>
  );
}

export function Footer() {
  const { config } = useSite();
  return (
    <footer className="u-ftr">
      <div className="u-ftr-in">
        <Wordmark size={20} />
        <span>Undo works until a coin bonds. Fees are always charged. After bonding a coin trades like any other.</span>
        <a href={config?.x || X_FALLBACK} target="_blank" rel="noreferrer" className="u-ftr-x">
          <XIcon size={12} /> X
        </a>
        <span className="dim">Built on Raydium LaunchLab. Nothing here is financial advice.</span>
      </div>
    </footer>
  );
}
