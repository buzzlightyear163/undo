"""Graphics for UNDO's three post-launch X posts, made in code in the site's style. No image generator.
Usage: python3 posts.py <project dir>   (needs a production build in <project>/dist)
Writes grafik/x/post1-numbers.png, post2-undo-box.png, post3-curves.png (1600x900).
"""
import math, signal, subprocess, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).parent))
import logo  # noqa: E402

root = Path(sys.argv[1] if len(sys.argv) > 1 else "/home/claude/undo")
dist, out = root / "dist", root / "grafik" / "x"
out.mkdir(parents=True, exist_ok=True)
(dist / "x").mkdir(exist_ok=True)
assets = {p.name for p in (dist / "assets").iterdir()}
INTER = next(a for a in assets if a.startswith("inter-tight-latin-wght"))
MONO = next(a for a in assets if a.startswith("geist-mono-latin-wght"))
INK, ACC, BG = "#edeee9", "#6cf0c2", "#0b0908"
W, H = 1600, 900

# ---- the UNDO curve, same math as shared/curve.ts --------------------------------------------
N = 1e9
def curve(raise_sol, run):
    r = math.sqrt(run)
    pool = N / (1 + r)
    sold = N - pool
    vA = sold * sold / (sold - pool)
    vB = raise_sol * pool / (sold - pool)
    return dict(vA=vA, vB=vB, sold=sold, run=run)
U = curve(85, 1.01)
S = dict(curve(85, 410.83 / 27.96))
FEE = 0.01

def buy_tokens(c, fill, sol):
    k = c["vA"] * c["vB"]
    A = c["vA"] - fill * c["sold"]
    return A - k / (k / A + sol * (1 - FEE))

def worst(c, fill, sol):
    t = buy_tokens(c, fill, sol)
    k = c["vA"] * c["vB"]
    back = (k / (c["vA"] - t) - c["vB"]) * (1 - FEE)
    return 1 - back / sol

def ratio_fn(c, f):
    return (c["vA"] / (c["vA"] - f * c["sold"])) ** 2

ex_tokens = buy_tokens(U, 0.62, 1.0)
back_now = (1 - FEE) ** 2
w90u, w90s = worst(U, 0.9, 1), worst(S, 0.9, 1)

BASE_CSS = f"""
@font-face{{font-family:'IT';src:url('../assets/{INTER}') format('woff2');font-weight:100 900}}
@font-face{{font-family:'GM';src:url('../assets/{MONO}') format('woff2');font-weight:100 900}}
*{{box-sizing:border-box}} html,body{{margin:0;width:{W}px;height:{H}px;overflow:hidden;background:{BG};color:{INK};font-family:'IT',sans-serif;-webkit-font-smoothing:antialiased}}
.bg{{position:absolute;inset:0;background-size:cover;background-position:center}}
.haze{{position:absolute;inset:0;background:radial-gradient(ellipse at 68% 42%,rgba(138,120,102,.38),rgba(70,57,46,.18) 35%,rgba(11,9,8,0) 70%)}}
.grain{{position:absolute;inset:0;opacity:.06;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}}
.top{{position:absolute;left:84px;right:84px;top:64px;display:flex;justify-content:space-between;align-items:center}}
.wm{{display:flex;align-items:center;gap:14px;font-weight:700;font-size:30px;letter-spacing:-.02em}}
.live{{display:flex;align-items:center;gap:10px;font-size:20px;border:1px solid rgba(255,236,214,.18);border-radius:99px;padding:10px 18px;background:rgba(11,9,8,.45)}}
.live i{{width:9px;height:9px;border-radius:50%;background:{ACC};box-shadow:0 0 14px {ACC}}}
h1{{margin:0;font-weight:640;letter-spacing:-.045em;line-height:.95}}
.mono{{font-family:'GM',monospace}}
.acc{{color:{ACC}}} .dim{{color:#a39c93}} .fine{{color:#6f685f}}
"""

def top():
    return f"""<div class="top"><div class="wm"><svg width="44" height="44" viewBox="0 0 64 64">{logo.mark_return('t')}</svg>UNDO</div><div class="live"><i></i>Live</div></div>"""

