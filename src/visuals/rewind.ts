// The UNDO hero: a splash that bursts, hangs in slow motion, then rewinds into one drop.
// Plain 2D canvas: warm haze, a glossy water line, backlit drops with fresnel rims and motion trails.

type Drop = {
  ang: number; // direction out from the centre
  dist: number; // how far it flies (fraction of scene size)
  size: number; // radius (fraction of main drop)
  lift: number; // upward arc
  sag: number; // fall under gravity at full spread
  delay: number; // rewind stagger, 0..1
  spin: number;
};

export type RewindOpts = {
  cx: number; // drop centre, 0..1 of width
  cy: number; // 0..1 of height
  horizon: number; // water line, 0..1 of height
  scale: number; // main drop radius as a fraction of min(w,h)
  accent: string;
  freezeAt?: number | null; // seconds into the loop, for stills
};

const LOOP = 10;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function makeDrops(n: number): Drop[] {
  const r = rng(7);
  return Array.from({ length: n }, () => {
    // a crown thrown up and out, mostly to the right so the headline stays clear
    const ang = -Math.PI / 2 + (r() - 0.32) * Math.PI * 1.15;
    return {
      ang,
      dist: 0.1 + Math.pow(r(), 0.85) * 0.27,
      size: 0.06 + Math.pow(r(), 2.2) * 0.26,
      lift: 0.04 + r() * 0.08,
      sag: 0.05 + r() * 0.08,
      delay: r() * 0.35,
      spin: r() * Math.PI * 2,
    };
  });
}

// Spread of the splash over one loop: 0 = one drop, 1 = burst out. Also how fast it is changing.
function spreadAt(t: number, delay: number) {
  if (t < 0.6) return easeOutExpo(t / 0.6); // burst
  if (t < 3.2) return 1 + 0.06 * ((t - 0.6) / 2.6); // slow-motion drift
  if (t < 7.2) {
    const k = clamp((t - 3.2 - delay * 1.2) / (4 - delay * 1.2));
    return 1.06 * (1 - easeInOutCubic(k)); // rewind
  }
  return 0;
}

