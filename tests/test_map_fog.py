"""Check the map-fog switch, exploration, local saves and imported backups."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

game = Path(__file__).resolve().parents[1] / "Hiiumaa.html"
url = "http://localhost/Hiiumaa.html"
pictures = os.getenv("HIIU_TEST_PICTURES")
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--enable-unsafe-swiftshader"]) as browser:
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.route(url, lambda route: route.fulfill(path=game, content_type="text/html; charset=utf-8"))
        page.add_init_script("""if (!localStorage.hiiuSettings)
            localStorage.hiiuSettings = JSON.stringify({opening:false,menu:false,quality:2});
            requestAnimationFrame = () => 0;""")
        page.goto(url, timeout=120000)
        assert page.evaluate("!prefs.mapFog && s.explored.length === 0")
        assert page.evaluate("""() => {
            exploreMap();
            drawIsland();
            window.clearMap = canvas.toDataURL();
            return s.explored.length === 9;
        }""")
        if pictures:
            page.screenshot(path=str(Path(pictures) / "kaart-enne.png"))
        page.evaluate("openOptions()")
        page.get_by_role("button", name="Liides", exact=True).click()
        page.get_by_role("switch", name="Avastamata alade udu").click()
        page.locator("#options .resume").click()
        page.evaluate("drawIsland()")
        assert page.evaluate("prefs.mapFog && clearMap !== canvas.toDataURL()")
        if pictures:
            page.screenshot(path=str(Path(pictures) / "kaart-parast.png"))
        assert page.evaluate("""() => {
            satellite = true;
            drawIsland();
            const shaded = canvas.toDataURL();
            prefs.mapFog = false;
            drawIsland();
            prefs.mapFog = true;
            return shaded !== canvas.toDataURL();
        }""")
        cells = page.evaluate("""() => {
            s.x -= 350;
            exploreMap();
            save();
            return s.explored;
        }""")
        assert len(cells) == 18
        page.reload(timeout=120000)
        assert page.evaluate("prefs.mapFog && s.explored.length === 18")
        assert page.evaluate("driveSave(s).explored") == cells
        assert page.evaluate("driveSave({explored:[0,0,-1,'1',10000]}).explored") == [0]
        assert page.evaluate("readLocalState('{}').explored") == []
print("Map fog, local save and backup checks passed")
