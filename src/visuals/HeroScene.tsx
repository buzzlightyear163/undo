import { useEffect, useRef } from "react";
import { createRewind, type RewindOpts } from "./rewind";

function layout(width: number): Omit<RewindOpts, "accent" | "freezeAt"> {
  if (width < 720) return { cx: 0.56, cy: 0.38, horizon: 0.72, scale: 0.1 };
  if (width < 1080) return { cx: 0.62, cy: 0.36, horizon: 0.62, scale: 0.075 };
  return { cx: 0.665, cy: 0.42, horizon: 0.705, scale: 0.082 };
}

// Canvas hero. Pauses when off screen or in a hidden tab; a still frame when motion is reduced.
// ?freeze=<seconds> renders one fixed frame (used to make the poster, share card and X banner).
export default function HeroScene({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const q = new URLSearchParams(window.location.search).get("freeze");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#6cf0c2";
    const freezeAt = q != null ? Number(q) : reduced ? 5.1 : null;
    const scene = createRewind(canvas, { ...layout(window.innerWidth), accent, freezeAt });
    let visible = true;
    const sync = () => (visible && !document.hidden ? scene.start() : scene.stop());
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    io.observe(canvas);
    const onVis = () => sync();
    document.addEventListener("visibilitychange", onVis);
    let rt = 0;
    const onResize = () => {
      clearTimeout(rt);
      rt = window.setTimeout(() => scene.set(layout(window.innerWidth)), 120);
    };
    window.addEventListener("resize", onResize);
    sync();
    canvas.dataset.ready = "1";
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", onResize);
      scene.dispose();
    };
  }, []);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
