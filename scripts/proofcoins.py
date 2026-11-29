"""Four pfp candidates for UNDO's first proof launches, coded in the same glossy-drop language but each its own coin.
Usage: python3 proofcoins.py <out dir>
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
BG = "#0b0908"


def defs(p, tint):
    return f"""<defs>
<radialGradient id="{p}b" cx="50%" cy="50%" fx="42%" fy="38%" r="55%">
 <stop offset="0" stop-color="#14110f"/><stop offset=".58" stop-color="#1f1b18"/><stop offset=".82" stop-color="{tint}" stop-opacity=".55"/>
 <stop offset=".95" stop-color="#e6ddd0"/><stop offset="1" stop-color="#f7f1e8"/></radialGradient>
<radialGradient id="{p}c" cx="50%" cy="80%" r="36%"><stop offset="0" stop-color="{tint}" stop-opacity=".55"/><stop offset="1" stop-color="{tint}" stop-opacity="0"/></radialGradient>
<radialGradient id="{p}h" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fffcf6" stop-opacity=".95"/><stop offset="1" stop-color="#fffcf6" stop-opacity="0"/></radialGradient>
<radialGradient id="{p}bg" cx="50%" cy="48%" r="62%"><stop offset="0" stop-color="{tint}" stop-opacity=".22"/><stop offset=".45" stop-color="#3a2f26" stop-opacity=".35"/><stop offset="1" stop-color="{BG}" stop-opacity="0"/></radialGradient>
</defs>"""


def sphere(p, cx, cy, r):
    return (
        f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#{p}b)"/>'
        f'<circle cx="{cx}" cy="{cy}" r="{r*0.97:.2f}" fill="url(#{p}c)"/>'
        f'<ellipse cx="{cx-r*0.36:.2f}" cy="{cy-r*0.4:.2f}" rx="{r*0.26:.2f}" ry="{r*0.19:.2f}" fill="url(#{p}h)" transform="rotate(-28 {cx-r*0.36:.2f} {cy-r*0.4:.2f})"/>'
    )


def frame(p, tint, body):
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="800" height="800">{defs(p, tint)}
<rect width="100" height="100" fill="{BG}"/><rect width="100" height="100" fill="url(#{p}bg)"/>{body}</svg>"""


def remorse():
    p, tint = "r", "#8fc4ff"
    tear = "M50 13 C61 32 75 47 75 62 A25 25 0 0 1 25 62 C25 47 39 32 50 13 Z"
    body = f"""<path d="{tear}" fill="url(#{p}b)"/><path d="{tear}" fill="url(#{p}c)"/>
<ellipse cx="40" cy="48" rx="5" ry="3.6" fill="url(#{p}h)" transform="rotate(-30 40 48)"/>
<circle cx="42.5" cy="63" r="2.6" fill="#f2ece2"/><circle cx="57.5" cy="63" r="2.6" fill="#f2ece2"/>
<path d="M43.5 74 Q50 69.5 56.5 74" fill="none" stroke="#f2ece2" stroke-width="2.2" stroke-linecap="round"/>"""
    return frame(p, tint, body)


def first_drop():
    p, tint = "f", "#cfe3ee"
    rings = "".join(
        f'<ellipse cx="50" cy="76" rx="{rx}" ry="{rx*0.2:.2f}" fill="none" stroke="#e8dccb" stroke-opacity="{op}" stroke-width=".7"/>'
        for rx, op in [(8, 0.7), (15, 0.45), (23, 0.25), (31, 0.12)]
    )
    body = f"""<line x1="6" x2="94" y1="74" y2="74" stroke="#e8dccb" stroke-opacity=".25" stroke-width=".5"/>{rings}
{sphere(p, 50, 40, 17)}<circle cx="44" cy="64" r="1.6" fill="#e8dccb" fill-opacity=".6"/><circle cx="57" cy="66" r="1.1" fill="#e8dccb" fill-opacity=".5"/>"""
    return frame(p, tint, body)


def second_thoughts():
    p, tint = "s", "#b9a6ff"
    body = f"""{sphere(p, 44, 60, 21)}{sphere(p, 70, 33, 6)}{sphere(p, 79, 22, 3.8)}{sphere(p, 85, 14, 2.3)}"""
    return frame(p, tint, body)


def takebacks():
    p, tint = "t", "#ff9a7a"
    body = f"""<defs><linearGradient id="{p}g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#8a4433"/><stop offset=".5" stop-color="{tint}"/><stop offset="1" stop-color="#ffd9c9"/></linearGradient></defs>
<path d="M70 18 C88 30 92 56 78 74" fill="none" stroke="#e8dccb" stroke-opacity=".35" stroke-width="1" stroke-dasharray="2 3" stroke-linecap="round"/>
<path d="M78 74 l-0.5 -6 M78 74 l-5.6 -1.6" stroke="#e8dccb" stroke-opacity=".55" stroke-width="1" stroke-linecap="round"/>
<path d="M24 66 L44 34 L68 58" fill="none" stroke="url(#{p}g)" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M27 62 L44 36" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.2" stroke-linecap="round"/>"""
    return frame(p, tint, body)


COINS = [
    ("remorse", "Buyer's Remorse", "REMORSE", remorse),
    ("first-drop", "First Drop", "DROP", first_drop),
    ("second-thoughts", "Second Thoughts", "SECOND", second_thoughts),
    ("takebacks", "Takebacks", "TAKEBACKS", takebacks),
]

if __name__ == "__main__":
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 800, "height": 800})
        for slug, name, sym, fn in COINS:
            pg.set_content(f'<html><body style="margin:0;background:{BG}">{fn()}</body></html>')
            pg.wait_for_timeout(120)
            pg.screenshot(path=str(out / f"{slug}.png"))
        cards = "".join(
            f'<div class="c"><img src="file://{out}/{slug}.png"><b>{name}</b><span>${sym}</span></div>' for slug, name, sym, _ in COINS
        )
        pg.set_viewport_size({"width": 1360, "height": 420})
        pg.set_content(
            f"""<html><body style="margin:0;background:{BG};font-family:Inter,sans-serif;color:#edeee9;display:flex;gap:24px;padding:30px">
<style>.c{{display:flex;flex-direction:column;gap:8px}} img{{width:300px;height:300px;border-radius:50%}} b{{font-size:20px}} span{{font-family:monospace;color:#a39c93}}</style>{cards}</body></html>"""
        )
        pg.wait_for_timeout(300)
        pg.screenshot(path=str(out / "sheet.png"))
        b.close()
    print("ok")
