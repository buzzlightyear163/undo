"""Pfp candidates for UNDO's first proof launch: serious instrument-style marks, no faces.
Usage: python3 proofcoins.py <out dir>
"""
import base64
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
BG = "#0b0908"
INK = "#edeee9"
SEA = "#6cf0c2"


def base(p, haze):
    grid = "".join(
        f'<line x1="{i}" x2="{i}" y1="0" y2="100" /><line y1="{i}" y2="{i}" x1="0" x2="100" />' for i in range(10, 100, 10)
    )
    return f"""<defs>
<radialGradient id="{p}hz" cx="50%" cy="{haze}%" r="60%"><stop offset="0" stop-color="{SEA}" stop-opacity=".16"/><stop offset=".5" stop-color="#3a2f26" stop-opacity=".3"/><stop offset="1" stop-color="{BG}" stop-opacity="0"/></radialGradient>
<radialGradient id="{p}gm" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".75" stop-color="{BG}" stop-opacity=".2"/><stop offset="1" stop-color="{BG}"/></radialGradient>
<radialGradient id="{p}bub" cx="42%" cy="34%" r="70%"><stop offset="0" stop-color="#eafff7"/><stop offset=".35" stop-color="{SEA}"/><stop offset="1" stop-color="#1f6f58"/></radialGradient>
<filter id="{p}bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="{p}bs" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".8"/></filter>
</defs>
<rect width="100" height="100" fill="{BG}"/><rect width="100" height="100" fill="url(#{p}hz)"/>
<g stroke="{INK}" stroke-opacity=".045" stroke-width=".25">{grid}</g>
<rect width="100" height="100" fill="url(#{p}gm)"/>"""


def level():
    """A spirit-level vial: the bubble sits dead centre. Price stays level until bonding."""
    p = "l"
    ticks = "".join(
        f'<line x1="{x}" x2="{x}" y1="71" y2="{74 if x == 50 else 72.6}" stroke="{INK}" stroke-opacity="{.55 if x == 50 else .22}" stroke-width=".5"/>'
        for x in range(20, 81, 5)
    )
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="800" height="800">{base(p, 50)}
<defs>
<linearGradient id="{p}gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a322b"/><stop offset=".18" stop-color="#16120f"/><stop offset=".55" stop-color="#0f0c0a"/><stop offset=".86" stop-color="#1d1915"/><stop offset="1" stop-color="#4a4038"/></linearGradient>
<linearGradient id="{p}rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f1e8" stop-opacity=".95"/><stop offset=".5" stop-color="#8f877d" stop-opacity=".35"/><stop offset="1" stop-color="#d9cfc2" stop-opacity=".75"/></linearGradient>
<linearGradient id="{p}hl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".25" stop-color="#fff" stop-opacity=".55"/><stop offset=".75" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>
<ellipse cx="50" cy="64" rx="34" ry="3" fill="{SEA}" fill-opacity=".12" filter="url(#{p}bl)"/>
<rect x="11" y="39" width="78" height="22" rx="11" fill="url(#{p}gl)" stroke="url(#{p}rim)" stroke-width=".8"/>
<rect x="13" y="41" width="74" height="18" rx="9" fill="{SEA}" fill-opacity=".06"/>
<rect x="19" y="41.4" width="62" height="1.6" rx=".8" fill="url(#{p}hl)"/>
<ellipse cx="50" cy="50" rx="11" ry="7" fill="{SEA}" fill-opacity=".35" filter="url(#{p}bl)"/>
<ellipse cx="50" cy="50" rx="8.6" ry="5.4" fill="url(#{p}bub)"/>
<ellipse cx="47" cy="47.6" rx="3.4" ry="1.15" fill="#fff" fill-opacity=".9" filter="url(#{p}bs)"/>
<line x1="39.5" x2="39.5" y1="40.5" y2="59.5" stroke="{INK}" stroke-opacity=".6" stroke-width=".6"/>
<line x1="60.5" x2="60.5" y1="40.5" y2="59.5" stroke="{INK}" stroke-opacity=".6" stroke-width=".6"/>
{ticks}</svg>"""


def capped():
    """Price falls, hits a hard limit and stops. The dashed line is where a standard curve keeps falling."""
    p = "c"
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="800" height="800">{base(p, 66)}
<defs>
<linearGradient id="{p}ln" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{INK}" stop-opacity=".12"/><stop offset=".6" stop-color="{INK}" stop-opacity=".85"/><stop offset="1" stop-color="{INK}"/></linearGradient>
<linearGradient id="{p}cap" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{SEA}" stop-opacity="0"/><stop offset=".18" stop-color="{SEA}"/><stop offset=".82" stop-color="{SEA}"/><stop offset="1" stop-color="{SEA}" stop-opacity="0"/></linearGradient>
</defs>
<path d="M57 66 C62 74 66 84 72 96" fill="none" stroke="{INK}" stroke-opacity=".2" stroke-width="1.1" stroke-dasharray="1.6 2.2" stroke-linecap="round"/>
<rect x="14" y="63.5" width="72" height="5" rx="2.5" fill="{SEA}" fill-opacity=".45" filter="url(#{p}bl)"/>
<rect x="8" y="65.2" width="84" height="1.6" rx=".8" fill="url(#{p}cap)"/>
<path d="M14 22 C24 24 31 34 38 45 S50 62 57 64.4" fill="none" stroke="url(#{p}ln)" stroke-width="2.6" stroke-linecap="round"/>
<circle cx="58" cy="64.6" r="5.5" fill="{SEA}" fill-opacity=".35" filter="url(#{p}bl)"/>
<circle cx="58" cy="64.6" r="3.4" fill="url(#{p}bub)"/>
<ellipse cx="56.9" cy="63.4" rx="1.3" ry=".7" fill="#fff" fill-opacity=".9"/>
</svg>"""


COINS = [
    ("level", "Level", "LEVEL", level),
    ("capped", "Capped", "CAPPED", capped),
]

if __name__ == "__main__":
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 800, "height": 800})
        for slug, name, sym, fn in COINS:
            pg.set_content(f'<html><head><meta charset="utf-8"></head><body style="margin:0;background:{BG}">{fn()}</body></html>')
            pg.wait_for_timeout(150)
            pg.screenshot(path=str(out / f"{slug}.png"))
        def uri(slug):
            return "data:image/png;base64," + base64.b64encode((out / f"{slug}.png").read_bytes()).decode()

        cards = "".join(
            f'<div class="c"><img src="{uri(slug)}"><div class="s"><img class="m" src="{uri(slug)}"><img class="t" src="{uri(slug)}"></div><b>{name}</b><span>${sym}</span></div>'
            for slug, name, sym, _ in COINS
        )
        pg.set_viewport_size({"width": 820, "height": 520})
        pg.set_content(
            f"""<html><head><meta charset="utf-8"></head><body style="margin:0;background:{BG};font-family:Inter,sans-serif;color:{INK};display:flex;gap:40px;padding:36px">
<style>.c{{display:flex;flex-direction:column;gap:10px}} .c>img{{width:340px;height:340px;border-radius:50%}} .s{{display:flex;gap:12px;align-items:center}}
.m{{width:48px;height:48px;border-radius:50%}} .t{{width:28px;height:28px;border-radius:50%}} b{{font-size:22px}} span{{font-family:monospace;color:#a39c93}}</style>{cards}</body></html>"""
        )
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(out / "sheet.png"))
        b.close()
    print("ok")
