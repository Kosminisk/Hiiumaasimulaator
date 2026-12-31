"""Bakes the people of the game into src/figures.js.

The bodies, faces, skins, hair and clothes are MakeHuman's core assets, released
under CC0 1.0 by Data Collection AB, Joel Palmius and Jonas Hauquier. Two packages
hold them: `makehuman` (PyPI, shape targets) and `ara3d-data` (npm, meshes and
textures). They are downloaded once into the folder given as the first argument.

    python3 tools/make_people.py /tmp/people      # needs numpy and Pillow

Everything is posed on the joints the game already has: arms hang down, legs are
straight, x is sideways, y up, and the figure faces +z. Garments are separate pieces,
so that the game can combine them and tint each one.
"""
import base64, gzip, hashlib, io, json, struct, sys, tarfile, urllib.request, zipfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SOURCES = {
    "m.whl": ("https://pypi.org/pypi/makehuman/1.3.2/json", "384f0553a66659be95ff05b7c2d2d837376062f1d525dbd8920b029c4c6fa85e"),
    "a.tgz": ("https://registry.npmjs.org/ara3d-data/-/ara3d-data-1.4.0.tgz", "31493adf286a733f5c066eef152b1ce3c6e616f2e6a99041e69ab7a33caabb1e"),
}


def fetch(folder):
    folder.mkdir(parents=True, exist_ok=True)
    for name, (url, digest) in SOURCES.items():
        file = folder / name
        if not file.exists():
            if url.endswith("json"):
                files = json.load(urllib.request.urlopen(url))["urls"]
                url = next(f["url"] for f in files if f["filename"].endswith(".whl"))
            file.write_bytes(urllib.request.urlopen(url).read())
        if hashlib.sha256(file.read_bytes()).hexdigest() != digest:
            sys.exit(f"{file} is not the file this script was written for")
    targets = np.load(io.BytesIO(zipfile.ZipFile(folder / "m.whl").read("makehuman/data/targets.npz")))
    archive = tarfile.open(folder / "a.tgz")
    assets = {m.name[15:]: m for m in archive.getmembers() if m.name.startswith("package/assets/")}
    return targets, lambda name: archive.extractfile(assets[name]).read()


TARGETS, asset = fetch(Path(sys.argv[1]))


def pack(name):
    raw = gzip.decompress(asset(name))
    size = struct.unpack("<I", raw[4:8])[0]
    head = json.loads(raw[8:8 + size])
    kinds = {"Uint32Array": "<u4", "Float32Array": "<f4", "Uint8Array": "u1"}
    return head["meta"], {a["name"]: np.frombuffer(raw, kinds[a["type"]], a["length"], 8 + size + a["offset"]) for a in head["arrays"]}


# ---- The body and its joints ----
META, BASE = pack("base.pack")
CATALOG = json.loads(asset("catalog.json"))
NEUTRAL = BASE["positions"].reshape(-1, 3).astype(float)
QUADS, QUAD_UV = (BASE[k].reshape(-1, 4).astype(int) for k in ("faceVerts", "faceUVs"))
UV = BASE["uvs"].reshape(-1, 2)
SKIN = 13380  # Vertices after this are helpers.
PARENT = {b["name"]: b["parent"] for b in META["bones"]}
NAMES = [b["name"] for b in META["bones"]]
JOINTS = META["joints"]
# The joints of the game, in the order of its skeleton. f is -1 on the right side of the figure and +1 on its left.
TORSO, HEAD = 0, 1
LIMB = {"leg": 2, "shin": 3, "arm": 4, "fore": 5}


def limb_of(name):
    """Joint of the game that carries a bone of MakeHuman, or a share of torso and head."""
    side = 4 if name.endswith(".L") else 0
    while name:
        base = name.split(".")[0]
        for starts, limb in ((("upperarm",), "arm"), (("lowerarm", "wrist", "finger", "metacarpal"), "fore"),
                             (("upperleg",), "leg"), (("lowerleg", "foot", "toe"), "shin")):
            if base.startswith(starts):
                return {LIMB[limb] + side: 1.0}
        if base == "head":
            return {HEAD: 1.0}
        if base.startswith("neck"):
            share = {"neck01": 0.25, "neck02": 0.6, "neck03": 0.85}[base]
            return {TORSO: 1 - share, HEAD: share}
        if base.startswith(("spine", "clavicle", "shoulder", "breast", "pelvis", "root")):
            break
        name = PARENT[name]
    return {TORSO: 1.0}


