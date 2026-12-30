"""Turn motion capture clips into src/moves.js, the recorded movements used by src/pose.js.

    python3 -m pip install numpy
    python3 tools/make_moves.py [folder that keeps the downloaded clips]

The clips come from the CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu, which may be
used in products if it is credited. They are read from a glTF copy of it on Hugging Face.
"""
import base64
import json
import struct
import sys
import tempfile
import urllib.request
from pathlib import Path

import numpy as np

source = "https://huggingface.co/datasets/codepawl/cmu-mocap-glb/resolve/main/skeleton/{0}/{0}_skeleton.glb"
rate = 15
# name: clip, kind, shortest and longest loop in seconds (a walk is one double step), or start and end.
# "mirrored" swaps left and right, since the bottle is in the right hand.
clips = {
    "drunkWait": ("137_15-drunk-wait", "stand", 11, 16),
    "drunkWalk": ("137_16-drunk-walk", "walk", 1, 2.6),
    "drink": ("14_37-drink-soda", "once mirrored", 0, 4.2),
    "wait": ("137_28-normal-wait", "stand", 7, 11),
    "walk": ("35_01-walk", "walk", 0.8, 1.4),
}


joints = ("femur", "tibia", "foot", "humerus", "radius", "wrist")


def load(clip, folder):
    path = folder / (clip + ".glb")
    if not path.exists():
        path.write_bytes(urllib.request.urlopen(source.format(clip), timeout=60).read())
    data = path.read_bytes()
    size = struct.unpack("<I", data[12:16])[0]
    gltf, blob = json.loads(data[20:20 + size]), data[28 + size:]

    def read(index):
        a = gltf["accessors"][index]
        view = gltf["bufferViews"][a["bufferView"]]
        width = {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
        start = view.get("byteOffset", 0) + a.get("byteOffset", 0)
        return np.frombuffer(blob, "<f4", a["count"] * width, start).reshape(-1, width).astype(float)

    nodes, motion = gltf["nodes"], gltf["animations"][0]
    keys = {(c["target"]["node"], c["target"]["path"]): motion["samplers"][c["sampler"]] for c in motion["channels"]}
    end = max(read(k["input"])[-1, 0] for k in keys.values())
    times = np.arange(0, end, 1 / 60)

    def track(node, path, default):
        if (node, path) not in keys:
            return np.tile(np.array(nodes[node].get(path, default), float), (len(times), 1))
        k = keys[node, path]
        t, v = read(k["input"])[:, 0], read(k["output"])
        if path == "rotation":
            for i in range(1, len(v)):
                if v[i] @ v[i - 1] < 0:
                    v[i] = -v[i]
        out = np.stack([np.interp(times, t, v[:, i]) for i in range(v.shape[1])], 1)
        return out / np.linalg.norm(out, axis=1, keepdims=True) if path == "rotation" else out

    place, turn = {}, {}

    def walk(node, parent):
        p, r = track(node, "translation", [0, 0, 0]), matrix(track(node, "rotation", [0, 0, 0, 1]))
        if parent is not None:
            p, r = place[parent] + np.einsum("nij,nj->ni", turn[parent], p), turn[parent] @ r
        name = nodes[node].get("name")
        place[name], turn[name] = p, r
        for child in nodes[node].get("children", []):
            walk(child, name)

    walk(gltf["scenes"][0]["nodes"][0], None)
    return place, turn


def matrix(q):
    x, y, z, w = q.T
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
                     2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
                     2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], 1).reshape(-1, 3, 3)


def quaternion(m):
    out = []
    for r in m:
        w = np.sqrt(max(0, 1 + r[0, 0] + r[1, 1] + r[2, 2])) / 2
        q = np.array([(r[2, 1] - r[1, 2]) / (4 * w), (r[0, 2] - r[2, 0]) / (4 * w), (r[1, 0] - r[0, 1]) / (4 * w), w])
        out.append(-q if out and out[-1] @ q < 0 else q)
    return np.array(out)


