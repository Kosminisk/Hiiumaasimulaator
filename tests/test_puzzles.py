"""Run after python3 tools/pack.py. Exercise every story puzzle and all 160 difficulty combinations."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


CHECK = """
() => {
    const kinds = ['ferry', 'mosaic', 'knit', 'net'];
    const coverage = new Set();
    const counts = Object.fromEntries(kinds.map(kind => [kind, 0]));
    let extra = 0;

    // Use real controls, including undo and some deliberately misplaced cargo.
    function solve(root, kind, level, round, finished) {
        const tools = root.querySelectorAll('.tools button');
        const hint = tools[kind === 'knit' ? 1 : 0];
        if (!hint) throw Error('Missing puzzle controls for ' + kind);
        if (kind === 'ferry') {
            const lanes = root.querySelectorAll('.lane');
            const before = root.querySelector('.board').textContent;
            lanes[0].click();
            lanes[lanes.length - 1].click();
            tools[1].click();
            if (root.querySelector('.board').textContent !== before) {
                throw Error('Cargo undo failed');
            }
            for (let i = 0; i < 40; ++i) lanes[(i * 3 + round) % lanes.length].click();
        }
        let steps = 0;
        while (!finished() && steps++ < 150) hint.click();
        if (!finished()) throw Error('Unsolved: ' + [kind, level, round]);
        coverage.add([kind, level, round].join('/'));
    }

    // playRound selects both the companion activity and the exact campaign seed.
    s.stage = 5;
    const p = progress();
    for (let task = 0; task < total; ++task) {
        const level = Math.floor(task / perPage);
        const job = logbook[level][4][task % perPage];
        for (let round = 0; round < rounds; ++round) {
            const kind = roundKind(job, round);
            if (!kinds.includes(kind)) continue;
            [s.x, s.y] = places[job[0]];
            p.task = task;
            p.round = round;
            playRound();
            solve(book, kind, level, round, () => !book.querySelector('#playfield'));
            if (p.task * rounds + p.round !== task * rounds + round + 1) {
                throw Error('Campaign did not advance once at ' + [task, round]);
            }
            ++counts[kind];
            leaveBook();
        }
    }

    // Fill the combinations not reached by the current story.
    const root = document.createElement('div');
    document.body.append(root);
    for (const kind of kinds) {
        for (let level = 0; level < chapters; ++level) {
            for (let round = 0; round < rounds; ++round) {
                if (coverage.has([kind, level, round].join('/'))) continue;
                let wins = 0;
                const end = puzzleGame({
                    kind, root, level, round, rand: roundRandom(level * perPage, round),
                    help() {}, report() {}, win() { ++wins; }
                });
                solve(root, kind, level, round, () => wins > 0);
                end();
                if (wins !== 1 || root.childElementCount) throw Error('Cleanup: ' + kind);
                ++extra;
            }
        }
    }
    root.remove();
    return {counts, extra, combinations: coverage.size};
}
"""


def main():
    html = (Path(__file__).resolve().parents[1] / "Hiiumaa.html").read_text(encoding="utf-8")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM"), args=["--disable-webgl"]
        )
        page = browser.new_page(viewport={"width": 960, "height": 627})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.set_content(html)
        result = page.evaluate(CHECK)
        assert not errors, errors
        assert result["combinations"] == 160, result
        assert all(result["counts"].values()), result
        print("OK", result)
        browser.close()


if __name__ == "__main__":
    main()
