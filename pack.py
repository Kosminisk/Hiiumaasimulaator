from pathlib import Path
def read(name):
    return Path(name).read_text(encoding="utf-8")
Path("Hiiumaa.html").write_text(read("game.html").replace("/* THREE */",read("three.min.js")+"\n/*\n"+read("THREE-LICENSE")+"\n*/").replace("/* WORLD */",read("world.js")).replace("/* LOOK */",read("look.js")).replace("/* TOWN */",read("town.js")).replace("/* CAR */",read("car.js")), encoding="utf-8")