def unit(v):
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def convert(clip, kind, low, high, folder):
    p, r = load(clip, folder)
    if "mirrored" in kind:
        kind, flip = kind.split()[0], np.array([-1.0, 1, 1])
        other = lambda name: {"l": "r", "r": "l"}[name[0]] + name[1:] if name[1:] in joints else name
        p, r = {other(k): v * flip for k, v in p.items()}, {other(k): v * np.outer(flip, flip) for k, v in r.items()}
    hips = (p["lfemur"] + p["rfemur"]) / 2
    n = len(hips)
    # Turn the clip so that it faces +z, with +x on the person's left.
    if kind == "walk":
        ahead = np.tile(hips[-1] - hips[0], (n, 1))
    else:
        ahead = np.tile(np.cross(p["lfemur"] - p["rfemur"], [0, 1, 0]).mean(0), (n, 1))
    ahead[:, 1] = 0
    ahead = unit(ahead)
    up = np.tile([0.0, 1.0, 0.0], (n, 1))
    frame = np.stack([np.cross(up, ahead), up, ahead], 1)
    own = lambda v: np.einsum("nij,nj->ni", frame, v)
    legs = np.linalg.norm(p["lfemur"] - p["ltibia"], axis=1).mean() + np.linalg.norm(p["ltibia"] - p["lfoot"], axis=1).mean()
    scale = 0.84 / legs
    travel = own(hips)[:, 2] * scale
    speed = np.polyfit(np.arange(n) / 60, travel, 1)[0] if kind == "walk" else 0
    middle = own(hips).mean(0) * [1, 0, 0 if kind == "walk" else 1]
    base = lambda v: (own(v) - middle) * scale - np.outer(travel if kind == "walk" else np.zeros(n), [0, 0, 1])
    ankles = [base(p[name]) for name in ("rfoot", "lfoot")]
    floor = np.percentile(np.concatenate([a[:, 1] for a in ankles]), 5) - 0.1
    lift = np.array([0, floor, 0])
    # The chest is one stiff piece in the game, so it follows the line from the hips to the shoulders.
    spine = unit(own((p["lhumerus"] + p["rhumerus"]) / 2 - hips))
    side = own(unit(p["lhumerus"] - p["rhumerus"]) + unit(p["lfemur"] - p["rfemur"]) * 0.6)
    side = unit(side - spine * (side * spine).sum(1, keepdims=True))
    chest = np.stack([side, spine, np.cross(side, spine)], 2)
    inside = lambda v: np.einsum("nji,nj->ni", chest, own(v))
    head = np.transpose(chest, (0, 2, 1)) @ frame @ r["head"]
    parts = [base(hips) - lift, quaternion(chest), quaternion(head), *[a - lift for a in ankles]]
    for s in "rl":
        parts += [inside(unit(p[s + "radius"] - p[s + "humerus"])), inside(unit(p[s + "wrist"] - p[s + "radius"]))]
    pose = np.concatenate(parts, 1)

    if kind == "once":
        a, b = int(low * 60), min(n, int(high * 60))
        cut = pose[a:b]
    else:
        # The best loop starts and ends in nearly the same pose, moving the same way.
        speeds = np.gradient(pose, axis=0) * 8
        feel = np.concatenate([pose, speeds], 1)
        # Someone waiting should stay near one spot, and someone walking must not stand still.
        extra = lambda a, b: (np.ptp(pose[a:b, [0, 2]], axis=0).sum() * 8 if kind == "stand" else
                              1e3 * (travel[b] - travel[a] < quick * (b - a) / 60))
        quick = 0.8 * np.percentile(travel[60:] - travel[:-60], 90)
        best = min((np.abs(feel[a] - feel[b]).sum() + extra(a, b), a, b) for a in range(0, n - int(low * 60) - 1, 2)
                   for b in range(a + int(low * 60), min(n - 1, a + int(high * 60)), 2))
        _, a, b = best
        cut = pose[a:b].copy()
        gap = pose[b] - pose[a]
        cut -= np.linspace(0, 1, len(cut), endpoint=False)[:, None] * gap
        if kind == "stand":
            cut[:, [0, 11, 14]] -= cut[:, 0].mean()
            cut[:, [2, 13, 16]] -= cut[:, 2].mean()
        if kind == "walk":
            speed = (travel[b] - travel[a]) / ((b - a) / 60)
            # Take out the steady pace only, and keep the small surges.
            surge = travel[a:b] - travel[a] - np.arange(b - a) / 60 * speed
            for column in (2, 13, 16):
                cut[:, column] += surge - surge.mean()
    seconds = len(cut) / 60
    count = max(2, round(seconds * rate))
    picks = np.linspace(0, len(cut) - (kind == "once"), count, endpoint=kind == "once")
    cut = np.concatenate([cut, cut[:1]]) if kind != "once" else cut
    cut = np.stack([np.interp(picks, np.arange(len(cut)), cut[:, i]) for i in range(cut.shape[1])], 1)
    packed = np.clip(np.round(cut * 12000), -32767, 32767).astype("<i2").tobytes()
    print(clip, f"{seconds:.2f} s", count, "frames", f"{speed:.2f} m/s", len(packed), "bytes")
    return {"seconds": round(seconds, 3), "frames": count, "loop": kind != "once", "speed": round(float(speed), 3),
            "data": base64.b64encode(packed).decode()}


if __name__ == "__main__":
    folder = Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp())
    folder.mkdir(parents=True, exist_ok=True)
    lines = [f"  {name}: {json.dumps(convert(*clip, folder))}," for name, clip in clips.items()]
    text = "\n".join([
        "// Generated by tools/make_moves.py. Don't edit by hand.",
        "// The data used in this project was obtained from mocap.cs.cmu.edu.",
        "// The database was created with funding from NSF EIA-0196217.",
        "const moves = {", *lines, "};", ""])
    (Path(__file__).resolve().parents[1] / "src" / "moves.js").write_text(text, encoding="utf-8")
