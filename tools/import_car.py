"""Put downloaded car bodies on the game's cars and write src/carmodels.js. Blender 5 or newer:
   blender -b --factory-startup --disable-autoexec --python tools/import_car.py -- folder [folder ...] [kind ...]
The folders hold the unpacked downloads (not in the repository). Without kinds every car is converted.
Only the body is taken: wheels, interior, lamps' behaviour and plates stay the game's."""
import base64, json, pathlib, re, struct, sys

import bmesh, bpy, mathutils, numpy as np

root = pathlib.Path(__file__).resolve().parent.parent
args = sys.argv[sys.argv.index("--") + 1:]
folders = [pathlib.Path(a) for a in args if pathlib.Path(a).is_dir()]
wanted = [a for a in args if not pathlib.Path(a).is_dir()]
BUDGET = 22000  # triangles of one body
# kind: (file, nose axis, up axis, base colour picture for one-material models)
CARS = {
    "e36": ("BMWe36.obj", "-y", "z", None),
    "e46": ("BMW_E46.obj", "-y", "z", "Standard_*Base_Color*"),
    "e60": ("E60 sketchfab.fbx", "-y", "z", None),
    "omega": ("Opel_Omega_(Mk2f)_(B)_sedan_1999.obj", "-z", "-y", None),
    "passat": ("PASSAT_OBJ.obj", "y", "z", None),
    "ponyche": ("9e528d02fb594880b6f241f668d63bc0.blend", "-y", "z", None),
    "sedan": ("kopeika_rig.fbx", "x", "z", "kopeika_Base_Color*"),
    # Exterior and tyres only, materials renamed (carpaint, glass, redglass, ...) from the 872k download.
    "superb": ("superb-kere.glb", "-x", "z", None),
    "vito": ("Sketchfab_2022_08_13_14_50_44.blend", "-y", "z", None),
}
# Materials with meaningless names, told apart from a coloured render.
NAMED = {"passat": {"_auto_2": "paint", "_auto_8": "glass", "_auto_15": "lamp", "_auto_5": "chrome", "_auto_11": "PLATE"}}
SKIP_OBJECT = r"^moteur|^chassis|shadow|^plane|girofar"  # interiors and engines go by their material
WHEEL_OBJECT = r"^tire_|^w_[fr][dp]$|^w[fr][lr]$|^roues$|:wheel|^wheel|^piece_[01]\.00\d$|^mesh[2-9]"  # measured, then left out
# First match wins. None drops the face.
MATERIALS = [(r"licen[cs]e|plate(?!let)", "PLATE"), (r"interior|seat|steer|engine|tire|tyre|pneu|\brim|llanta|jante|brake|brembo|disk|disc|girofar|shadow|lettering|badge|logo", None),
             (r"clearglass|lightglass|headlight|lumiere blanc", "lamp"), (r"redglass|rearlight|taillight|tailight|feu rouge|^feux", "red"),
             (r"orangeglass|amber|indicator|^light$|feu orange", "amber"), (r"^lights?$|lights|_light", "LIGHT"), (r"glass|window|vitre|verre", "glass"),
             (r"chrome|mirror|miroir|retro|exhaust|nickel|silver|alu", "chrome"), (r"carpaint|car_?paint|^paint|^coat|^body|carosserie|^caro|porte|color_b06", "paint"),
             (r"black|noir|plastic|rubber|cover|underside|chassis|grill", "trim")]

text = (root / "src/carbodies.js").read_text(encoding="utf-8")
bodies = json.loads(text[text.index("const carBodies = ") + 18:].rstrip().rstrip(";"))


def axis(name):
    v = np.zeros(3)
    v["xyz".index(name[-1])] = -1 if name[0] == "-" else 1
    return v


def find(name):
    hit = next((p for f in folders for p in f.rglob(name)), None)
    assert hit, f"{name} is not under {folders}"
    return hit


def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ext, p = path.suffix.lower(), str(path)
    if ext == ".blend": bpy.ops.wm.open_mainfile(filepath=p, use_scripts=False)
    elif ext == ".obj": bpy.ops.wm.obj_import(filepath=p)
    elif ext == ".glb": bpy.ops.import_scene.gltf(filepath=p)
    else: bpy.ops.import_scene.fbx(filepath=p)
    bpy.context.view_layer.update()