export function createRewind(canvas: HTMLCanvasElement, opts: RewindOpts) {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const drops = makeDrops(38);
  let w = 0,
    h = 0,
    dpr = 1,
    raf = 0,
    running = false,
    t0 = performance.now() - 8400; // open on the still drop, then the splash
  let bg: HTMLCanvasElement | null = null;
  let grain: HTMLCanvasElement | null = null;

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    w = Math.max(1, Math.round(r.width * dpr));
    h = Math.max(1, Math.round(r.height * dpr));
    canvas.width = w;
    canvas.height = h;
    bg = paintBackground();
    grain = paintGrain();
    if (!running) frame(performance.now());
  }

  function paintBackground() {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d")!;
    g.fillStyle = "#0b0908";
    g.fillRect(0, 0, w, h);
    const cx = opts.cx * w,
      cy = opts.cy * h,
      m = Math.max(w, h);
    // backlight haze behind the drop
    // smooth falloff: many stops so the haze never shows an edge
    let rg = g.createRadialGradient(cx, cy, 0, cx, cy, m * 0.55);
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      const a = 0.5 * Math.exp(-k * k * 7);
      rg.addColorStop(k, `rgba(${Math.round(150 - 60 * k)},${Math.round(132 - 56 * k)},${Math.round(112 - 50 * k)},${a.toFixed(3)})`);
    }
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
    // faint sea-glass spill low left
    rg = g.createRadialGradient(w * 0.18, h * 0.8, 0, w * 0.18, h * 0.8, m * 0.45);
    rg.addColorStop(0, "rgba(40,90,76,0.10)");
    rg.addColorStop(1, "rgba(40,90,76,0)");
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
    // water below the horizon, with a glossy reflection of the haze
    const hy = opts.horizon * h;
    g.fillStyle = "#090807";
    g.fillRect(0, hy, w, h - hy);
    // glossy reflection: an elliptical falloff from the horizon, clipped only by the (straight) water line
    g.save();
    g.beginPath();
    g.rect(0, hy, w, h - hy);
    g.clip();
    const rr = m * 0.32;
    g.translate(cx, hy);
    g.scale(1, Math.max(0.2, ((h - hy) * 1.2) / rr));
    const rf = g.createRadialGradient(0, 0, 0, 0, 0, rr);
    for (let i = 0; i <= 10; i++) {
      const k = i / 10;
      rf.addColorStop(k, `rgba(150,132,112,${(0.3 * Math.exp(-k * k * 5)).toFixed(3)})`);
    }
    g.fillStyle = rf;
    g.fillRect(-rr, 0, rr * 2, rr);
    g.restore();
    // horizon highlight
    const hl = g.createLinearGradient(cx - m * 0.4, 0, cx + m * 0.4, 0);
    hl.addColorStop(0, "rgba(230,220,205,0)");
    hl.addColorStop(0.5, "rgba(230,220,205,0.55)");
    hl.addColorStop(1, "rgba(230,220,205,0)");
    g.fillStyle = hl;
    g.fillRect(0, hy - 1 * dpr, w, 1.4 * dpr);
    // vignette
    const vg = g.createRadialGradient(w * 0.6, h * 0.45, m * 0.2, w * 0.6, h * 0.45, m * 0.8);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.55)");
    g.fillStyle = vg;
    g.fillRect(0, 0, w, h);
    return c;
  }

  function paintGrain() {
    const c = document.createElement("canvas");
    c.width = c.height = 192;
    const g = c.getContext("2d")!;
    const img = g.createImageData(192, 192);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 14;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // A backlit water drop: dark refracted core, bright rim, hotspot, caustic, accent sliver.
  function drop(x: number, y: number, r: number, stretch = 1, ang = 0, alpha = 1) {
    if (r < 0.4) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.scale(stretch, 1 / Math.sqrt(stretch));
    // glow
    let g = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 2.6);
    g.addColorStop(0, "rgba(235,222,204,0.16)");
    g.addColorStop(1, "rgba(235,222,204,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(-ang);
    // body
    g = ctx.createRadialGradient(-r * 0.15, -r * 0.2, r * 0.05, 0, 0, r);
    g.addColorStop(0, "#14110f");
    g.addColorStop(0.62, "#1e1a17");
    g.addColorStop(0.86, "#5c554d");
    g.addColorStop(0.96, "#d9d0c3");
    g.addColorStop(1, "rgba(245,238,228,0.95)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // refracted light pooled at the bottom
    g = ctx.createRadialGradient(0, r * 0.55, 0, 0, r * 0.55, r * 0.6);
    g.addColorStop(0, "rgba(232,220,200,0.55)");
    g.addColorStop(1, "rgba(232,220,200,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
    ctx.fill();
    // accent sliver on the left rim
    ctx.strokeStyle = opts.accent;
    ctx.globalAlpha = alpha * 0.55;
    ctx.lineWidth = Math.max(0.6, r * 0.07);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.93, Math.PI * 0.82, Math.PI * 1.18);
    ctx.stroke();
    ctx.globalAlpha = alpha;
    // hotspot
    g = ctx.createRadialGradient(-r * 0.38, -r * 0.42, 0, -r * 0.38, -r * 0.42, r * 0.28);
    g.addColorStop(0, "rgba(255,252,246,0.95)");
    g.addColorStop(1, "rgba(255,252,246,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(-r * 0.38, -r * 0.42, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function trail(x: number, y: number, vx: number, vy: number, r: number, alpha: number) {
    const sp = Math.hypot(vx, vy);
    if (sp < 0.5) return;
    const len = Math.min(sp * 0.9, r * 14);
    const ux = vx / sp,
      uy = vy / sp;
    const g = ctx.createLinearGradient(x, y, x - ux * len, y - uy * len);
    g.addColorStop(0, `rgba(235,222,204,${0.32 * alpha})`);
    g.addColorStop(1, "rgba(235,222,204,0)");
    ctx.strokeStyle = g;
    ctx.lineCap = "round";
    ctx.lineWidth = r * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - ux * len, y - uy * len);
    ctx.stroke();
  }

  function ripples(t: number, cx: number, hy: number, m: number) {
    // Rings on the water: they spread after the burst and run back in during the rewind.
    const e = spreadAt(t, 0.15);
    for (let i = 0; i < 5; i++) {
      const base = (0.05 + i * 0.055) * m;
      const rx = base * (0.35 + 0.65 * Math.min(1.06, e) + 0.04 * Math.sin(t * 1.3 + i));
      const ry = rx * 0.085;
      const a = (0.26 - i * 0.04) * (0.35 + 0.65 * Math.min(1, e));
      ctx.strokeStyle = `rgba(225,212,195,${Math.max(0, a)})`;
      ctx.lineWidth = Math.max(0.6, 1.1 * dpr);
      ctx.beginPath();
      ctx.ellipse(cx, hy + m * 0.018, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function frame(now: number) {
    const t = opts.freezeAt != null ? opts.freezeAt % LOOP : ((now - t0) / 1000) % LOOP;
    const m = Math.min(w, h);
    const cx = opts.cx * w,
      cy = opts.cy * h,
      hy = opts.horizon * h;
    const R = opts.scale * m;
    if (bg) ctx.drawImage(bg, 0, 0);
    ripples(t, cx, hy, Math.max(w, h));

    const eMain = spreadAt(t, 0);
    // the main drop shrinks as the splash leaves it, and swells back as it returns
    const wob = t > 7.2 ? 1 + 0.035 * Math.sin((t - 7.2) * 6) * Math.exp(-(t - 7.2) * 1.4) : 1;
    const mainR = R * (1 - 0.32 * Math.min(1, eMain)) * wob;

    const dt = 1 / 60;
    for (const d of drops) {
      const e0 = spreadAt(t - dt, d.delay);
      const e1 = spreadAt(t, d.delay);
      const pos = (e: number) => {
        const dist = d.dist * Math.max(w, h) * 0.75 * e;
        const x = cx + Math.cos(d.ang) * dist;
        const y = cy + Math.sin(d.ang) * dist * 0.82 - d.lift * m * Math.sin(Math.min(1, e) * Math.PI) + d.sag * m * e * e;
        return [x, Math.min(y, hy - 2 * dpr)];
      };
      const [x0, y0] = pos(e0);
      const [x1, y1] = pos(e1);
      if (e1 < 0.02) continue; // merged
      const r = R * d.size * (0.55 + 0.45 * Math.min(1, e1 * 3));
      const vx = (x1 - x0) * 6,
        vy = (y1 - y0) * 6;
      const sp = Math.hypot(vx, vy);
      const alpha = clamp(e1 * 4);
      trail(x1, y1, vx, vy, r, alpha);
      drop(x1, y1, r, 1 + Math.min(0.9, sp / (r * 40)), Math.atan2(vy, vx), alpha);
    }
    drop(cx, cy, mainR, 1.04, Math.PI / 2, 1);

    if (grain) {
      ctx.globalAlpha = 1;
      const ox = (Math.random() * 192) | 0,
        oy = (Math.random() * 192) | 0;
      ctx.save();
      ctx.translate(-ox, -oy);
      ctx.fillStyle = ctx.createPattern(grain, "repeat")!;
      ctx.fillRect(ox, oy, w, h);
      ctx.restore();
    }
    if (running) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running || opts.freezeAt != null) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  resize();
  return {
    start,
    stop,
    resize,
    set(o: Partial<RewindOpts>) {
      Object.assign(opts, o);
      resize();
    },
    dispose() {
      stop();
      bg = grain = null;
    },
  };
}
