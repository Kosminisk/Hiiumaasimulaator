# Working on Hiiumaa simulaator

Two people work on this repo with three agents: Codex (ChatGPT), Claude Code and Gemini (Jules). All agents follow this file. `CLAUDE.md` only imports it, so change rules here.

To avoid conflicts, Claude makes models, movement, looks and new systems, Codex handles bugs, the Windows program and releases, and Gemini adds tests, checks texts and reviews. Gemini changes files under `src/` only when its task names them.

## Every task

1. Run `git fetch origin` and start a new branch from the latest `origin/main`. Codex uses `codex/<topic>`, Claude uses `pleo-claude/<topic>`, Gemini uses `gemini/<topic>`. If your tool already gave you a branch, use that one.
2. If you can see GitHub, check the open pull requests. If one changes the same section (see "Where things are"), tell your user before you start.
3. Do one thing per branch and keep the diff small. Leave unrelated code alone.
4. Run the test. If you can't run it, say so in the pull request.
5. Update `README.md` when players will notice the change, and this file when files, names or rules change.
6. Before you push again, merge the latest `origin/main` into your branch and rerun the test.
7. When your user wants a pull request, fill in the template. That is how the other person and their agent learn what changed.

## Never

- Push to `main`, or merge a pull request, unless your user tells you to.
- Push to another agent's branch, force-push it, or delete it.
- Reformat, minify, re-indent or rewrite whole source files. Edit only the lines you need.
- Commit `Hiiumaa.exe` with a game change. Git can't merge it. See "Windows EXE".
- Weaken `test_game.py` to make it pass.

## Merge conflicts

Read both sides and keep the intent of both. Never take a whole file from one side with "ours" or "theirs". For a conflict in `Hiiumaa.html`, resolve the source files first, then run `python3 tools/pack.py`. Rerun the test afterwards. If the two changes truly contradict each other, ask your user.

## Files

Run commands from the repository root. Game sources below are under `src/`, tests under `tests/`, and scripts under `tools/`. Three.js, `WebView2Loader.dll` (Microsoft.Web.WebView2 1.0.4443.33 from NuGet) and their licences are in `vendor/`. Player instructions and screenshots live in `docs/`. The pictures in `README.md` are in `docs/pildid/`, taken in the game without the on-screen texts. Keep `launcher.zig` beside `Hiiumaa.html` at the root so Zig can embed the packed game.