# ---- post 1: the numbers ----------------------------------------------------------------------
def post1(bg):
    return f"""<html><head><meta charset="utf-8"><style>{BASE_CSS}
.sh{{position:absolute;inset:0;background:linear-gradient(90deg,rgba(11,9,8,.92) 0%,rgba(11,9,8,.62) 46%,rgba(11,9,8,.1) 75%),linear-gradient(180deg,rgba(11,9,8,0) 50%,rgba(11,9,8,.95) 88%)}}
.h{{position:absolute;left:84px;top:200px}} .h h1{{font-size:118px}}
.h p{{font-size:28px;margin:26px 0 0;color:rgba(237,238,233,.75);max-width:760px;line-height:1.4}}
.stats{{position:absolute;left:84px;right:84px;bottom:76px;display:grid;grid-template-columns:1fr 1fr 1fr;border-top:1px solid rgba(255,236,214,.14)}}
.st{{padding:26px 28px 0 0}} .st b{{display:block;font-weight:620;font-size:64px;letter-spacing:-.035em}} .st span{{display:block;margin-top:8px;font-size:22px;color:rgba(237,238,233,.72);line-height:1.35}}
.foot{{position:absolute;right:84px;bottom:30px;font-size:17px}}
</style></head><body><div class="bg" style="background-image:url('{bg}')"></div><div class="sh"></div><div class="grain"></div>
{top()}
<div class="h"><h1>Undo any buy<br>until bonding.</h1><p>Every coin starts on a near-flat curve. Sell back for about what you paid, any time before it bonds.</p></div>
<div class="stats">
<div class="st"><b class="acc">-1.99%</b><span>Buy and sell<br>straight back</span></div>
<div class="st"><b class="acc">-{w90u*100:.1f}%</b><span>Bought at 90%,<br>everyone else sold first</span></div>
<div class="st"><b class="dim">-{w90s*100:.0f}%</b><span>The same buy on a<br>standard LaunchLab curve</span></div>
</div>
<div class="foot fine">Fees are always charged. Undo ends at bonding.</div>
</body></html>"""

