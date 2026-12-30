from pathlib import Path


def read(name):
    return Path(name).read_text(encoding="utf-8")


scripts = ["story.js", "tables.js", "puzzles.js", "arcade.js", "journal.js"]
html = read("game.html").replace("/* THREE */", read("three.min.js") + "\n/*\n" + read("THREE-LICENSE") + "\n*/")
html = html.replace("/* WORLD */", read("world.js"))
html = html.replace("<!-- JOURNAL -->", read("journal.html"))
html = html.replace("/* CAMPAIGN */", "\n".join(map(read, scripts)))
Path("Hiiumaa.html").write_text(html, encoding="utf-8")
