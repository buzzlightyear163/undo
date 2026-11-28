"""All UNDO graphics, made in code from the site's own hero scene and mark. No image generator.
Usage: python3 graphics.py <project dir>   (needs a build in <project>/dist)
Writes public/{hero.jpg,og.png,favicon.svg,mark-512.png,apple-touch-icon.png} and grafik/{pfp.png,banner.png,og.png}.
"""
import signal, subprocess, sys, time
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1])
pub, gfx, dist = root / "public", root / "grafik", root / "dist"
gfx.mkdir(exist_ok=True)
INK, ACC, BG = "#edeee9", "#6cf0c2", "#0b0908"

sys.path.insert(0, str(Path(__file__).parent))
import logo  # noqa: E402

glyph = logo.mark_return("g")

(pub / "favicon.svg").write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="{BG}"/><g transform="translate(3 3) scale(.906)">{logo.mark_return("f")}</g></svg>'
)

HIDE = ".u-hdr,.u-hero-in,.u-hero-shade,.u-hero-media img,main>section:not(.u-hero),footer{display:none!important}.u-hero{height:100vh!important;min-height:0!important}.u-hero-canvas{animation:none!important}"
TEXT_CSS = f"""
#ov{{position:fixed;inset:0;z-index:99;font-family:'Inter Tight Variable','Inter Tight','Inter',sans-serif;color:{INK};pointer-events:none}}
#ov .sh{{position:absolute;inset:0}}
#ov .w{{display:flex;align-items:center;gap:14px;font-weight:700;letter-spacing:-.02em}}
#ov h1{{margin:0;font-weight:640;line-height:.93;letter-spacing:-.048em}}
#ov p{{margin:0;color:rgba(237,238,233,.74)}}
#ov b{{color:{ACC};font-weight:600}}
#ov .live{{position:absolute;display:flex;align-items:center;gap:10px;border:1px solid rgba(255,236,214,.18);border-radius:99px;padding:9px 16px;background:rgba(11,9,8,.4)}}
#ov .live i{{width:9px;height:9px;border-radius:50%;background:{ACC};box-shadow:0 0 14px {ACC}}}
"""

srv = subprocess.Popen(["python3", "-m", "http.server", "4321", "-d", str(dist)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)


def scene(pg, vw, vh, t):
    pg.set_viewport_size({"width": vw, "height": vh})
    pg.goto(f"http://127.0.0.1:4321/?freeze={t}", wait_until="networkidle")
    pg.wait_for_selector("canvas[data-ready]")
    pg.add_style_tag(content=HIDE)
    pg.evaluate("dispatchEvent(new Event('resize'))")
    pg.wait_for_timeout(900)


def overlay(pg, html):
    pg.add_style_tag(content=TEXT_CSS)
    pg.evaluate("(h) => { const d=document.createElement('div'); d.id='ov'; d.innerHTML=h; document.body.appendChild(d); }", html)
    pg.wait_for_timeout(250)


try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])

        # Hero poster: the still drop the animation opens on, so nothing jumps when the canvas takes over.
        ctx = b.new_context(device_scale_factor=1.6)
        pg = ctx.new_page()
        scene(pg, 1600, 1000, 8.6)
        pg.screenshot(path="/tmp/hero.png")
        ctx.close()
        Image.open("/tmp/hero.png").convert("RGB").save(pub / "hero.jpg", quality=86, progressive=True)

        ctx = b.new_context(device_scale_factor=1)
        pg = ctx.new_page()

        # Share card: the splash in slow motion, headline on the dark side.
        scene(pg, 1200, 630, 1.9)
        overlay(
            pg,
            f"""<div class="sh" style="background:linear-gradient(90deg,rgba(11,9,8,.9) 0%,rgba(11,9,8,.5) 42%,rgba(11,9,8,0) 66%)"></div>
<div class="live" style="right:52px;top:48px;font-size:19px"><i></i>Live</div>
<div style="position:absolute;left:72px;bottom:72px">
<div class="w" style="font-size:30px;margin-bottom:40px"><svg width="40" height="40" viewBox="0 0 64 64">{glyph}</svg>UNDO</div>
<h1 style="font-size:96px">Undo any buy<br>until bonding.</h1>
<p style="font-size:26px;margin-top:26px">Worst case before bonding: <b>about −3%</b>. Not −89%.</p></div>""",
        )
        pg.screenshot(path=str(pub / "og.png"))
        pg.screenshot(path=str(gfx / "og.png"))

        # X banner 1500x500: the rewind (drops flying back in), no mark, bottom-left kept empty for the pfp.
        scene(pg, 1500, 500, 5.0)
        overlay(
            pg,
            """<div class="sh" style="background:linear-gradient(90deg,rgba(11,9,8,.85) 0%,rgba(11,9,8,.35) 40%,rgba(11,9,8,0) 62%)"></div>
<div style="position:absolute;left:92px;top:74px">
<h1 style="font-size:74px">Undo any buy<br>until bonding.</h1>
<p style="font-size:22px;margin-top:20px">Live on Raydium LaunchLab</p></div>""",
        )
        pg.screenshot(path=str(gfx / "banner.png"))

        # Icons and pfp from the mark, on the hero's warm haze.
        for name, size, out in [("mark-512.png", 512, pub), ("apple-touch-icon.png", 180, pub), ("pfp.png", 1000, gfx)]:
            pg.set_viewport_size({"width": size, "height": size})
            pg.set_content(f'<html><body style="margin:0;background:{BG};overflow:hidden">{logo.pfp_svg(logo.mark_return, size)}</body></html>')
            pg.wait_for_timeout(150)
            pg.screenshot(path=str(out / name))
        b.close()
finally:
    srv.send_signal(signal.SIGTERM)
print("graphics written")
