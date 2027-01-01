"""Village shops buy what is picked, the sauna skips to morning, and both survive a backup."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


game = Path(__file__).resolve().parents[1] / "Hiiumaa.html"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1000, "height": 650})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false});
        requestAnimationFrame=()=>0;""")
    page.goto(game.as_uri(), timeout=200000)
    assert page.evaluate("""() => {
        if (!renderer) return false;
        const stand = (at) => Object.assign(s, {x: at[0], y: at[1], foot: true, car: false, ride: false, scooter: false});
        const check = (ok, what) => { if (!ok) throw Error(what); };
        check(activitySpots.filter((o) => o.kind === "pood").length === 4, "shops");
        check(activitySpots.filter((o) => o.kind === "saun").length === 2, "saunas");
        check(bushes.length >= 24, "bushes " + bushes.length);
        // Every door and bush can be reached on foot.
        for (const one of [...activitySpots, ...bushes]) check(!blocked(...one.at) && dryGround(...one.at), "blocked " + one.name);
        stand(bushes[0].at); s.money = 100;
        check(activityKey() && s.basket === 1, "pick");
        check(!activityKey(), "a picked patch is empty");
        const shop = activitySpots.find((o) => o.kind === "pood");
        stand(shop.at);
        check(activityKey() && s.basket === 0 && s.money === 100 + economy.forage, "sell");
        check(activityKey() && s.money === 104 - economy.coffee && boost > clock, "coffee");
        stand(activitySpots.find((o) => o.kind === "saun").at);
        check(activityKey() && Math.abs(islandHour() - 8) < .02 && s.money === 101 - economy.sauna, "sauna");
        s.money = 0; check(activityKey() && s.money === 0, "no money, no sauna");
        const kept = forageSave({basket: 5, picked: {3: 100, x: 1}});
        check(kept.basket === 5 && kept.picked[3] === 100 && !("x" in kept.picked), "backup");
        check(forageSave({basket: 99}).basket === 0 && driveSave({basket: 2}).basket === 2, "backup limits");
        return true;
    }""")
    assert not errors, errors
    browser.close()
    print("OK: village shops, saunas, berries and mushrooms")
