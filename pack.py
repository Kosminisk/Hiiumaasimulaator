"""Pack the game sources into Hiiumaa.html. Add new script files to `scripts`."""
from pathlib import Path


def read(name):
    return Path(name).read_text(encoding="utf-8")


scripts = ["world.js", "sculpt.js", "look.js", "town.js", "car.js", "fleet.js", "missions.js", "vehicle.js", "play.js", "action.js", "phone.js", "island.js", "scooter-model.js", "scooter.js", "hud.js", "voices.js", "voice.js",
           "story.js", "tables.js", "puzzles.js", "arcade.js", "journal.js", "traffic.js", "atmosphere.js"]
html = read("game.html")
html = html.replace("/* THREE */", read("three.min.js") + "\n/*\n" + read("THREE-LICENSE") + "\n*/")
html = html.replace("<!-- JOURNAL -->", read("journal.html"))
html = html.replace("/* SCRIPTS */", "\n".join(map(read, scripts)))
Path("Hiiumaa.html").write_text(html, encoding="utf-8")