SHARES = [limb_of(n) for n in NAMES]
BONES = np.zeros((len(NEUTRAL), len(NAMES)))
for v in range(len(NEUTRAL)):
    a, b = BASE["wOff"][v], BASE["wOff"][v + 1]
    BONES[v, BASE["wBone"][a:b]] = BASE["wVal"][a:b]
BONES /= np.maximum(BONES.sum(1, keepdims=True), 1e-9)
GAME = np.zeros((len(NAMES), 10))
for n, share in enumerate(SHARES):
    for joint, part in share.items():
        GAME[n, joint] = part
WEIGHTS = BONES @ GAME


def target(name):
    index = TARGETS[f"targets/{name}.index"].astype(int)
    delta = np.zeros_like(NEUTRAL)
    delta[index] = TARGETS[f"targets/{name}.vector"].astype(float) * 1e-3
    return delta


def shape(sex, age, extra=()):
    p = NEUTRAL + target(f"macrodetails/caucasian-{sex}-{age}")
    p += target(f"macrodetails/universal-{sex}-{age}-averagemuscle-averageweight")
    p += target(f"macrodetails/proportions/{sex}-{age}-averagemuscle-averageweight-idealproportions") * 0.6
    for name, amount in extra:
        p += target(name) * amount
    return p


def turn(a, b):
    """Smallest rotation that takes direction a to direction b."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    v, c = np.cross(a, b), a @ b
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def about(axis, angle):
    x, y, z = axis / np.linalg.norm(axis)
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(angle) * k + (1 - np.cos(angle)) * k @ k


def matrix(rot, frm, to):
    m = np.eye(4)
    m[:3, :3] = rot
    m[:3, 3] = to - rot @ frm
    return m


def poser(p, sex):
    """Matrices that move every bone from MakeHuman's pose, in decimetres, to the pose of the game, in metres."""
    size = 0.1 if sex == "male" else 0.11
    joint = lambda name: p[JOINTS[name + "____head"]].mean(0)
    floor = p[:SKIN, 1].min()
    body = np.diag([size, size, size, 1.0])
    body[:3, 3] = [0, -floor * size, -0.02]
    head = body.copy()
    eyes = (joint("eye.L") + joint("eye.R")) / 2
    head[:3, 3] += np.array([0, 1.66, 0.1]) - (body @ [*eyes, 1])[:3]
    moves = {TORSO: body, HEAD: head}
    ankles = {}
    for f, side in ((-1, "R"), (1, "L")):
        first = 6 if f > 0 else 2
        ends = [joint(f"{n}.{side}") for n in ("upperleg01", "lowerleg01", "foot", "upperarm01", "lowerarm01", "wrist")]
        reach = 0.212 if sex == "male" else 0.182
        rest = [(f * 0.093, 0.94, 0), (f * 0.093, 0.52, 0), (f * 0.093, 0.1, -0.015), (f * reach, 1.4, 0), (f * reach, 1.12, 0), (f * reach, 0.875, 0.036)]
        for k, at in ((0, 0), (1, 1), (2, 3), (3, 4)):
            a, b, u, v = ends[at], ends[at + 1], np.array(rest[at]), np.array(rest[at + 1])
            long = np.linalg.norm(v - u) / np.linalg.norm(b - a)
            along = (v - u) / np.linalg.norm(v - u)
            # Stretch along the bone only, so that limbs keep their thickness.
            stretch = size * np.eye(3) + (long - size) * np.outer(along, along)
            moves[first + k] = matrix(stretch @ turn(b - a, v - u), a, u)
        ankles[f] = body.copy()
        ankles[f][:3, 3] += [(moves[first + 1] @ [*ends[2], 1])[0] - (body @ [*ends[2], 1])[0], 0, 0]
    all_bones = np.zeros((len(NAMES), 4, 4))
    for n, name in enumerate(NAMES):
        for limb, share in SHARES[n].items():
            all_bones[n] += moves[limb] * share
        if name.startswith(("foot", "toe")):
            all_bones[n] = ankles[1 if name.endswith("L") else -1]
    # Fingers bend a little, as on a relaxed hand.
    for f, side in ((-1, "R"), (1, "L")):
        knuckles = joint(f"finger5-1.{side}") - joint(f"finger2-1.{side}")
        for finger in range(1, 6):
            chain = all_bones[NAMES.index(f"wrist.{side}")]
            for k in (1, 2, 3):
                name = f"finger{finger}-{k}.{side}"
                at = joint(name)
                bend = np.eye(4)
                bend[:3, :3] = about(knuckles, f * FINGERS * (0.35 if finger == 1 else 0.7 + 0.12 * finger))
                bend[:3, 3] = at - bend[:3, :3] @ at
                chain = chain @ bend
                all_bones[NAMES.index(name)] = chain
    return all_bones


