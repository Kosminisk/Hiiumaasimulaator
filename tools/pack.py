"""Pack the game sources into Hiiumaa.html. Add new script files to `scripts`."""
from pathlib import Path


root = Path(__file__).resolve().parents[1]


def read(name, folder="src"):
    return (root / folder / name).read_text(encoding="utf-8")


scripts = ["world.js", "sculpt.js", "sky.js", "look.js", "shore.js", "town.js", "atlas.js", "prison.js", "car.js", "fleet.js", "bodywork.js", "missions.js", "vehicle.js", "play.js", "action.js", "phone.js", "island.js", "scooter-model.js", "scooter.js", "hud.js", "maps.js", "voices.js", "voice.js",
           "story.js", "tables.js", "puzzles.js", "arcade.js", "journal.js", "traffic.js", "atmosphere.js", "settings.js"]
html = read("game.html")
html = html.replace("/* THREE */", read("three.min.js", "vendor") + "\n/*\n" + read("THREE-LICENSE", "vendor") + "\n*/")
html = html.replace("<!-- JOURNAL -->", read("journal.html"))
html = html.replace("<!-- SETTINGS -->", read("settings.html"))
html = html.replace("/* SCRIPTS */", "\n".join(map(read, scripts)))
(root / "Hiiumaa.html").write_bytes(html.encode("utf-8"))