def colours(pattern, model, linear=False):
    """The base colour picture of a one-material model, as an array."""
    files = [p for f in folders for p in f.rglob(pattern) if p.suffix.lower() in (".png", ".jpg", ".jpeg")]
    assert files, f"no picture {pattern} beside {model.name}"
    img = bpy.data.images.load(str(files[0]))
    if linear:
        img.colorspace_settings.name = "Non-Color"
    w, h = img.size
    return np.array(img.pixels[:], np.float32).reshape(h, w, 4)


def read(kind):
    """All faces of the model in the game's frame (x right, y up, -z ahead): corners, part."""
    name, nose, top, picture = CARS[kind]
    path = find(name)
    load(path)
    f, u = axis(nose), axis(top)
    turn = np.array([np.cross(f, u), u, -f])
    pixels = colours(picture, path) if picture else None
    alpha = colours(picture.replace("Base_Color", "Opacity"), path, linear=True) if kind == "e46" else None
    deps = bpy.context.evaluated_depsgraph_get()
    corners, parts = [], []
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or re.search(SKIP_OBJECT, o.name, re.I) or not o.visible_get():
            continue
        me = o.evaluated_get(deps).to_mesh()
        me.calc_loop_triangles()
        n, t = len(me.vertices), len(me.loop_triangles)
        if not t:
            continue
        co = np.empty(n * 3)
        me.vertices.foreach_get("co", co)
        world = np.array(o.matrix_world)
        co = (co.reshape(n, 3) @ world[:3, :3].T + world[:3, 3]) @ turn.T
        tri = np.empty(t * 3, np.int32)
        me.loop_triangles.foreach_get("vertices", tri)
        corners.append(co[tri.reshape(t, 3)])
        slot = np.empty(t, np.int32)
        me.loop_triangles.foreach_get("material_index", slot)
        names = [s.material.name.split(":")[-1].lower() if s.material else "" for s in o.material_slots] or [""]
        found = [NAMED.get(kind, {}).get(m) or next((part for rx, part in MATERIALS if re.search(rx, m)), "paint" if picture else "trim") for m in names]
        mine = [found[min(i, len(found) - 1)] for i in slot]
        if pixels is not None and me.uv_layers:
            uv = np.empty(len(me.loops) * 2)
            me.uv_layers.active.data.foreach_get("uv", uv)
            loops = np.empty(t * 3, np.int32)
            me.loop_triangles.foreach_get("loops", loops)
            mid = uv.reshape(-1, 2)[loops.reshape(t, 3)].mean(1) % 1
            h, w = pixels.shape[:2]
            rgb = pixels[(mid[:, 1] * (h - 1)).astype(int), (mid[:, 0] * (w - 1)).astype(int), :3]
            if alpha is not None:
                ah, aw = alpha.shape[:2]
                pane = alpha[(mid[:, 1] * (ah - 1)).astype(int), (mid[:, 0] * (aw - 1)).astype(int), 0] < 0.88
            else:
                pane = np.zeros(t, dtype=bool)
            for i, part in enumerate(mine):
                if part == "paint":
                    r, g, b = rgb[i]
                    mine[i] = ("glass" if pane[i] else
                               "red" if r > 0.35 and g < r * 0.4 and b < r * 0.4 else
                               "amber" if r > 0.5 and 0.35 * r < g < 0.75 * r and b < 0.35 * r else
                               "trim" if (r + g + b) / 3 < 0.09 else "paint")
        parts += [None] * t if re.search(WHEEL_OBJECT, o.name, re.I) else mine
    return np.concatenate(corners), np.array(parts, dtype=object)


