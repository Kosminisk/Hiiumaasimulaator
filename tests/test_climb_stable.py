"""Check Space climbing over the low wooden rail by the Käina stable."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


if __name__ == "__main__":
    html = (Path(__file__).resolve().parents[1] / "Hiiumaa.html").read_bytes()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                                     args=["--enable-unsafe-swiftshader"])
        page = browser.new_page()
        page.route("**/Hiiumaa.html", lambda route: route.fulfill(
            content_type="text/html; charset=utf-8", body=html))
        page.add_init_script("""window.requestAnimationFrame = () => 0;
            localStorage.hiiuSettings = JSON.stringify({opening:false,menu:false,quality:2});""")
        page.goto("http://localhost/Hiiumaa.html", timeout=120000)
        fence = page.evaluate("""() => {
            const [x, z] = places[3];
            return obstacles.find(([a, b, w, d]) =>
                Math.abs(a-x)<35 && b===z-1 && w===4.27 && d===.1);
        }""")
        assert fence, "Missing Käina stable fence"
        x, z, _, depth = fence
        for side in (-1, 1):
            page.evaluate("""([x,z,side]) => {
                Object.assign(s,{foot:true,ride:false,car:false,scooter:false,x,y:z});
                yaw=side > 0 ? 0 : Math.PI;
                hop=hopSpeed=0;
            }""", [x, z + side * (depth + .35), side])
            page.keyboard.press("Space")
            assert page.evaluate("heroFall?.phase === 'climb'"), (fence, side)
            page.evaluate("stepHeroFall(.91)")
            assert page.evaluate("""([z,side]) =>
                !heroFall && (s.y-z)*side<0 && heroFallClear(s.x,s.y)""", [z, side])
        browser.close()
    print("Both faces of the stable fence are climbable")
