# Working on Hiiumaa simulaator

Two people work on this repo, one with Codex (ChatGPT) and one with Claude Code. Both agents follow this file. `CLAUDE.md` only imports it, so change rules here.

## Every task

1. Run `git fetch origin` and start a new branch from the latest `origin/main`. Codex uses `codex/<topic>`, Claude uses `claude/<topic>`. If your tool already gave you a branch, use that one.
2. If you can see GitHub, check the open pull requests. If one changes the same section of `Hiiumaa.html` (see the map below), tell your user before you start.
3. Do one thing per branch and keep the diff small. Leave unrelated code alone.
4. Run the test. If you can't run it, say so in the pull request.
5. Before you push again, merge the latest `origin/main` into your branch and rerun the test.
6. When your user wants a pull request, fill in the template. That is how the other person and their agent learn what changed.

## Never

- Push to `main`, or merge a pull request, unless your user tells you to.
- Push to the other agent's branch, force-push it, or delete it.
- Reformat, minify, re-indent or regenerate `Hiiumaa.html`. Edit only the lines you need.
- Commit `Hiiumaa.exe` with a game change. Git can't merge it. See "Windows EXE".
- Weaken `test_game.py` to make it pass.

## Merge conflicts

Read both sides and keep the intent of both. Never take a whole file from one side with "ours" or "theirs". Rerun the test afterwards. If the two changes truly contradict each other, ask your user.

## Map of Hiiumaa.html

The whole game is one file with no dependencies, and it must keep working offline. Search for these names, since line numbers move:

| Section | Look for |
|---|---|
| Coastline data (don't edit by hand) | `coast` |
| Drawing helpers | `box`, `dot`, `line`, `txt`, `at` |
| Places, characters and roads | `places`, `roads` |
| Map background | `pine`, `ctx=bg.getContext` up to `ctx=c` |
| Buildings and people | `horse`, `person`, `landmark` |
| Saved game and quest | `state`, `save`, `target`, `act` |
| Movement and pathfinding | `safe`, `go`, `update` |
| Player | `rider` |
| Side panel and main drawing | `draw` |
| Input | `window.onkeydown`, `canvas.onpointerdown` |

Easy to break:

- Code refers to `places` by index. Add new places at the end and never reorder them. The total of 10 is also written out in `draw` and in the test.
- Players have saved games in `localStorage.hiiu1`. New fields in `state` need a default, and the meaning of old fields must not change.
- The map scenery comes from the seeded `rnd()`. An extra `rnd()` call shifts everything drawn after it.
- Text the player sees is in Estonian.

## Test

```sh
python -m pip install playwright
python -m playwright install --with-deps chromium
python test_game.py
```

The test starts its own web server and plays the whole quest. If a browser is already installed, skip the second command and set `CHROMIUM` to its path. For visual changes, also look at the game in a browser.

## Windows EXE

`Hiiumaa.exe` contains a copy of `Hiiumaa.html`, so the committed EXE is out of date after a game change until it is rebuilt. GitHub Actions builds a fresh one for every pull request and for `main`; download it from the run's artifacts.

Update the committed EXE only when your user asks for a release: branch from the latest `main`, run `sh build.sh` (Zig 0.13.0), and commit only the EXE. Without Zig installed:

```sh
python -m pip install ziglang==0.13.0
ZIG="python -m ziglang" sh build.sh
```

## Review guidelines

Look first for a broken quest, broken saved games, changed `places` order, lost work from the other branch, and unrelated reformatting.