def fit(kind, tris, parts):
    """Scale by the wheelbase so that the game's wheels sit in the arches, then cut the model's own wheels out."""
    at = bodies[kind]["at"]
    pts = tris.reshape(-1, 3)
    low = pts[:, 1].min()
    length = np.ptp(pts[:, 2])
    feet = pts[pts[:, 1] < low + length * 0.004]  # the tyres are what touches the ground
    middle = (feet[:, 2].min() + feet[:, 2].max()) / 2
    front, rear = (np.median(feet[:, 2][side]) for side in (feet[:, 2] < middle, feet[:, 2] >= middle))
    scale = (at["axles"][1] - at["axles"][0]) / (rear - front)
    centre = (pts[:, 0].min() + pts[:, 0].max()) / 2
    tris = (tris - [centre, low, front]) * scale + [0, 0, at["axles"][0]]
    # A lower roof than the game's would let the interior and the driver through: stretch what is above the wheels.
    belt = at["wheel"] * 2
    painted = tris[parts == "paint"] if (parts == "paint").any() else tris
    top = float(np.percentile(painted[:, :, 1], 99.5))
    if belt < top < at["roof"]:
        y = tris[:, :, 1]
        tris[:, :, 1] = np.where(y > belt, belt + (y - belt) * (at["roof"] - belt) / (top - belt), y)
    mid = tris.mean(1)
    wheel = np.zeros(len(mid), bool)
    for z in at["axles"]:
        wheel |= (np.hypot(mid[:, 1] - at["wheel"], mid[:, 2] - z) < at["wheel"] * 1.08) & (np.abs(mid[:, 0]) > at["W"] * 0.55)
    keep = ~wheel & np.array([p is not None for p in parts])
    print("FIT", kind, "scale", round(float(scale), 4), "length", round(float(np.ptp(tris[:, :, 2])), 2), "game", round(2 * at["L"], 2),
          "width", round(float(np.ptp(tris[:, :, 0])), 2), "height", round(float(tris[:, :, 1].max()), 2), flush=True)
    return tris[keep], parts[keep]


def lights(kind, tris, parts):
    """Give every car head lamps, tail lamps, indicators and reversing lamps."""
    at = bodies[kind]["at"]
    mid = tris.mean(1)
    face = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    face /= np.linalg.norm(face, axis=1, keepdims=True) + 1e-12
    width = np.abs(tris[:, :, 0]).max()
    parts[(parts == "LIGHT") & (mid[:, 2] < 0)] = "lamp"
    parts[parts == "LIGHT"] = "red"
    for end, name in ((-1, "lamp"), (1, "red")):
        here = (parts == name) & (mid[:, 2] * end > 0)
        if here.sum() < 20:  # the download has no lamps of its own: paint them on the corners
            y = at["plates"][1 if end > 0 else 0][0] + (0.12 if end > 0 else 0.25)
            here = (np.isin(parts, ("paint", "trim", "chrome")) & (face[:, 2] * end > 0.45) & (mid[:, 2] * end > at["L"] - 0.5)
                    & (np.abs(mid[:, 0]) > width * 0.48) & (np.abs(mid[:, 0]) < width * 0.88) & (np.abs(mid[:, 1] - y) < 0.09))
            parts[here] = name
        if end > 0 and kind in ("e46", "passat"):
            # Cut stripes into the existing lamp surface instead of colouring whole
            # triangles by their midpoint. Keep the original housing and silhouette.
            return split_tail_lights(tris, parts, here, kind)
        if not here.any():
            print("NOLAMP", kind, name)
            continue
        x, y = np.abs(mid[here, 0]), mid[here, 1]
        x, y = (x - x.min()) / (np.ptp(x) + 1e-9), (y - y.min()) / (np.ptp(y) + 1e-9)
        mine = parts[here]
        if end < 0:
            mine[x > 0.82] = "amber"
        else:
            mine[(x > 0.6) & (y > 0.5)] = "amber"
            mine[(x < 0.45) & (y < 0.5)] = "white"
        parts[here] = mine
    return tris, parts


def split_tail_lights(tris, parts, housing, kind):
    bottom, middle, upper = (0.766, 0.804, 0.84) if kind == "e46" else (0.77, 0.81, 0.85)
    sections = [(-np.inf, bottom, "red"), (bottom, middle, "white"),
                (middle, upper, "amber"), (upper, np.inf, "red")]
    return slice_materials(tris, parts, housing, sections)