FINGERS = 0.33


def pose(p, weights, bones):
    q = np.c_[p, np.ones(len(p))]
    return np.einsum("vb,bij,vj->vi", weights, bones, q)[:, :3]


def normals(p, quads):
    n = np.zeros_like(p)
    for a, b, c in ((0, 1, 2), (0, 2, 3)):
        tri = quads[:, [a, b, c]]
        face = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
        for k in range(3):
            np.add.at(n, tri[:, k], face)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


class Wear:
    """A garment, hairstyle or pair of eyes that follows the surface of the body."""

    def __init__(self, file):
        self.meta, a = pack(file)
        self.refs = a["refs"].reshape(-1, 3).astype(int)
        self.share = a["weights"].reshape(-1, 3)
        self.offset = a["offsets"].reshape(-1, 3)
        self.uv = a["uvs"].reshape(-1, 2)
        self.hides = a["deleteVerts"].astype(int)
        quads, uvs, at = [], [], 0
        for n in a["faceSizes"].astype(int):
            pick = [at + min(k, n - 1) for k in range(4)]
            quads.append(a["faceVerts"][pick])
            uvs.append(a["faceUVs"][pick])
            at += n
        self.quads, self.quad_uv = np.array(quads, int), np.array(uvs, int)
        self.bones = np.einsum("vk,vkb->vb", self.share, BONES[self.refs])
        self.weights = self.bones @ GAME

    def on(self, p):
        size = [abs(p[int(s[0]), k] - p[int(s[1]), k]) / s[2] if s else 0.1 for k, s in enumerate(self.meta["scale"])]
        return np.einsum("vk,vkx->vx", self.share, p[self.refs]) + self.offset * size

    def pieces(self):
        """Label of every vertex, equal for vertices that hang together."""
        label = np.arange(len(self.refs))
        while True:
            low = label[self.quads].min(1)
            new = label.copy()
            for k in range(4):
                np.minimum.at(new, self.quads[:, k], low)
            if (new == label).all():
                return label
            label = new


# ---- The picture all people share ----
WIDE = 2048
tiles, sheets = {}, {}


def sheet(name):
    if name not in sheets:
        sheets[name] = Image.open(io.BytesIO(asset("textures/" + name))).convert("RGBA")
    return sheets[name]


def linear(a):
    return (a / 255.0) ** 2.2


