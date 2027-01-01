"""Exercise the packed settings and WebView message boundary without a Discord account."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                 args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""window.requestAnimationFrame=()=>0;
        localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2});
        window.sent=[];
        window.fakeHost={
          postMessage: value => sent.push(value),
          addEventListener: (_,callback)=>window.deliver=callback
        }""")
    page.route("http://localhost/game", lambda r: r.fulfill(
        path=root/"Hiiumaa.html", content_type="text/html; charset=utf-8"))
    page.goto("http://localhost/game", timeout=300000)
    assert not page.locator(".discord").count()
    page.evaluate("setupDiscord(fakeHost)")
    assert page.evaluate("sent") == ["hiiumaa.discord.off"], errors
    page.evaluate("openOptions()")
    toggle = page.locator("#options .discord input")
    assert not toggle.is_checked()
    if os.getenv("RPC_PHOTOS"):
        page.locator(".discord").evaluate("el=>el.style.display='none'")
        page.screenshot(path=root/"docs/pildid/discord-enne.jpg")
        page.locator(".discord").evaluate("el=>el.style.display=''")
    page.evaluate("s.foot=true")
    toggle.check()
    assert page.evaluate("sent.slice(-2)") == ["hiiumaa.discord.walk", "hiiumaa.discord.status"]
    page.evaluate("deliver({data:'discord.ready'})")
    assert "Ühendatud" in page.locator(".discord").inner_text()
    if os.getenv("RPC_PHOTOS"):
        page.screenshot(path=root/"docs/pildid/discord-parast.jpg")
    page.evaluate("mapOpen=true")
    page.wait_for_function("sent.includes('hiiumaa.discord.map')", polling=100)
    toggle.uncheck()
    page.evaluate("deliver({data:'discord.ready'})")
    assert "Väljas" in page.locator(".discord").inner_text()
    assert page.evaluate("sent.at(-1)") == "hiiumaa.discord.off"
    assert page.evaluate("localStorage.hiiumaaDiscord") == "off"
    assert not errors, errors
    browser.close()