def slice_materials(tris, parts, selected, sections):
    """Split faces at colour boundaries instead of exposing triangle outlines."""
    def clip(poly, height, above):
        result = []
        for a, b in zip(poly, poly[1:] + poly[:1]):
            a_in, b_in = (a[1] >= height, b[1] >= height) if above else (a[1] <= height, b[1] <= height)
            if a_in:
                result.append(a)
            if a_in != b_in:
                result.append(a + (b - a) * ((height - a[1]) / (b[1] - a[1])))
        return result

    layers, names = [], []
    for tri in tris[selected]:
        for low, high, name in sections:
            poly = clip(clip(list(tri), low, True), high, False)
            for i in range(1, len(poly) - 1):
                face = [poly[0], poly[i], poly[i+1]]
                if np.linalg.norm(np.cross(face[1] - face[0], face[2] - face[0])) > 1e-8:
                    layers.append(face)
                    names.append(name)
    if not layers:
        return tris, parts
    return np.concatenate([tris[~selected], layers]), np.concatenate([parts[~selected], names])


def lighten(tris, budget, weld=0.002):
    """A mesh of one part with at most about `budget` triangles and honest normals."""
    me = bpy.data.meshes.new("m")
    me.from_pydata(tris.reshape(-1, 3).tolist(), [], np.arange(len(tris) * 3).reshape(-1, 3).tolist())
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=weld)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("m", me)
    bpy.context.scene.collection.objects.link(o)
    if len(me.polygons) > budget:
        o.modifiers.new("d", "DECIMATE").ratio = budget / len(me.polygons)
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    old = not hasattr(me, "set_sharp_from_angle")  # Blender 4.0
    if old:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.use_auto_smooth, me.auto_smooth_angle = True, 0.6
        me.calc_normals_split()
    else:
        me.set_sharp_from_angle(angle=0.6)
    me.calc_loop_triangles()
    normals = [loop.normal.copy() for loop in me.loops] if old else me.corner_normals
    keys, verts, idx = {}, [], []
    for tri in me.loop_triangles:
        for loop in tri.loops:
            p, n = me.vertices[me.loops[loop].vertex_index].co, normals[loop] if old else normals[loop].vector
            key = tuple(round(c * 8000) for c in p) + tuple(round(c * 120) for c in n)
            if key not in keys:
                keys[key] = len(verts)
                verts.append(key)
            idx.append(keys[key])
    return verts, idx