| File | What it is |
|---|---|
| `wildlife.js`, `wildlife-model.js` | Road crossings, animated moose and deer, vehicle damage per plate and roadside repairs |
| `work.js`, `workbench.js`, `shoproom.js` | Mission task dialog, controls and Selver checkout scenery. Browser tests use `tests/solve_bench.js` |
| `settings.html`, `settings.js` | Pause menu, preferences, sound levels, graphics and steering. Device preferences live separately in localStorage.hiiuSettings |
| `opening.js` | Startup film, isolated from the mission intro and the game clock; original WebAudio sound when autoplay is allowed |
| `menu.html`, `menu.js` | Main menu after the startup film. The game clock starts when it closes. Tests turn it off with `menu:false` in `localStorage.hiiuSettings` |
| `game.html` | Source: data, rules, quest, input, 2D map |
| `view.js` | First-person view, mouse look, crouch and cockpit |
| `square.js`, `wardrobe.js` | Kärdla square, Samaaria fitting room and outfit ownership |
| `autoshop.js`, `bmw.js` | Dealer, owned cars and BMW bodies. Handling and the Opel and Volkswagen models are in `fleet.js` |
| `patrol.js`, `liida.js`, `signs.js` | Police models, school patrol and road-end signs |
| `saarelood.js`, `cargo.js`, `coastlife.js` | Stories 8 onward, 3D objectives, fishing and Pitsu |
| `scooter.js`, `scooter-model.js` | Kärdla shop, garage, handling, display camera and five scooter builds |
| `island.js` | Open world controls, roadside events, engine upgrades and album mode switch |
| `traffic.js` | Pedestrians, their greetings (`hellos`) and ferries |
| `atmosphere.js` | Island clock, weather and night lighting |
| `vehicle.js` | Surf wagon and Liis's driving mission, loaded after missions.js |
| `world.js` | Source: horse and rider, camera, race, graphics quality, 3D setup |
| `sky.js`, `shore.js` | Embedded CC0 sky panorama and scanned coastal rocks with two levels of detail |
| `look.js` | Source: height map, terrain, water, roads, trees, meadow, sky, post effects |
| `byways.js` | Gravel roads (`gravelRoads`), forest `tracks`, `fields`, bus stops, signposts, the ferry queue and Sääretirp. All boards share one picture |
| `town.js` | Source: buildings, Selver, people, the men who ask for money |
| `car.js` | Source: BMW E36 model, `driveCar` for two-wheelers, traffic, engine sound |
| `scale.js` | Source: size of the island. `WORLD_SCALE`, `worldAt(x, z)`, `widen`, `widePath`, `widerSave`. Packed before the coastline |
| `economy.js` | Source: all prices, wages and fines in `economy`, fuel, petrol stations (`stations`), crash damage, repairs, towing and the help menu on 9 (`aid`) |
| `drive.js` | Source: driving physics of cars. `carSpecs` holds power, weight, gears, brakes and grip per car, `tuning` the multipliers for workshop parts, `telemetry` the live values for sounds and dials, `getSurfaceAt(x, z)` the grip of the ground |
| `z3.js`, `z3-route.js` | Joonas’s BMW Z3, night route and Selver parking |
| `fleet.js` | Source: the other cars, scooters and motorcycles, and how the player sits on anything rideable |
| `sculpt.js` | Source: bodies of people and horses, made of capsules that melt into one skin |
| `action.js` | Source: jump, Selver shop, toy weapons, punching, special places, ramps, mission opening scenes |
| `community.js` | Offline Hiiumaa heaks phone feed, night scooter complaints and job reports |
| `phone.js` | Source: phone in the hand and its screen |
| `missions.js` | Source: story missions and side jobs. Data only |
| `body.js` | Source: walking on foot: momentum, camera-relative steering, feet planted on the ground, landing and falling |
| `pose.js` | Source: plays recorded movements on people: `playMove`, `movePose`, `blendPose`, `setPose` |
| `moves.js` | Generated by `python3 tools/make_moves.py` (needs numpy and access to `huggingface.co` and `us.aws.cdn.hf.co`). Never edit by hand |
| `play.js` | Source: walking, taking cars, police, mission logic, GPS, phone |
| `bodywork.js` | Source: car details shared by all cars: interior, driver, glass, panel gaps, alloy wheels |
| `atlas.js` | Source: villages, landmarks, airport, road numbers. Positions are real coordinates |
| `prison.js` | Source: the prison, serving time, bail and escape |
| `hud.js` | Source: screen texts and minimap |
| `maps.js` | Source: full-screen map: search, place cards, directions, satellite layer |
| `craft.js` | Source: aeroplane, parachute, motorboats, air mail and fishing nets |
| `ladder.js` | Source: ladder and gallery of Kõpu lighthouse: model, climbing, camera |
| `story.js`, `journal.js`, `journal.html` | Source: journal campaign, the main story after the first quest |
| `arcade.js`, `puzzles.js`, `tables.js` | Source: the 11 minigames |
| `voice.js` | Source: plays the character voices |
| `sounds.js` | Procedural driving effects on the effects mixer; indicator audio follows the existing roadside hazards |
| `voices.js` | Generated by `python3 tools/make_voices.py` (needs ffmpeg and access to `api.tartunlp.ai`; records only new lines). Never edit by hand |
| `pack.py` | Packs the files in its `scripts` list. Add new script files there |
| `three.min.js` | Three.js 0.160.0. Don't edit |
| `Hiiumaa.html` | Generated from the source files by `python3 tools/pack.py`. Never edit by hand |
| `Hiiumaa.exe` | Generated by `build.sh`. See "Windows EXE" |

After changing a source file, run `python3 tools/pack.py` and commit `Hiiumaa.html` with it. The game must keep working offline.

## Where things are

Search for these names, since line numbers move.