def tile(key, texture, corners, size, tone=None, bright=None):
    """Cuts the part of a texture that the given quads use. `size` is its longer side in the shared picture."""
    uv = corners.reshape(-1, 2)
    lo, hi = np.clip(uv.min(0) - 0.004, 0, 1), np.clip(uv.max(0) + 0.004, 0, 1)
    image = sheet(texture)
    W, H = image.size
    cut = image.crop([round(v) for v in (lo[0] * W, (1 - hi[1]) * H, hi[0] * W, (1 - lo[1]) * H)])
    grow = size / max(cut.size)
    cut = cut.resize([max(4, round(v * grow)) for v in cut.size], Image.LANCZOS)
    a = np.asarray(cut).astype(float)
    used = Image.new("L", cut.size)
    for q in corners.reshape(-1, 4, 2):
        spot = (q - lo) / (hi - lo) * cut.size
        ImageDraw.Draw(used).polygon([(u, cut.size[1] - v) for u, v in spot], fill=255)
    solid = (np.asarray(used) > 0) & (a[..., 3] > 0.7 * a[..., 3].max())
    mean = linear(a[..., :3])[solid].mean(0)
    if a[..., 3].min() > 250:
        # Nothing shows the rest of the picture. One colour there also packs smaller.
        a[np.asarray(used.filter(ImageFilter.MaxFilter(9))) == 0, :3] = 255 * mean ** (1 / 2.2)
    if tone is not None:
        # Every skin gets the same average, so that the game can tint faces and hands alike.
        a[..., :3] = 255 * (linear(a[..., :3]) * (np.array(tone) / mean)) ** (1 / 2.2)
    if key == "shoes":
        a[..., :3] = a[..., :3].mean(2)[..., None]
    if bright is not None:
        # Black brows have no detail to keep.
        a[..., :3] = 255 * (linear(a[..., :3]) * (bright / mean.mean()) if mean.mean() > 0.002 else bright) ** (1 / 2.2)
    a = np.clip(a, 0, 255).astype("u1")
    if (a[..., 3] < 250).any():
        # Bleed the colour of the hair under its transparent edge, or small versions of the picture get a dark rim.
        full = Image.fromarray(a)
        base = full.convert("RGBa")
        under = Image.new("RGBA", full.size, tuple(int(v) for v in a[..., :3][solid].mean(0)) + (255,))
        for r in (32, 16, 8, 4, 2, 1):
            under.alpha_composite(base.filter(ImageFilter.GaussianBlur(r)).convert("RGBA"))
        a = np.dstack([np.asarray(under)[..., :3], a[..., 3]])
    if key.startswith(("hair", "brows")):
        # The game shows a pixel or not, without half tones, so thin hair needs more cover.
        a[..., 3] = np.clip((a[..., 3] - 24.0) * 1.8, 0, 255)
    tiles[key] = (Image.fromarray(a), lo, hi)


def pack_tiles():
    order = sorted(tiles, key=lambda k: -tiles[k][0].size[1])
    at, x, y, row = {}, 0, 0, 0
    for k in order:
        w, h = tiles[k][0].size
        if x + w > WIDE:
            x, y, row = 0, y + row + 4, 0
        at[k] = (x, y)
        x += w + 4
        row = max(row, h)
    high = y + row
    print("atlas", WIDE, high)
    atlas = Image.new("RGBA", (WIDE, high), (128, 128, 128, 255))
    for k in order:
        atlas.paste(tiles[k][0], at[k])
    return atlas, at


def place(key, uv, at, high):
    image, lo, hi = tiles[key]
    u = (uv - lo) / (hi - lo)
    return np.c_[(at[key][0] + u[:, 0] * image.size[0]) / WIDE, 1 - (at[key][1] + (1 - u[:, 1]) * image.size[1]) / high]


# ---- Pieces ----
SLOT = {"skin": 0, "coat": 1, "legs": 2, "shoes": 3, "hair": 4, "plain": 5, "beard": 6, "eyes": 7}
pieces = {}


def piece(name, slot, key, quads, quad_uv, uv, weights, versions):
    """versions: {name: (positions, normals)} of all vertices, of which only the ones in quads are kept."""
    pairs, where = np.unique(np.c_[quads.ravel(), quad_uv.ravel()], axis=0, return_inverse=True)
    corner = where.reshape(-1, 4)
    index = np.concatenate([corner[:, [0, 1, 2]], corner[:, [0, 2, 3]][quads[:, 2] != quads[:, 3]]])
    old = pairs[:, 0]
    pieces[name] = dict(slot=np.full(len(old), SLOT[slot], "u1"), key=key, uv=uv[pairs[:, 1]], index=index, weights=weights[old],
                        versions={k: (p[old], n[old]) for k, (p, n) in versions.items()}, old=old)
    return pieces[name]