# ---- post 2: the undo box, as on a coin page ---------------------------------------------------
def post2():
    tk = f"{ex_tokens:,.0f}"
    return f"""<html><head><meta charset="utf-8"><style>{BASE_CSS}
.h{{position:absolute;left:84px;top:210px;width:640px}} .h h1{{font-size:76px}}
.h p{{font-size:26px;margin:28px 0 0;color:rgba(237,238,233,.74);line-height:1.45}}
.h ol{{margin:34px 0 0;padding:0;list-style:none;display:grid;gap:16px;font-size:23px;color:rgba(237,238,233,.86)}}
.h ol li{{display:flex;gap:14px;align-items:baseline}} .h ol li b{{font-family:'GM';font-size:16px;color:{ACC};font-weight:500}}
.card{{position:absolute;right:96px;top:150px;width:600px;border-radius:28px;background:linear-gradient(180deg,#171411,#100e0c);border:1px solid rgba(255,236,214,.12);box-shadow:0 60px 120px -40px rgba(0,0,0,.85),0 0 0 1px rgba(0,0,0,.4);padding:30px}}
.coin{{display:flex;align-items:center;gap:16px;margin-bottom:22px}} .ava{{width:56px;height:56px;border-radius:16px;background:radial-gradient(circle at 30% 25%,#b89a7a,#2a2018 85%);display:grid;place-items:center;font-weight:700;font-size:22px}}
.coin b{{font-size:26px;font-weight:620;letter-spacing:-.02em}} .coin span{{font-family:'GM';font-size:16px;color:#a39c93;display:block}}
.tag{{margin-left:auto;font-size:15px;color:{ACC};border:1px solid rgba(108,240,194,.3);background:rgba(108,240,194,.1);border-radius:99px;padding:6px 12px}}
.seg{{display:flex;padding:5px;border-radius:99px;background:{BG};border:1px solid rgba(255,236,214,.08)}} .seg div{{flex:1;text-align:center;padding:10px 0;border-radius:99px;font-size:17px;color:rgba(237,238,233,.7)}} .seg .on{{background:#1f1b17;color:{INK}}}
.now{{margin-top:20px;padding:22px;border-radius:18px;background:{BG};border:1px solid rgba(255,236,214,.08)}}
.now .k{{font-size:16px;color:#a39c93}} .now .big{{font-size:56px;font-weight:620;letter-spacing:-.03em;color:{ACC};margin:6px 0 8px}} .now p{{margin:0;font-size:17px;color:#a39c93;line-height:1.5}} .now p b{{color:{INK};font-weight:600}}
.btn{{margin-top:18px;height:62px;border-radius:99px;background:{ACC};color:#06120d;font-weight:650;font-size:21px;display:grid;place-items:center}}
.rev{{margin-top:16px;padding:18px;border-radius:16px;border:1px solid rgba(108,240,194,.3);background:rgba(108,240,194,.08);font-size:17px;line-height:1.5;color:rgba(237,238,233,.8)}} .rev b{{color:{INK}}}
.ex{{position:absolute;right:96px;bottom:44px;font-size:16px}}
</style></head><body><div class="haze"></div><div class="grain"></div>
{top()}
<div class="h"><h1>Every coin page opens with one number.</h1><p>What undoing your buy costs right now, read from the live pool.</p>
<ol><li><b>01</b>See the undo cost before you buy</li><li><b>02</b>Connect, and it shows exactly what you'd lose</li><li><b>03</b>Undo shows the SOL you get, then you sign</li></ol></div>
<div class="card">
<div class="coin"><div class="ava">C</div><div><b>Paper Crane</b><span>$CRANE</span></div><div class="tag">Undo open</div></div>
<div class="seg"><div class="on">Undo</div><div>Buy</div></div>
<div class="now"><div class="k">Undo cost right now</div><div class="big">-0.0199 SOL</div>
<p>Your {tk} $CRANE sell back for <b>{back_now:.4f} SOL</b> now. You put in 1.0000 SOL on this curve, so an undo now costs you 1.99%.</p></div>
<div class="btn">Undo · get {back_now:.3f} SOL</div>
<div class="rev">You sell <b>{tk} $CRANE</b> back to the curve and get <b>{back_now:.4f} SOL</b>, never less than {back_now*0.99:.4f}. The 1% fee is already taken.</div>
</div>
<div class="ex fine">Example coin. Works until the coin bonds; the fee is always charged.</div>
</body></html>"""

