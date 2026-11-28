"""UNDO logo, drawn in the hero's language: a backlit water drop (dark core, bright rim, hotspot,
light pooled at the bottom) with a thin sea-glass rewind arc. Writes SVG strings used by the site and graphics.
Usage: python3 logo.py <out dir>  -> options sheet for review
"""
import sys
from pathlib import Path

INK, ACC, BG = "#edeee9", "#6cf0c2", "#0b0908"


def defs(p):
    return f"""<defs>
<radialGradient id="{p}b" cx="50%" cy="50%" fx="43%" fy="40%" r="50%">
  <stop offset="0" stop-color="#14110f"/><stop offset=".6" stop-color="#1e1a17"/><stop offset=".84" stop-color="#5c554d"/>
  <stop offset=".95" stop-color="#d9d0c3"/><stop offset="1" stop-color="#f5eee4"/></radialGradient>
<radialGradient id="{p}c" cx="50%" cy="78%" r="34%"><stop offset="0" stop-color="#e8dcc8" stop-opacity=".62"/><stop offset="1" stop-color="#e8dcc8" stop-opacity="0"/></radialGradient>
<radialGradient id="{p}h" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fffcf6" stop-opacity=".95"/><stop offset="1" stop-color="#fffcf6" stop-opacity="0"/></radialGradient>
<radialGradient id="{p}g" cx="50%" cy="50%" r="50%"><stop offset=".55" stop-color="#ebdecc" stop-opacity=".22"/><stop offset="1" stop-color="#ebdecc" stop-opacity="0"/></radialGradient>
</defs>"""


def drop(p, cx, cy, r, glow=True, sliver=True):
    s = ""
    if glow:
        s += f'<circle cx="{cx}" cy="{cy}" r="{r*1.9:.2f}" fill="url(#{p}g)"/>'
    s += f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#{p}b)"/>'
    s += f'<circle cx="{cx}" cy="{cy}" r="{r*0.97:.2f}" fill="url(#{p}c)"/>'
    if sliver:
        # accent sliver on the left rim, like the hero drops
        import math

        a0, a1 = math.radians(150), math.radians(210)
        rr = r * 0.92
        x0, y0 = cx + rr * math.cos(a0), cy + rr * math.sin(a0)
        x1, y1 = cx + rr * math.cos(a1), cy + rr * math.sin(a1)
        s += f'<path d="M{x0:.2f} {y0:.2f}A{rr:.2f} {rr:.2f} 0 0 1 {x1:.2f} {y1:.2f}" fill="none" stroke="{ACC}" stroke-opacity=".7" stroke-width="{r*0.07:.2f}" stroke-linecap="round"/>'
    s += f'<ellipse cx="{cx-r*0.36:.2f}" cy="{cy-r*0.4:.2f}" rx="{r*0.26:.2f}" ry="{r*0.2:.2f}" fill="url(#{p}h)" transform="rotate(-28 {cx-r*0.36:.2f} {cy-r*0.4:.2f})"/>'
    return s


def rewind_arc(cx, cy, R, w, start=-35, sweep=-250, head=1.0, color=ACC, opacity=1.0):
    """A thin arc running counter-clockwise (screen) around the drop, with a small arrowhead at its end."""
    import math

    a0 = math.radians(start)
    a1 = math.radians(start + sweep)
    x0, y0 = cx + R * math.cos(a0), cy + R * math.sin(a0)
    x1, y1 = cx + R * math.cos(a1), cy + R * math.sin(a1)
    large = 1 if abs(sweep) > 180 else 0
    sweep_flag = 0 if sweep < 0 else 1
    s = f'<path d="M{x0:.2f} {y0:.2f}A{R:.2f} {R:.2f} 0 {large} {sweep_flag} {x1:.2f} {y1:.2f}" fill="none" stroke="{color}" stroke-opacity="{opacity}" stroke-width="{w:.2f}" stroke-linecap="round"/>'
    # arrowhead: tangent direction at the end, pointing along the sweep
    tx, ty = (math.sin(a1), -math.cos(a1)) if sweep < 0 else (-math.sin(a1), math.cos(a1))
    nx, ny = math.cos(a1), math.sin(a1)
    L = w * 3.2 * head
    tipx, tipy = x1 + tx * L * 0.9, y1 + ty * L * 0.9
    bx1, by1 = x1 + nx * L * 0.62, y1 + ny * L * 0.62
    bx2, by2 = x1 - nx * L * 0.62, y1 - ny * L * 0.62
    s += f'<path d="M{bx1:.2f} {by1:.2f}L{tipx:.2f} {tipy:.2f}L{bx2:.2f} {by2:.2f}" fill="none" stroke="{color}" stroke-opacity="{opacity}" stroke-width="{w:.2f}" stroke-linecap="round" stroke-linejoin="round"/>'
    return s


# --- the three candidates, each as a 64x64 symbol ---------------------------------------------------
def mark_orbit(p="o"):
    """A: the drop, with a thin rewind arc around it."""
    return defs(p) + drop(p, 32, 33, 15) + rewind_arc(32, 33, 25, 2.6, start=-30, sweep=-255)