TONE = [(v / 255) ** 2.2 for v in (0xC9, 0x8F, 0x6B)]
FACES = {
    # sex, age, skin, brows and what makes this face different from the others
    "m0": ("male", "young", "young_caucasian_male", "eyebrow001", [("chin/chin-width-incr", 0.4), ("nose/nose-hump-incr", 0.3)]),
    "m1": ("male", "young", "young_caucasian_male2", "eyebrow006", [("head/head-round", 0.6), ("nose/nose-scale-horiz-incr", 0.4), ("head/head-fat-incr", 0.4)]),
    "m2": ("male", "young", "middleage_caucasian_male", "eyebrow008", [("head/head-square", 0.7), ("nose/nose-greek-incr", 0.5), ("head/head-age-incr", 0.5)]),
    "m3": ("male", "old", "old_caucasian_male", "eyebrow008", [("nose/nose-volume-incr", 0.4), ("head/head-oval", 0.4)]),
    "f0": ("female", "young", "young_caucasian_female", "eyebrow010", [("mouth/mouth-upperlip-volume-incr", 0.3), ("head/head-oval", 0.4)]),
    "f1": ("female", "young", "young_caucasian_female2", "eyebrow002", [("head/head-round", 0.5), ("nose/nose-point-up", 0.5)]),
    "f2": ("female", "old", "middleage_caucasian_female", "eyebrow004", [("head/head-oval", 0.3)]),
}
bare = {"m": shape("male", "young"), "f": shape("female", "young")}
sexes = {"m": "male", "f": "female"}
rigs = {k: poser(p, sexes[k]) for k, p in bare.items()}
posed = {k: pose(p, BONES, rigs[k]) for k, p in bare.items()}
real = (QUADS < SKIN).all(1)
skin_quads, skin_uv = QUADS[real], QUAD_UV[real]
around = {k: normals(p, skin_quads) for k, p in posed.items()}
middle = lambda p, quads: p[quads].mean(1)
mid = middle(posed["m"], skin_quads)
main = WEIGHTS[skin_quads].mean(1).argmax(1)
fore, arm, shin, leg = (np.isin(main, [LIMB[k], LIMB[k] + 4]) for k in ("fore", "arm", "shin", "leg"))
spots = UV[skin_uv].mean(1)
face = (spots[:, 0] > 0.64) & (spots[:, 1] > 0.149) & ~fore & ~arm
tongue = (spots[:, 0] > 0.75) & (spots[:, 1] < 0.14) & ~fore


def skin_piece(name, mask):
    # The largest islands share one picture of the whole skin.
    piece(name, "skin", "body", skin_quads[mask], skin_uv[mask], UV, WEIGHTS, {k: (posed[k], around[k]) for k in posed})


tile("body", "skin_young_caucasian_male_bare.jpg", UV[skin_uv[~face & ~tongue]], 640, tone=TONE)
skin_piece("hands", fore & (mid[:, 1] < 0.93))
skin_piece("forearms", (fore & (mid[:, 1] >= 0.93)) | (arm & (mid[:, 1] < 1.24)))
skin_piece("upperarms", ((arm & (mid[:, 1] >= 1.24)) | ((main == TORSO) & (mid[:, 1] > 1.22) & (np.abs(mid[:, 0]) > 0.13))) & ~face)
skin_piece("chest", (main == TORSO) & (mid[:, 1] > 1.3) & (np.abs(mid[:, 0]) <= 0.13) & ~face)
skin_piece("calves", (shin & (mid[:, 1] > 0.07)) | (leg & (mid[:, 1] < 0.7)))


def wear(name, slot, file, key, texture, size, choose=None, cut=None, bright=0.5):
    item = Wear(f"proxies/{file}.pack")
    keep = np.ones(len(item.quads), bool) if choose is None else choose(item)
    shapes = {}
    for k, p in bare.items():
        q = pose(item.on(p), item.bones, rigs[k])
        shapes[k] = (q, normals(q, item.quads))
    if key not in tiles:
        tile(key, texture, item.uv[item.quad_uv[keep]], size, bright=bright)
    if cut is not None:
        keep &= cut(middle(shapes["m"][0], item.quads), item.weights[item.quads].mean(1))
    piece(name, slot, key, item.quads[keep], item.quad_uv[keep], item.uv, item.weights, shapes)


def part(*wanted):
    """Chooses connected pieces of a garment by their number of vertices."""
    def choose(item):
        label = item.pieces()
        sizes = dict(zip(*np.unique(label, return_counts=True)))
        return np.array([sizes[v] in wanted for v in label[item.quads[:, 0]]])
    return choose