def pack(kind):
    tris, parts = read(kind)
    tris, parts = fit(kind, tris, parts)
    plate = tris[parts == "PLATE"].reshape(-1, 3)
    tris, parts = tris[parts != "PLATE"], parts[parts != "PLATE"]
    tris, parts = lights(kind, tris, parts)
    if kind == "e46":
        # The baked texture's shadows do not define trim. Give this bumper
        # and its lower side panels one clean edge at a fixed height.
        mid = tris.mean(1)
        bumper = (mid[:, 2] > 0.25) & (mid[:, 1] < 0.69) & np.isin(parts, ("paint", "trim"))
        tris, parts = slice_materials(tris, parts, bumper, [(-np.inf, 0.29, "trim"), (0.29, np.inf, "paint")])
    total = len(parts)
    budget = {"ponyche": 45000, "e60": 45000, "passat": 26000, "superb": 34000}.get(kind, BUDGET)  # these shells crumple if thinned further
    bpy.ops.wm.read_factory_settings(use_empty=True)
    out, every = {}, []
    for name in sorted(set(parts)):
        mine = tris[parts == name]
        # Small parts such as lamps keep their shape; the big skins give up the triangles.
        share = len(mine) if total <= budget or len(mine) < 600 else max(600, int(budget * len(mine) / total))
        verts, idx = lighten(mine, share, weld=0.0001 if kind in ("e46", "passat") and name in ("red", "white", "amber") else 0.002)
        for weld in () if name == "paint" else (0.008, 0.016):  # loose slivers stop the decimator, but welding dents paint
            if len(idx) // 3 > share * 1.3:
                verts, idx = lighten(mine, share, weld)
        while len(verts) > 65535:
            share //= 2
            verts, idx = lighten(mine, share)
        assert all(-32768 <= c <= 32767 for v in verts for c in v[:3]), f"{kind} {name}: further than 4 m from the middle"
        raw = b"".join(struct.pack("<3h", *v[:3]) for v in verts) + b"".join(struct.pack("<3b", *v[3:]) for v in verts)
        raw += b"\0" * (len(verts) % 2) + struct.pack(f"<{len(idx)}H", *idx)
        out[name] = [len(verts), len(idx), base64.b64encode(raw).decode()]
        every.append(np.array([v[:3] for v in verts]) / 8000)
    # Plates just outside the new skin, at the game's height (the rear one where the model had its own).
    at = dict(bodies[kind]["at"])
    skin = np.concatenate(every)
    back = plate[plate[:, 2] > 0] if len(plate) else plate
    rear_y = float((back[:, 1].min() + back[:, 1].max()) / 2) if len(back) else at["plates"][1][0]
    spot = []
    for end, y, old in ((-1, at["plates"][0][0], at["plates"][0][1]), (1, rear_y, at["plates"][1][1])):
        near = skin[(np.abs(skin[:, 0]) < 0.3) & (np.abs(skin[:, 1] - y) < 0.09) & (skin[:, 2] * end > 0)]
        spot.append([round(y, 3), round(float((near[:, 2] * end).max() + 0.01) * end, 3) if len(near) else old])
    at["plates"] = spot
    print("DONE", kind, {k: v[1] // 3 for k, v in out.items()}, "sum", sum(v[1] // 3 for v in out.values()), flush=True)
    return {"at": at, **out}


target = root / "src/carmodels.js"
made = {}
if target.exists():  # keep the cars that were not asked for again
    for line in target.read_text(encoding="utf-8").splitlines():
        hit = re.match(r"carBodies\.(\w+) = (.*);$", line)
        if hit:
            made[hit[1]] = json.loads(hit[2])
for kind in wanted or CARS:
    try:
        made[kind] = pack(kind)
    except Exception as ex:
        print("FAIL", kind, type(ex).__name__, str(ex)[:300], flush=True)
head = """// Downloaded car bodies. Generated by tools/import_car.py. Never edit by hand.
// Adaptations: body extraction, wheelbase fitting, material mapping and mesh reduction.
// BMW E36 M3 by Martin Trafas, CC BY 4.0: https://sketchfab.com/3d-models/bmw-e36-m3-762b90efd3dc413cb61c3e3c8097b8ac | https://creativecommons.org/licenses/by/4.0/
// Low Poly Car - BMW E46 1998 by ROH3D, CC BY 4.0: https://sketchfab.com/3d-models/low-poly-car-bmw-e46-1998-d9bfd8126e754164b48ded833c017bbf | https://creativecommons.org/licenses/by/4.0/
// BMW M5 e60 by stangaub, CC BY 4.0: https://sketchfab.com/3d-models/bmw-m5-e60-8e36837e02ea4b1c8f19fc45e7da53cb | https://creativecommons.org/licenses/by/4.0/
// Opel Omega B 1999 by Nieve5677, CC BY 4.0: https://sketchfab.com/3d-models/opel-omega-b-1999-40e57abf5e164ef6a5e5f1734417a219 | https://creativecommons.org/licenses/by/4.0/
// 2004 Volkswagen Passat 1.8T .OBJ by treyabanks, CC BY 4.0: https://sketchfab.com/3d-models/2004-volkswagen-passat-18t-obj-7831001635b248fa8c5df741e312f753 | https://creativecommons.org/licenses/by/4.0/
// (FREE) Porsche 911 Carrera 4S by Lionsharp Studios, CC BY-SA 4.0: https://sketchfab.com/3d-models/free-porsche-911-carrera-4s-d01b254483794de3819786d93e0e1ebf | https://creativecommons.org/licenses/by-sa/4.0/
// Skoda Superb 2024, Sketchfab Free Standard licence: https://sketchfab.com/3d-models/skoda-superb-2024-64561439289e46499a74f1b51aa8c13e
// VAZ 2101 by Javkal, CC BY 4.0: https://sketchfab.com/3d-models/vaz-2101-95d34f63b5b14e2197fd41383776e031 | https://creativecommons.org/licenses/by/4.0/
// Mercedes Vito Utility Car by solid3DDD, CC BY 4.0: https://sketchfab.com/3d-models/mercedes-vito-utility-car-fe704a2aa87a4921990d4973a6eef36d | https://creativecommons.org/licenses/by/4.0/
"""
target.write_text(head + "".join(f"carBodies.{k} = {json.dumps(v, separators=(',', ':'))};\n" for k, v in sorted(made.items())),
                  encoding="utf-8", newline="\n")
print("SIZE", target.stat().st_size, "CARS", sorted(made))
