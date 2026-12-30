"""Play all four arcade games at minimum and maximum difficulty in Chromium.

Run with python3 test_arcade.py. CHROMIUM optionally selects a browser executable.
Reported times use simulated frames and ideal inputs, not human play times.
"""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright


# Expose only what the player can observe. Inputs go through the actual event
# listeners, never through an assignment to gameplay state or a call to win().
OBSERVE = """
  window.observe = () => ({
    gateX, distance: bar - 145, speed,
    birdX: bird.x, birdY: bird.y + sin(time * 2.7 + bird.phase) * 25,
    casting, fish: {...shoal[score % shoal.length]}
  });
"""

PLAY = """
([kind, round, level]) => {
  let seed = 5, victories = 0, progress = '', instructions = '';
  let nextFrame = null;
  window.requestAnimationFrame = fn => { nextFrame = fn; return 1 };
  window.cancelAnimationFrame = () => { nextFrame = null };
  const root = document.querySelector('#field');
  arcadeGame({
    kind, round, level, root,
    help: text => instructions = text,
    report: text => progress = text,
    rand: () => (seed = seed * 16807 % 2147483647) / 2147483647,
    win: () => victories++
  });
  const canvas = root.querySelector('canvas');
  const pointer = (type, x, y) => canvas.dispatchEvent(
    new PointerEvent(type, {clientX: x, clientY: y})
  );
  let ms = 0;
  while (!victories && ms < 90000) {
    const view = observe();
    if (kind === 'boat') pointer('pointermove', view.gateX, 190);
    if (kind === 'photo') pointer('pointermove', view.birdX, view.birdY);
    if (kind === 'horse') {
      const remaining = view.distance / view.speed;
      if (remaining > .40 && remaining <= .46) {
        if (round === 0) pointer('pointerdown', 145, 190);
        else for (const type of ['keydown', 'keyup']) {
          window.dispatchEvent(new KeyboardEvent(type, {key: ' '}));
        }
      }
    }
    if (kind === 'fish' && !view.casting) {
      // Lead each fish by the approximate travel time of the hook.
      const f = view.fish;
      let x = f.x + f.v * f.dir * ((f.y - 95) / 180);
      if (x < 20) x = 40 - x;
      if (x > 740) x = 1480 - x;
      pointer('pointerdown', x, 190);
    }
    const tick = nextFrame;
    nextFrame = null;
    tick(ms);
    ms += 60;
  }
  const released = window.dispatchEvent(
    new KeyboardEvent('keydown', {key:'ArrowLeft', cancelable:true})
  );
  return {victories, progress, instructions, seconds:(ms - 60) / 1000,
          cleaned: released && !nextFrame && !root.querySelector('canvas')};
}
"""


def main():
    source = (Path(__file__).resolve().parents[1] / "src" / "arcade.js").read_text(encoding="utf-8")
    marker = "function tick(stamp)"
    assert source.count(marker) == 1, "Update the arcade observation hook"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
        page = browser.new_page(viewport={"width": 760, "height": 360})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_content('<style>body{margin:0}</style><div id="field"></div>')
        page.add_script_tag(content=source.replace(marker, OBSERVE + marker))
        for kind, base in (("boat", 17), ("horse", 17), ("photo", 14), ("fish", 20)):
            for stage, level, goal in ((0, 0, base), (3, 9, base + 4)):
                result = page.evaluate(PLAY, [kind, stage, level])
                assert not errors, errors
                assert result["instructions"], kind
                assert result["victories"] == 1, (kind, result)
                assert f" {goal} / {goal}" in result["progress"], (kind, result)
                assert result["cleaned"], (kind, result)
                print(kind, stage + 1, result["progress"], result["seconds"], "s")
        browser.close()


if __name__ == "__main__":
    main()
