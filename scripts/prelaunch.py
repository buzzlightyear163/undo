"""Graphics for UNDO's two pre-launch X posts, in the site's style. No status badge: they go out before launch,
so they neither say Live nor "launching soon". Usage: python3 prelaunch.py <project dir>
Writes grafik/x/pre1-undo-button.png and grafik/x/pre2-one-percent.png (1600x900).
"""
import signal, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).parent))
import logo  # noqa: E402
from posts import BASE_CSS, ACC, INK, W, H, U, ratio_fn  # noqa: E402

root = Path(sys.argv[1])
dist, out = root / "dist", root / "grafik" / "x"
out.mkdir(parents=True, exist_ok=True)
(dist / "x").mkdir(exist_ok=True)


def brand():
    return f"""<div class="top"><div class="wm"><svg width="44" height="44" viewBox="0 0 64 64">{logo.mark_return('t')}</svg>UNDO</div><div></div></div>"""


def pre1(bg):
    return f"""<html><head><meta charset="utf-8"><style>{BASE_CSS}
.sh{{position:absolute;inset:0;background:linear-gradient(90deg,rgba(11,9,8,.94) 0%,rgba(11,9,8,.6) 44%,rgba(11,9,8,.05) 72%)}}
.h{{position:absolute;left:84px;bottom:120px}} .h h1{{font-size:132px}}
.h p{{font-size:30px;margin:30px 0 0;color:rgba(237,238,233,.76);max-width:760px;line-height:1.4}}
.keys{{display:flex;gap:12px;margin-bottom:38px}}
.key{{min-width:74px;height:74px;padding:0 20px;border-radius:16px;display:grid;place-items:center;font-family:'GM';font-size:26px;color:{INK};
  background:linear-gradient(180deg,#221e1a,#141210);border:1px solid rgba(255,236,214,.16);box-shadow:inset 0 -5px 0 rgba(0,0,0,.45),0 18px 40px -18px rgba(0,0,0,.8)}}
.key.acc{{color:#06120d;background:linear-gradient(180deg,#8af5d0,{ACC});border-color:rgba(108,240,194,.6)}}
</style></head><body><div class="bg" style="background-image:url('{bg}')"></div><div class="sh"></div><div class="grain"></div>
{brand()}
<div class="h"><div class="keys"><div class="key">Ctrl</div><div class="key acc">Z</div></div>
<h1>Every buy gets<br>an undo.</h1><p>Until it bonds, sell back for about what you paid, minus the fee.</p></div>
</body></html>"""


def pre2():
    # the UNDO curve, drawn to its own scale so the 1% is visible at all
    x0, x1, yb = 160, 1440, 640
    pts = " ".join(f"{x0 + (x1 - x0) * i / 200:.1f},{yb - (ratio_fn(U, i / 200) - 1) * 9000:.1f}" for i in range(201))
    y_end = yb - (ratio_fn(U, 1) - 1) * 9000
    return f"""<html><head><meta charset="utf-8"><style>{BASE_CSS}
.big{{position:absolute;left:84px;top:150px;display:flex;align-items:flex-end;gap:36px}}
.big b{{font-weight:640;font-size:240px;letter-spacing:-.06em;line-height:.8;color:{ACC}}}
.big span{{font-size:34px;line-height:1.25;color:rgba(237,238,233,.85);padding-bottom:14px;max-width:560px}}
svg text{{font-family:'GM'}} .ax{{fill:#a39c93;font-size:20px}}
.row{{position:absolute;left:84px;right:84px;bottom:70px;display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid rgba(255,236,214,.14)}}
.row div{{padding:24px 24px 0 0}} .row b{{display:block;font-size:30px;font-weight:620;letter-spacing:-.02em}} .row span{{display:block;margin-top:6px;font-size:20px;color:rgba(237,238,233,.68);line-height:1.35}}
</style></head><body><div class="haze" style="background:radial-gradient(ellipse at 60% 62%,rgba(138,120,102,.26),rgba(11,9,8,0) 62%)"></div><div class="grain"></div>
{brand()}
<div class="big"><b>1%</b><span>between the first buyer and the last buyer before bonding.</span></div>
<svg width="{W}" height="{H}" style="position:absolute;inset:0">
<line x1="{x0}" x2="{x1}" y1="{yb}" y2="{yb}" stroke="rgba(255,236,214,.12)" stroke-dasharray="4 8"/>
<polyline points="{pts}" fill="none" stroke="{ACC}" stroke-width="5" stroke-linecap="round"/>
<circle cx="{x0}" cy="{yb}" r="11" fill="{INK}"/><circle cx="{x1}" cy="{y_end:.1f}" r="11" fill="{ACC}"/>
<text x="{x0}" y="{yb+40}" class="ax">first buyer</text>
<text x="{x1}" y="{y_end-24:.1f}" text-anchor="end" class="ax" fill="{ACC}">last buyer before bonding: +1%</text>
</svg>
<div class="row">
<div><b>No rush</b><span>Buying at 90% costs under 1% more than at 1%.</span></div>
<div><b>Nothing to snipe</b><span>Being first buys you nothing.</span></div>
<div><b class="acc">About 3%</b><span>The most a buy can lose before bonding.</span></div>
</div>
</body></html>"""


srv = subprocess.Popen(["python3", "-m", "http.server", "4324", "-d", str(dist)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
HIDE = ".u-hdr,.u-hero-in,.u-hero-shade,.u-hero-media img,main>section:not(.u-hero),footer{display:none!important}.u-hero{height:100vh!important;min-height:0!important}.u-hero-canvas{animation:none!important}"
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": W, "height": H})
        # the splash mid-air, a different moment than the post-launch images
        pg.goto("http://127.0.0.1:4324/?freeze=1.9", wait_until="networkidle")
        pg.wait_for_selector("canvas[data-ready]")
        pg.add_style_tag(content=HIDE)
        pg.evaluate("dispatchEvent(new Event('resize'))")
        pg.wait_for_timeout(900)
        pg.screenshot(path=str(dist / "x" / "bg-splash.png"))
        for name, html in [("pre1-undo-button", pre1("bg-splash.png")), ("pre2-one-percent", pre2())]:
            (dist / "x" / f"{name}.html").write_text(html)
            pg.goto(f"http://127.0.0.1:4324/x/{name}.html", wait_until="networkidle")
            pg.wait_for_timeout(400)
            pg.screenshot(path=str(out / f"{name}.png"))
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
print("written")
