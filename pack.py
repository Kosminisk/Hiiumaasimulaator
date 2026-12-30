from pathlib import Path
def read(name):
    return Path(name).read_text()
Path("Hiiumaa.html").write_text(read("game.html").replace("/* THREE */",read("three.min.js")+"\n/*\n"+read("THREE-LICENSE")+"\n*/").replace("/* WORLD */",read("world.js")))
