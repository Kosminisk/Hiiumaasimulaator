"""Check the stretched island: dry roads and places, old saves, routes and ground pieces."""
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
old_save = {"x": 210, "y": 398, "stage": 5, "money": 77, "distance": 100, "best": 41, "story": 3, "gems": [10, 11],
            "carAt": [488, 452, 1.5], "spots": [1], "foot": True}
check = """() => {
    const stop = (...text) => { throw Error(text.join(' ')) }
    const near = (a, b, d = .01) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= d
    // The save was written on the small map. It moves once, and only once.
    if (s.map !== 2 || s.money !== 77 || s.story !== 3 || s.gems.join() !== '10,11' || s.best || s.distance !== 100 * WORLD_SCALE) stop('Old save')
    if (!near([s.x, s.y], worldAt(210, 398), 25) || !near(s.carAt, worldAt(488, 452))) stop('Old position', s.x, s.y, s.carAt)
    if (!JSON.parse(localStorage.hiiu1backup)) stop('No backup of the old save')
    save(); const again = readLocalState(localStorage.hiiu1)
    if (!near([again.x, again.y], [s.x, s.y]) || !near(again.carAt, s.carAt)) stop('Moved twice')
    // Kärdla stays where it was and every place keeps its size.
    if (!near(worldAt(754, 258), [754, 258], 0) || !near(worldAt(829, 246), [829, 246], 0)) stop('Kärdla moved')
    for (const [x, z] of [[210, 391], [985, 490], [602, 787], [81, 350]]) {
        const a = worldAt(x, z), b = worldAt(x + 9, z - 7)
        if (!near([b[0] - a[0], b[1] - a[1]], [9, -7])) stop('Place stretched', x, z)
    }
    const dry = (name, x, z) => { if (!dryGround(x, z)) stop(name, 'is in the sea') }
    for (const [x, z, name] of places) dry(name, x, z)
    for (const [name, x, z] of villages) dry(name, x, z)
    for (const one of [...landmarks, ...sights, ...stations]) dry(one.name, ...one.at)
    for (const story of storyDrives) for (const step of story.steps) if (Array.isArray(step.to)) dry(story.title, ...step.to)
    for (const road of roads) for (const [x, z] of road) if (ground(x, z) < SEA + .05) stop('Wet road', x, z)
    if (tokens.length !== 146) stop('Crystals are numbered along the roads', tokens.length)
    // The way across the whole island is found quickly.
    ;[s.x, s.y] = [754, 270]
    let slow = 0
    for (const i of [4, 5, 6, 7, 8]) { const t = performance.now(); findRoute(...places[i]); slow = Math.max(slow, performance.now() - t); if (!route.length) stop('No way to', places[i][2]) }
    route = []
    if (slow > 300) stop('Slow route', slow)
    // Ground pieces follow the player and give their buffers back.
    const before = renderer.info.memory.geometries, main = roads[0]
    let most = 0
    for (let k = 0; k < 3; k++) for (const [x, z] of main) {
        showGround(x, z, 125, 470)
        const here = chunks.filter(c => Math.hypot(c.x - x, c.z - z) < 125)
        if (here.some(c => !c.fine?.visible)) stop('Hole in the ground', x, z)
        if (chunks.some(c => c.fine?.visible && c.coarse?.visible)) stop('Ground drawn twice')
        most = Math.max(most, chunks.filter(c => c.fine || c.coarse).length)
    }
    if (most > 420) stop('Too much ground in memory', most)
    return {length: Math.round(segments.reduce((n, one) => n + one[4], 0)), slow: Math.round(slow), most}
}"""

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM"), args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 640, "height": 400})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("if(!localStorage.hiiu1){localStorage.hiiuSettings=JSON.stringify({opening:false,menu:false,quality:2});"
                         "localStorage.hiiu1=" + json.dumps(json.dumps(old_save)) + "}")
    page.goto((root / "Hiiumaa.html").as_uri(), timeout=120000)
    page.wait_for_function("typeof scene !== 'undefined' && !!scene", timeout=120000)
    result = page.evaluate(check)
    assert not errors, errors
    browser.close()
print(f"{result['length']} m of road, slowest route {result['slow']} ms, at most {result['most']} pieces of ground, island ok")