# ---- post 3: the two curves ---------------------------------------------------------------------
def post3():
    # price relative to the opening price, over the share of the curve sold
    def ratio(c, f):
        return (c["vA"] / (c["vA"] - f * c["sold"])) ** 2
    x0, x1, y0, y1 = 760, 1510, 760, 190  # plot box
    ymax = 15.5
    def X(f): return x0 + (x1 - x0) * f
    def Y(v): return y0 - (y0 - y1) * (v - 1) / (ymax - 1)
    std = " ".join(f"{X(i/200):.1f},{Y(ratio(S, i/200)):.1f}" for i in range(201))
    und = " ".join(f"{X(i/200):.1f},{Y(ratio(U, i/200)):.1f}" for i in range(201))
    s90 = ratio(S, 0.9)
    grid = "".join(f'<line x1="{x0}" x2="{x1}" y1="{Y(v):.1f}" y2="{Y(v):.1f}" stroke="rgba(255,236,214,.06)"/><text x="{x0-16}" y="{Y(v)+6:.1f}" text-anchor="end" class="ax">{v}x</text>' for v in [1, 5, 10, 15])
    return f"""<html><head><meta charset="utf-8"><style>{BASE_CSS}
.h{{position:absolute;left:84px;top:230px;width:620px}} .h h1{{font-size:64px}}
.h p{{font-size:25px;margin:28px 0 0;color:rgba(237,238,233,.74);line-height:1.45}}
.res{{margin-top:40px;display:grid;gap:18px}} .res div{{display:flex;align-items:baseline;gap:18px}} .res b{{font-weight:620;font-size:54px;letter-spacing:-.035em;width:190px}} .res span{{font-size:21px;color:rgba(237,238,233,.75)}}
svg.c text{{font-family:'GM'}} .ax{{fill:#6f685f;font-size:15px}} .lb{{font-size:17px}}
.foot{{position:absolute;left:84px;bottom:44px;font-size:16px}}
</style></head><body><div class="haze" style="background:radial-gradient(ellipse at 75% 55%,rgba(138,120,102,.22),rgba(11,9,8,0) 60%)"></div><div class="grain"></div>
{top()}
<div class="h"><h1>A flat curve can't<br>take much from you.</h1><p>Buy at 90% of the way to bonding. Then everyone else sells first.</p>
<div class="res"><div><b class="acc">-{w90u*100:.1f}%</b><span>on UNDO</span></div><div><b class="dim">-{w90s*100:.0f}%</b><span>on a standard LaunchLab curve</span></div></div></div>
<svg class="c" width="{W}" height="{H}" style="position:absolute;inset:0">
{grid}
<line x1="{x0}" x2="{x1}" y1="{y0}" y2="{y0}" stroke="rgba(255,236,214,.18)"/>
<text x="{x0}" y="{y0+34}" class="ax">0%</text><text x="{x1}" y="{y0+34}" text-anchor="end" class="ax">bonding</text>
<text x="{(x0+x1)/2}" y="{y0+34}" text-anchor="middle" class="ax">share of the curve sold</text>
<text x="{x0-16}" y="{y1-26}" text-anchor="end" class="ax">price vs first buyer</text>
<polyline points="{std}" fill="none" stroke="#a39c93" stroke-width="3" stroke-linecap="round"/>
<polyline points="{und}" fill="none" stroke="{ACC}" stroke-width="5" stroke-linecap="round"/>
<circle cx="{X(0.9):.1f}" cy="{Y(s90):.1f}" r="9" fill="#a39c93"/><circle cx="{X(0.9):.1f}" cy="{Y(ratio(U,0.9)):.1f}" r="10" fill="{ACC}"/>
<line x1="{X(0.9):.1f}" x2="{X(0.9):.1f}" y1="{Y(s90)+14:.1f}" y2="{y0-6}" stroke="rgba(163,156,147,.5)" stroke-dasharray="5 6"/>
<text x="{X(0.9)-16:.1f}" y="{Y(s90)-4:.1f}" text-anchor="end" class="lb" fill="#a39c93">standard: you pay {s90:.1f}x the opening price</text>
<text x="{X(0.9)-16:.1f}" y="{Y(ratio(U,0.9))-22:.1f}" text-anchor="end" class="lb" fill="{ACC}">UNDO: you pay 1.009x</text>
<text x="{x1}" y="{Y(ratio(S,1))-16:.1f}" text-anchor="end" class="lb" fill="#a39c93">14.7x</text>
</svg>
<div class="foot fine">Constant-product curves as LaunchLab runs them. Losses include a 1% fee in and out.</div>
</body></html>"""

def main():
    srv = subprocess.Popen(["python3", "-m", "http.server", "4323", "-d", str(dist)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    HIDE = ".u-hdr,.u-hero-in,.u-hero-shade,.u-hero-media img,main>section:not(.u-hero),footer{display:none!important}.u-hero{height:100vh!important;min-height:0!important}.u-hero-canvas{animation:none!important}"
    try:
        with sync_playwright() as p:
            b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
            pg = b.new_page(viewport={"width": W, "height": H})
            # background for post 1: the rewind, drops flying back in
            pg.goto("http://127.0.0.1:4323/?freeze=5.0", wait_until="networkidle")
            pg.wait_for_selector("canvas[data-ready]")
            pg.add_style_tag(content=HIDE)
            pg.evaluate("dispatchEvent(new Event('resize'))")
            pg.wait_for_timeout(900)
            pg.screenshot(path=str(dist / "x" / "bg-rewind.png"))
            for name, html in [("post1-numbers", post1("bg-rewind.png")), ("post2-undo-box", post2()), ("post3-curves", post3())]:
                (dist / "x" / f"{name}.html").write_text(html)
                pg.goto(f"http://127.0.0.1:4323/x/{name}.html", wait_until="networkidle")
                pg.wait_for_timeout(400)
                pg.screenshot(path=str(out / f"{name}.png"))
            b.close()
    finally:
        srv.send_signal(signal.SIGTERM)
    print("posts written:", sorted(x.name for x in out.iterdir()))


if __name__ == "__main__":
    main()