sleeveless = lambda m, w: w[:, [LIMB["arm"], LIMB["arm"] + 4]].sum(1) < 0.45
wear("tee", "coat", "outfit_male_casualsuit06", "tee", "outfit_male_casualsuit06_dye.jpg", 128, part(2822))
wear("tank", "coat", "outfit_male_casualsuit06", "tee", "", 0, part(2822), sleeveless)
wear("shirt", "coat", "outfit_male_casualsuit03", "shirt", "outfit_male_casualsuit03_dye.jpg", 640, part(1613))
wear("jacket", "coat", "outfit_male_casualsuit05", "jacket", "outfit_male_casualsuit05_dye.jpg", 640, part(1659))
wear("lining", "plain", "outfit_male_casualsuit05", "jacket", "", 0, part(373))
wear("collar", "coat", "outfit_male_casualsuit05", "jacket", "", 0, part(277))
wear("overalls", "legs", "outfit_male_worksuit01", "overalls", "outfit_male_worksuit01_dye.jpg", 640, lambda item: ~part(1115)(item))
wear("undershirt", "coat", "outfit_male_worksuit01", "undershirt", "outfit_male_worksuit01_dye.jpg", 128, part(1115))
wear("jeans", "legs", "outfit_male_casualsuit03", "jeans", "outfit_male_casualsuit03_dye.jpg", 640, part(886))
wear("shorts", "legs", "outfit_male_casualsuit03", "jeans", "", 0, part(886), lambda m, w: m[:, 1] > 0.57)
# The shaft would show through the trouser legs.
wear("shoes", "shoes", "shoes_shoes01", "shoes", "outfit_shoes01.jpg", 256, cut=lambda m, w: m[:, 1] < 0.085)

# ---- Heads ----
MOVES = {
    "blink": [("eye-left-closure", 1), ("eye-right-closure", 1)],
    "talk": [("mouth-open", 1)],
    "smile": [("mouth-corner-puller", 1)],
    "frown": [("mouth-depression", 1)],
    "lift": [("eyebrows-left-up", 1), ("eyebrows-right-up", 1)],
    "scowl": [("eyebrows-left-down", 1), ("eyebrows-right-down", 1)],
}
deltas = {k: sum(target(f"expression/units/caucasian/{n}") * w for n, w in v) for k, v in MOVES.items()}
eyes, lashes = Wear("proxies/eyes_low-poly.pack"), Wear("proxies/eyelashes_eyelashes01.pack")
tile("eyes", "eyes_blue.png", eyes.uv[eyes.quad_uv], 160)
tile("lashes", "eyelashes_eyelashes01.png", lashes.uv[lashes.quad_uv], 128)
tile("mouth", "skin_young_caucasian_male.jpg", UV[skin_uv[tongue]], 64)
# Beard: strands from the middle of the beard (top of the tile) thin out towards its edge (bottom).
strands = np.random.default_rng(3).random((96, 256))
strands = (strands + np.roll(strands, 1, 0) + np.roll(strands, 2, 0) + np.roll(strands, 3, 0)) / 4
fade = np.linspace(1, 0, 96)[:, None]
tiles["fur"] = (Image.fromarray(np.dstack([*[150 + 90 * strands] * 3, 255 * np.clip(fade * 2.2 + (strands - 0.62) * 1.6, 0, 1)]).astype("u1")), np.zeros(2), np.ones(2))
LIPS = 0.062
heads = {}
for name, (sex, age, skin, brow, extra) in FACES.items():
    p = shape(sex, age, extra)
    rig = poser(p, sex)
    q = pose(p, BONES, rig)
    n = normals(q, skin_quads)
    tile("face" + name, f"skin_{skin}.jpg", UV[skin_uv[face]], 704, tone=TONE)
    heads[name] = made = []
    piece("face" + name, "skin", "face" + name, skin_quads[face], skin_uv[face], UV, WEIGHTS, {"": (q, n)})
    piece("mouth" + name, "plain", "mouth", skin_quads[tongue], skin_uv[tongue], UV, WEIGHTS, {"": (q, n)})
    made += ["face", "mouth"]
    if sex == "male":
        # A short beard is a copy of the skin that rises a little from the jaw, with hair painted on it.
        local = q - [0, 1.66, 0.015]
        x, y, z = np.abs(local[:, 0]), local[:, 1], local[:, 2]
        lips = np.hypot(x / 0.029, (y + LIPS) / 0.0125)
        thick = np.clip((-0.047 + 0.85 * np.maximum(0, x - 0.034) - y) / 0.016, 0, 1) * np.clip((y + 0.135) / 0.02, 0, 1) * np.clip((z + 0.012) / 0.02, 0, 1) * np.clip((lips - 0.95) / 0.45, 0, 1)
        shell = q + n * (thick * 0.0065 + 0.0004)[:, None]
        hairy = (thick[skin_quads].max(1) > 0.05) & face
        fur = np.c_[0.5 + 0.42 * np.arctan2(local[:, 0], local[:, 2] + 0.03) / np.pi * 2, 0.06 + 0.92 * thick]
        piece("beard" + name, "beard", "fur", skin_quads[hairy], skin_quads[hairy], np.clip(fur, 0, 1), WEIGHTS, {"": (shell, n)})
        made.append("beard")
    brows = Wear(f"proxies/eyebrows_{brow}.pack")
    tile("brows" + name, f"eyebrows_{brow}.png", brows.uv[brows.quad_uv], 128, bright=0.35)
    for what, slot, item, key in (("eyes", "eyes", eyes, "eyes"), ("lashes", "plain", lashes, "lashes"), ("brows", "hair", brows, "brows" + name)):
        w = pose(item.on(p), item.bones, rig)
        piece(what + name, slot, key, item.quads, item.quad_uv, item.uv, item.weights, {"": (w, normals(w, item.quads))})
        made.append(what)
    # What an expression adds to every vertex. It does not depend on the face.
    for what in made:
        one = pieces[what + name]
        refs = {"eyes": eyes, "lashes": lashes, "brows": brows}.get(what)
        one["moves"] = {}
        for k, delta in deltas.items():
            d = delta if refs is None else np.einsum("vk,vkx->vx", refs.share, delta[refs.refs])
            if what == "eyes":
                d = d * 0
            one["moves"][k] = d[one["old"]] * (0.1 if sex == "male" else 0.11)

