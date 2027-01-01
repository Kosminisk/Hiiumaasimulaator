"""Verify the optional WebGPU pass, including the WebGL fallback."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

game = Path(__file__).resolve().parents[1] / "Hiiumaa.html"
url = "http://localhost/Hiiumaa.html"

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        channel=None if os.getenv("CHROMIUM") else "chromium",
        executable_path=os.getenv("CHROMIUM"),
        args=["--enable-gpu", "--enable-unsafe-webgpu", "--disable-software-rasterizer"],
    )
    for disable_gpu in (True, False):
        page = browser.new_page(viewport={"width": 960, "height": 540})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/*", lambda route: route.fulfill(path=game, content_type="text/html; charset=utf-8")
                   if route.request.url == url else route.abort())
        page.add_init_script("""
            localStorage.hiiuSettings = JSON.stringify({opening:false, menu:false, quality:1, gpuLook:true});
        """)
        if disable_gpu:
            page.add_init_script("Object.defineProperty(navigator, 'gpu', {value:undefined});")
        page.goto(url, timeout=180000)
        page.wait_for_function("!!renderer && clock > 0", timeout=60000)
        if disable_gpu:
            assert page.evaluate("!document.querySelector('[data-webgpu-look]') && !!renderer")
        else:
            page.on("console", lambda message: print(message.text, flush=True) if message.type in ("warning", "error") else None)
            assert page.evaluate("!!navigator.gpu && !lite")
            page.wait_for_selector("[data-webgpu-look]:not([hidden])", timeout=30000)
            assert page.evaluate("""() => {
                const out=document.querySelector('[data-webgpu-look]');
                return out.width===renderer.domElement.width && out.height===renderer.domElement.height;
            }""")
            page.keyboard.press("m")
            page.wait_for_selector("[data-webgpu-look][hidden]", state="attached")
            page.keyboard.press("m")
            page.wait_for_selector("[data-webgpu-look]:not([hidden])", timeout=30000)
            page.evaluate("prefs.gpuLook=false")
            page.wait_for_selector("[data-webgpu-look][hidden]", state="attached")
        assert not errors, errors
        page.close()
    browser.close()
print("WebGPU pass, map visibility and WebGL fallback passed")
