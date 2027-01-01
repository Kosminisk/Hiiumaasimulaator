"""Verify wallet inputs, confiscation protection and persistence."""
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
        assert page.evaluate("s.savings === 0 && readLocalState('{}').savings === 0")
        assert page.evaluate("""() => {
            s.money = 350;
            phone = phoneWallet = true;
            phoneSlide = 1;
            phoneKey("1");
            const { x, y } = phoneFrame();
            phoneClick(x + 28, y + 425);
            phoneClick(x + 28, y + 471);
            return s.money === 250 && s.savings === 100;
        }""")
        if pictures:
            page.evaluate("renderWorld(0)")
            page.screenshot(path=str(Path(pictures) / "rahakott-saastud.png"))
        assert page.evaluate("""() => {
            s.purse = s.money;
            s.money = 999999;
            phoneKey("1");
            phoneKey("2");
            if (s.savings !== 100 || s.money !== 999999 || s.purse !== 250) return false;
            s.money = s.purse;
            delete s.purse;
            stars = 2;
            busted();
            return s.savings === 100 && s.money === 250 - economy.fines[1] && s.jail > 0;
        }""")
        page.reload(timeout=120000)
        assert page.evaluate("s.savings === 100 && driveSave(s).savings === 100")
        assert page.evaluate("driveSave({savings:-1}).savings === 0")
        assert page.evaluate("""() => {
            const saved = driveSave({money:300, savings:100, bmws:["e92"]});
            const again = driveSave(saved);
            return saved.money === 28300 && again.money === 28300 && again.savings === 100;
        }""")
        assert page.evaluate("""() => {
            phone = phoneWallet = true;
            phoneKey("2");
            phoneKey("2");
            return s.savings === 0 && s.money === 350 - economy.fines[1];
        }""")
print("Savings, arrest, local save and backup checks passed")