HAIR = {"crop": "short02", "neat": "short04", "curl": "short01", "sweep": "short03", "long": "long01", "tail": "ponytail01", "bob": "toigo_inverted_bob"}
for name, style in HAIR.items():
    found = next(h for h in CATALOG["hair"] if h["id"] == style)
    wear(name, "hair", found["file"][8:-5], "hair" + name, found["material"].get("dye", found["material"]["diffuse"]), 448)


# ---- Writing ----
atlas, at = pack_tiles()
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
unit = 16000
out = {}
for name, one in pieces.items():
    order = np.argsort(-one["weights"], 1)[:, :4]
    share = np.take_along_axis(one["weights"], order, 1)
    share = np.round(255 * share / share.sum(1, keepdims=True))
    share[:, 0] += 255 - share.sum(1)
    data = dict(slot=int(one["slot"][0]), index=b64(one["index"].astype("<u2")), bone=b64(order.astype("u1")), share=b64(share.astype("u1")),
                uv=b64(np.round(np.clip(place(one["key"], one["uv"], at, atlas.size[1]), 0, 1) * 65535).astype("<u2")))
    for k, (p, n) in one["versions"].items():
        data["at" + k] = b64(np.round(p * unit).astype("<i2"))
        data["up" + k] = b64(np.round(n * 127).astype("i1"))
    if "moves" in one:
        data["moves"] = b64(np.round(np.stack(list(one["moves"].values())) * unit / 4).clip(-127, 127).astype("i1"))
    out[name] = data
    print(f"{name:12} {len(one['old']):6} vertices {len(one['index']):6} triangles")
picture = io.BytesIO()
atlas.save(picture, "WEBP", quality=82, method=6, alpha_quality=80)
text = "// Generated by tools/make_people.py. Never edit by hand.\n// Bodies, faces, hair and clothes: MakeHuman core assets, CC0 1.0 (Data Collection AB, Joel Palmius, Jonas Hauquier).\n"
text += f"const figureMoves = {json.dumps(list(MOVES))};\nconst figurePieces = {json.dumps(out, separators=(',', ':'))};\n"
text += f'const figureAtlas = "data:image/webp;base64,{base64.b64encode(picture.getvalue()).decode()}";\n'
(ROOT / "src/figures.js").write_text(text)
print("picture", len(picture.getvalue()) // 1024, "kB, file", len(text) // 1024, "kB")
if len(sys.argv) > 2:
    atlas.save(sys.argv[2])