| In `game.html` | Look for |
|---|---|
| Coastline data (don't edit by hand) | `coast` |
| Drawing helpers | `box`, `dot`, `line`, `txt`, `at` |
| Places, characters and roads | `places`, `roads` |
| 2D map drawing | `pine`, `landmark`, `rider`, `draw` |
| Saved game and quest | `state`, `save`, `target`, `act` |
| Movement and pathfinding | `safe`, `go`, `update` |
| Input | `window.onkeydown`, `canvas.onpointerdown` |

| In `world.js` | Look for |
|---|---|
| Horse and player models | `horseModel`, `player`, `animatePlayer` |
| Crystals and boost | `collect`, `boost` |
| Clicks on the screen | `hudClick` |
| Graphics quality, setup, rendering | `quality`, `setupWorld`, `renderWorld` |
| Heltermaa sprint | `circuit`, `buildRace`, `raceUpdate` |

| In the other files | Look for |
|---|---|
| Height of the ground, distance to road or shore | `ground`, `roadGap`, `shoreGap` in `look.js` |
| Terrain, water, roads, trees, meadow | `makeTerrain`, `makeWater`, `makeRoads`, `makeTrees` (shapes in `treeModels`, needles in `leafAtlas`, `barkTexture`), `makeUnderPlants`, `makeMeadow` in `look.js` |
| Buildings and people | `supermarket`, `house`, `landmarkBuilding`, `person`, `beggars` in `town.js` |
| Cars | `e36`, `makeCars`, `placeCars`, `resetCars`, `driveCar`, `toggleCar` in `car.js`; `driveFourWheels` in `drive.js` |
| Police | `crime`, `updatePolice`, `busted`, `officerLook`, `officerLines` in `play.js` |
| Walking and running | `gait`, `walkHero` (steering), `strideHero` (legs, arms, hips) in `body.js`; `animateHero` picks between it, crouching and riding |
| The men outside Selver | `beggars`, `restBeggar`, `updatePeople` in `town.js`; `rest` says how one sits or sleeps while nobody is near |
| Blinking, talking, expressions and looking at the player | `liveFace`, `addLids`, `feel`, `moods` in `pose.js`. `feel(person, "glad")` (or `shock`, `angry`) shows a mood; call it every frame or give it a time. `updatePeople` calls it for everyone in `people`, `trafficTick` for walkers. Pass the speaker to `speak` or as `who` in `bubble`, and their mouth follows the voice |
| Looks of people | `heroLook` in `play.js`, `bodyGeo` in `sculpt.js`, `giverLooks` in `action.js` |
| Shop, weapons, places | `goods`, `gadgets`, `sights`, `clearSpot` in `action.js` |
| Missions | `storyDrives`, `sideDrives` in `missions.js`; `startDrive`, `updateMissions` in `play.js` |
| Journal campaign | `logbook` in `story.js`; `progress`, `mission`, `brief`, `validateAlbum` in `journal.js` |
| Screen | `hud`, `prompts` in `hud.js` |
| Island map | `paintMap`, `drawIsland`, `atlas`, `mapTap`, `directions`, `placePicture` in `maps.js` |
| Villages, landmarks | `villages`, `landmarks`, `makeVillages`, `plot` in `atlas.js` |
| Plane, boats, parachute | `craft`, `craftRules`, `flyPlane`, `sailBoat`, `glide`, `errand`, `makeCrafts` in `craft.js` |
| Kõpu ladder | `tower`, `makeLadder`, `climbLadder`, `ladderHero`, `ladderCamera` in `ladder.js`. Climbing is a `craft` of the kind `ladder` |
| Prison | `makePrison`, `sendToJail`, `jailKey`, `updatePrison` in `prison.js` |

All files are packed into one script, so they share one set of names. Search all of them before you add a new top-level name.

## Positions

The island is 2750 × 2225 m, 2.5 times the original map. Coastline, roads, places, villages and story steps are written in the original **map units**, and `scale.js` turns them into metres once at startup. After that every position in the game is in metres.

- Write a new position in map units and pass it through `worldAt(x, z)`, or `widen([x, z])` for an array in a list. Positions in `storyDrives` are widened for you.
- Kärdla and the airport have the same numbers in both systems.
- Each place keeps its own size. The circles in `scale.js` list these areas. Add a circle for a new place outside them, and build around `worldAt` of its centre with plain metres.
- Terrain comes in 56 m pieces from `showGround`. `ground`, `offRoad` and `shoreGap` work everywhere, with or without a piece.
- `s.map` is 2 in new saves. Older saves are moved once by `widerSave`.

## Adding things

Small steps are easiest to review. One mission, one building or one car per pull request is fine.

- **A story mission:** append to `storyDrives` in `saarelood.js`, after `missions.js` and `vehicle.js` have supplied the first seven. The comment at the top of the file lists every step option. Never reorder the list, because saved games store how many are done. The test plays every mission by itself, checks that each target can be reached, and checks the pay.
- **A side job:** add an entry to `sideDrives`, then a key for it in `phoneKey` and an icon in `phoneApps` in `phone.js`.
- **A building or person:** use `house` or `person` in `town.js`. Buildings need an entry in `obstacles`, or players walk through them. Keep moving people out of that static list. Use `walkPastPeople` for walking clearance and `traceAction` for posed body parts. School patrol, pupils, walkers and passengers stay outside the target list.
- **A road:** add it to the end of `mapRoads` in `game.html`, because crystals are numbered along the roads. Where it crosses shallow water, add its ends to the list above `dams`. The test checks that new roads are dry and free.
- **A forest track, field, bus stop or signpost:** add a row in `byways.js` in map units. Tracks are outside `roads`, so the GPS and the crystals leave them out. `onTrack(x, z)` is the distance to the closest one. `test_island.py` checks that tracks are dry and free.
- **A village or landmark:** add a row to `villages` or `landmarks` in `atlas.js` with x = (longitude - 22) * 1000 and z = (59.12 - latitude) * 1930 (map units). The map, the search and the name sign pick it up. `landmarks` are unpacked in order in `makeVillages`. Don't copy map data from other services.
- **A vehicle:** add a row to `fleetSpots` in `fleet.js` with its own number plate, or a new kind to `fleet`. A new four-wheeled kind also needs a row in `carSpecs`, in `economy.cars` and in the targets of `test_driving.py`. The test drives every kind and counts all vehicles.
- **A plane or boat:** give it a model that faces -z, a row in `craftRules` and an `addCraft` call in `makeCrafts`. `craft` is what the player steers and is never saved. While it is set, `update` calls `steerCraft` instead of walking, `craftKey` takes the keys, and `save` stores the last dry place. Use `insideFerry` for both directions of boat and ferry contact. Like story missions, active mail and net jobs continue after a police fine.
- **A shop item, weapon or special place:** add an entry to `goods`, `gadgets` or `sights` in `action.js`. Saved games store `sights` by index, so add new ones at the end. Positions go through `clearSpot`, which moves them off roads and buildings.
- **A person's look:** pass `coat`, `legs`, `hair`, `beard`, `top` (`jacket`, `tee`, `tank`, `print`), `shorts`, `long`, `slim` or `glasses`. Reuse colours where you can, because each new combination takes time to build at startup.
- **A recorded movement:** add a clip to `clips` in `tools/make_moves.py`, run it, then `playMove(person, "name", dt)` each frame. `person` returns what it needs, and `heroRig()` gives the same for the hero. `getUpBack` and `getUpFront` are ready for getting up after a fall. Keep the CMU credit at the top of `moves.js`.
- **A spoken line:** write it as `Name • text`, give new speakers a voice in `cast` in `make_voices.py`, run `python3 tools/make_voices.py`, then `python3 tools/pack.py`. Lines without a clip stay silent.
- **A setting:** add one row to `groups` in `settings.js` and read it as `prefs.id`. The comment above `sections` explains the fields and how to add a group.
- **Screen texts:** use the colours in `ui` and the fonts `uiFont` and `uiTitle`. `keycap`, `promptRow`, `title` and `goalCard` in `hud.js` draw the shared shapes, and `appIcons` in `phone.js` holds the phone icons.
- **A key:** taken are W A S D, Shift, E, B, G, M, R, X, T, C, Q, F, H, N, P, K, O, L, I, Y (weather), Z, Space, Tab, 1–4 and 9 (roadside help). J and V are for the journal and its activities. Escape and comma open settings during play.

## Agreed limits

- Weapons and fists stay playful: no blood, no injuries, and the officer Liida is never a target. Her character uses only her first name.
- Characters are original. Reference pictures give clothing and proportions, not a real person's or another game's face.

## Keeping it fast

- The same geometry many times over: use `InstancedMesh`, split into areas so that areas out of view are skipped.
- Merge the parts of a model with `compact`. Each material is one draw call.
- Tree models use `ownRandom`, and `makeTrees` sets `lookSeed` before planting. Keep both, or every tree on the island moves.
- Give far objects a cheaper version. Trees switch to flat pictures at 46 m, terrain has two detail levels, and grass only exists around the camera.
- Put anything expensive behind `lite`, which the Q key and slow computers turn on.
- Keep the CC0 panorama and coastal rocks embedded for offline play. Don't add downloaded models or pictures without checking the licence and the file size.

## Easy to break

- Code refers to `places` by index. Add new places at the end and never reorder them. The total of 10 is also written out in `draw`, `hud` and the test.
- Players have saved games in `localStorage.hiiu1`. New fields need a default, and the meaning of old fields must not change.
- Scenery comes from the seeded `rnd()`, shared by all files. An extra `rnd()` call shifts everything placed after it.
- A car or building placed on a mission spot blocks the path finder. `go` then refuses the trip.
- `validateAlbum` in `journal.js` copies only the fields it knows. Add a new saved field there or in `driveSave`, or restoring a backup loses it.
- The 2D fallback must work without WebGL. The test covers both modes.
- Text the player sees is in Estonian.

## Test

```sh
python -m pip install playwright
python -m playwright install --with-deps chromium
python3 tests/test_game.py
python3 tests/test_tour.py
python3 tests/test_driving.py
python3 tests/test_economy.py
python3 tests/test_island.py
```

The test starts its own web server and plays the quest in 3D and in 2D. It tests `Hiiumaa.html`, so run `python3 tools/pack.py` first. If a browser is already installed, skip the second command and set `CHROMIUM` to its path. After a change to the campaign or minigames, also run `test_puzzles.py`, `test_arcade.py` and `test_campaign.py`. For visual changes, also look at the game in a browser.

## Automatic game releases

The publishing jobs use the stable GitHub repository ID so transfers do not disable them. For a tagged release add Estonian notes under `docs/releases/vX.Y.Z.md`, test and build the game, then push the matching version tag when authorized. `release.yml` verifies that the EXE embeds the HTML before attaching both, the bundled WebView2 licence, SHA256SUMS.txt and Hiiumaa-vX.Y.Z.zip. The ZIP contains the downloads and their checksums. The separate checksum file also covers the ZIP. Existing releases (including drafts) only receive missing files. Run `python tests/test_release_workflow.py` to test publishing offline with Bash, jq and sha256sum.

The owner enabled automatic publishing in `.github/workflows/check.yml` for `maidla63/Hiiumaasimulaator`. Keep work in draft until ready. After the read-only game tests, the separate publish job can push the tested merge and an EXE-only commit to main for same-repository, non-draft game PRs by Kosminisk, nfinity2 and maidla63. It also checks the EXE on main pushes. Workflow, launcher and other out-of-scope changes need manual review. If the branch or base moves, rerun checks on an up-to-date PR. Do not force-push.

## Windows EXE

`launcher.rc` embeds the launcher icon from `hiiumaa.ico`; it does not change in-game graphics.

`Hiiumaa.exe` contains a copy of `Hiiumaa.html`, so the committed EXE is out of date after a game change until it is rebuilt. GitHub Actions builds a fresh one for every pull request and for `main`; download it from the run's artifacts.

`launcher-version.rc` supplies the Windows file and product details. Before a new `vX.Y.Z` tag, update both `HIU_VERSION_NUM` (`X,Y,Z,0`) and `HIU_VERSION_TEXT` (`"X.Y.Z"`), rebuild, and verify the version in the EXE's Windows Properties → Details.

Update the committed EXE only when your user asks for a release: branch from the latest `main`, run `sh tools/build.sh` (Zig 0.13.0), and commit only the EXE. Without Zig installed:

```sh
python -m pip install ziglang==0.13.0
ZIG="python -m ziglang" sh tools/build.sh
```

After building the versioned EXE, run `ISCC.exe tools\installer.iss` on Windows with Inno Setup 6. The optional per-user installer in `dist/Hiiumaa-Setup.exe` inherits the EXE version. Keep generated installers out of Git. Run `tests\test_installer.ps1` with ISCC on PATH to compile and check the version without installing. On a disposable Windows account, check the Start shortcut, both desktop shortcut choices and that uninstall keeps the shared WebView profile unless deletion is confirmed.

## Review guidelines

Look first for a broken quest, broken saved games, changed `places` order, lost work from the other branch, and unrelated reformatting.