def mark_ripple(p="r"):
    """B: the drop over the water, the ripples running back in under it."""
    s = defs(p) + drop(p, 32, 26, 13)
    for i, (rx, op) in enumerate([(9, 0.9), (16, 0.55), (23, 0.3)]):
        s += f'<ellipse cx="32" cy="50" rx="{rx}" ry="{rx*0.22:.2f}" fill="none" stroke="{INK if i else ACC}" stroke-opacity="{op}" stroke-width="1.6"/>'
    return s


def mark_tail(p="t"):
    """C: a drop with its splash trail curling back into it (one stroke, rewind direction)."""
    import math

    s = defs(p) + drop(p, 36, 30, 14)
    # trail of shrinking droplets along an arc behind the drop
    for k in range(6):
        a = math.radians(160 + k * 26)
        R = 22 + k * 0.6
        r = 3.2 - k * 0.45
        x, y = 36 + R * math.cos(a), 30 + R * math.sin(a)
        s += f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{max(0.8, r):.2f}" fill="{INK}" fill-opacity="{0.95 - k*0.13:.2f}"/>'
    s += f'<circle cx="{36 + 22*math.cos(math.radians(160)):.2f}" cy="{30 + 22*math.sin(math.radians(160)):.2f}" r="3.2" fill="{ACC}"/>'
    return s


OLD_MARKS = {"A · Drop + rewind arc": mark_orbit, "B · Drop + ripples running back": mark_ripple, "C · Drop + trail coming home": mark_tail}


def pfp_svg(mark_fn, size=1000):
    """Pfp: the mark on the hero's warm haze."""
    pad = size * 0.14
    inner = size - 2 * pad
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">
<defs><radialGradient id="bgh" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#8a7866" stop-opacity=".55"/><stop offset=".35" stop-color="#46392e" stop-opacity=".35"/><stop offset="1" stop-color="#0b0908" stop-opacity="0"/></radialGradient></defs>
<rect width="{size}" height="{size}" fill="{BG}"/><rect width="{size}" height="{size}" fill="url(#bgh)"/>
<g transform="translate({pad} {pad}) scale({inner/64})">{mark_fn('p')}</g></svg>"""




def mark_hook(p="k"):
    """A2: the drop with a thin undo hook (↶) over it, sea-glass, ending in a small arrowhead."""
    return defs(p) + drop(p, 32, 35, 15) + rewind_arc(32, 35, 23.5, 2.2, start=-18, sweep=-172, head=0.9)


def mark_return(p="n"):
    """A3: a thin off-white arc over the drop, and at its end the last droplet coming home, in sea-glass."""
    import math

    s = defs(p) + drop(p, 32, 35, 15)
    R, a0, a1 = 23.5, math.radians(-18), math.radians(-178)
    x0, y0 = 32 + R * math.cos(a0), 35 + R * math.sin(a0)
    x1, y1 = 32 + R * math.cos(a1), 35 + R * math.sin(a1)
    s += f'<defs><linearGradient id="{p}a" x1="{x0:.2f}" y1="{y0:.2f}" x2="{x1:.2f}" y2="{y1:.2f}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{INK}" stop-opacity="0"/><stop offset=".6" stop-color="{INK}" stop-opacity=".55"/><stop offset="1" stop-color="{INK}" stop-opacity=".9"/></linearGradient></defs>'
    s += f'<path d="M{x0:.2f} {y0:.2f}A{R} {R} 0 0 0 {x1:.2f} {y1:.2f}" fill="none" stroke="url(#{p}a)" stroke-width="2.2" stroke-linecap="round"/>'
    s += f'<circle cx="{x1:.2f}" cy="{y1+1.2:.2f}" r="3.6" fill="{ACC}"/><circle cx="{x1-1.1:.2f}" cy="{y1:.2f}" r="1.1" fill="#fff" fill-opacity=".8"/>'
    return s


MARKS = {"A2 · Drop + thin undo hook": mark_hook, "A3 · Arc + last droplet coming home": mark_return, "C · Drop + trail coming home": mark_tail}


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    cols = []
    for name, fn in MARKS.items():
        cols.append(
            f"""<div class="col"><div class="pfp">{pfp_svg(fn, 360)}</div>
<div class="hdr"><svg width="28" height="28" viewBox="0 0 64 64">{fn(name[0].lower()+'h')}</svg><span>UNDO</span></div>
<div class="fav"><svg width="32" height="32" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="{BG}"/><g transform="translate(4 4) scale(.875)">{fn(name[0].lower()+'f')}</g></svg><svg width="16" height="16" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="{BG}"/><g transform="translate(4 4) scale(.875)">{fn(name[0].lower()+'s')}</g></svg></div>
<p>{name}</p></div>"""
        )
    html = f"""<html><head><style>
body{{margin:0;background:#0b0908;font-family:'Inter Tight','Inter',sans-serif;color:{INK};padding:40px}}
.row{{display:flex;gap:40px}} .col{{display:flex;flex-direction:column;gap:18px;align-items:flex-start}}
.pfp svg{{border-radius:50%;display:block}}
.hdr{{display:flex;align-items:center;gap:10px;font-weight:700;font-size:19px;letter-spacing:-.02em;background:#12100e;padding:14px 18px;border-radius:12px;border:1px solid rgba(255,236,214,.09)}}
.fav{{display:flex;gap:14px;align-items:center}} p{{margin:0;font-size:15px;color:#a39c93}}
</style></head><body><div class="row">{''.join(cols)}</div></body></html>"""
    (out / "logos.html").write_text(html)
    print("wrote", out / "logos.html")
