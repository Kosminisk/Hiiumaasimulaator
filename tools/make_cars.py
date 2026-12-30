"""Model the car bodies in Blender and write them to src/carbodies.js.

blender -b --python tools/make_cars.py -- [--render folder] [kind ...]

Every body starts as a coarse cage that Blender smooths. Windows, lamps, grille
and panel gaps are then cut out of it with outlines drawn from the side, the front
or the back. Coordinates below are those of the game: x to the right, y up and
z towards the back, in metres. All shapes are original work.
"""
import base64
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

root = Path(__file__).resolve().parents[1]


def v(x, y, z):
    return Vector((x, -z, y))  # Game to Blender.


def spline(points, at):
    """Smooth curve through (position, value, ...) rows."""
    if at <= points[0][0]:
        return list(points[0][1:])
    for i in range(1, len(points)):
        if at <= points[i][0]:
            a, b = points[i - 1], points[i]
            c, d = points[max(0, i - 2)], points[min(len(points) - 1, i + 1)]
            span, t = b[0] - a[0], (at - a[0]) / (b[0] - a[0])
            out = []
            for k in range(1, len(a)):
                m = (b[k] - c[k]) / (b[0] - c[0]) * span
                n = (d[k] - a[k]) / (d[0] - a[0]) * span
                out.append((2 * t**3 - 3 * t**2 + 1) * a[k] + (t**3 - 2 * t**2 + t) * m + (3 * t**2 - 2 * t**3) * b[k] + (t**3 - t**2) * n)
            return out
    return list(points[-1][1:])


def mesh_object(name, verts, faces, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.validate()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(data)
    bm.free()
    for face in data.polygons:
        face.use_smooth = smooth
    return obj


def apply(obj):
    """Replace the object's mesh by the result of its modifiers."""
    graph = bpy.context.evaluated_depsgraph_get()
    data = bpy.data.meshes.new_from_object(obj.evaluated_get(graph), preserve_all_data_layers=True, depsgraph=graph)
    obj.modifiers.clear()
    obj.data = data
    return obj


def loft(name, rings, first, last, levels=2, creases=()):
    """Closed cage from half rings. Each ring runs from the middle, round one side, back to the middle.

    A ring has three points on its first row, some on the side and three on its last row, so the
    ends close with a clean grid. `first` and `last` place the inner points of these grids.
    """
    size = len(rings[0])
    side = size - 6
    verts, faces = [], []
    index = {}

    def put(key, point):
        if key not in index:
            index[key] = len(verts)
            verts.append(point)
        return index[key]

    for f in (1, -1):
        def ring_vertex(i, k):
            x, y, z = rings[i][k]
            return put((i, k, f if x > 1e-6 else 0), v(x * f, y, z))
        for i in range(len(rings) - 1):
            for k in range(size - 1):
                quad = [ring_vertex(i, k), ring_vertex(i, k + 1), ring_vertex(i + 1, k + 1), ring_vertex(i + 1, k)]
                faces.append(quad if f > 0 else quad[::-1])
        for end, inner in ((0, first), (len(rings) - 1, last)):
            def cap_vertex(c, r):
                if c == 3:
                    return ring_vertex(end, 3 + r)
                if r == 0:
                    return ring_vertex(end, c)
                if r == side - 1:
                    return ring_vertex(end, size - 1 - c)
                x, y, z = inner(c, r, rings[end])
                return put(("cap", end, c, r, f if x > 1e-6 else 0), v(x * f, y, z))
            for r in range(side - 1):
                for c in range(3):
                    faces.append([cap_vertex(c, r), cap_vertex(c + 1, r), cap_vertex(c + 1, r + 1), cap_vertex(c, r + 1)])
    obj = mesh_object(name, verts, faces)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    layer = bm.edges.layers.float.new("crease_edge")
    for test, amount in creases:
        for edge in bm.edges:
            a, b = ((p.co.x, p.co.z, -p.co.y) for p in edge.verts)
            if test(a) and test(b):
                edge[layer] = amount
    bm.to_mesh(obj.data)
    bm.free()
    sub = obj.modifiers.new("smooth", "SUBSURF")
    sub.levels = sub.render_levels = levels
    return apply(obj)


def prism(outline, axis, low, high, mirror=False):
    """Solid from a closed outline. Side outlines are (z, y); front and back outlines are (x, y)."""
    n = len(outline)
    verts, faces = [], []
    for f in ((1, -1) if mirror else (1,)):
        start = len(verts)
        for depth in (low, high):
            for a, b in outline:
                verts.append(v(depth * f, b, a) if axis == "x" else v(a * f, b, depth) if axis == "z" else v(a * f, depth, b))
        faces.append([start + i for i in range(n)])
        faces.append([start + n + i for i in range(n)][::-1])
        for i in range(n):
            j = (i + 1) % n
            faces.append([start + i, start + n + i, start + n + j, start + j])
    return mesh_object("cutter", verts, faces, False)


def soften(outline, radius=0.02, steps=4):
    """Round the corners of an outline. A point may carry its own radius."""
    out, n = [], len(outline)
    for i, point in enumerate(outline):
        r = point[2] if len(point) > 2 else radius
        p, a, b = Vector(point[:2]), Vector(outline[i - 1][:2]), Vector(outline[(i + 1) % n][:2])
        da, db = a - p, b - p
        r = min(r, da.length * 0.45, db.length * 0.45)
        s, e = p + da.normalized() * r, p + db.normalized() * r
        for k in range(steps + 1):
            t = k / steps
            q = s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t
            out.append((q.x, q.y))
    return out


def grow(outline, amount):
    """Move an outline outwards (or inwards with a negative amount)."""
    n = len(outline)
    area = sum(outline[i][0] * outline[(i + 1) % n][1] - outline[(i + 1) % n][0] * outline[i][1] for i in range(n))
    sign = 1 if area > 0 else -1
    out = []
    for i in range(n):
        a, p, b = Vector(outline[i - 1]), Vector(outline[i]), Vector(outline[(i + 1) % n])
        u, w = (p - a), (b - p)
        if u.length < 1e-6 or w.length < 1e-6:
            continue
        u.normalize()
        w.normalize()
        m = Vector((u.y + w.y, -(u.x + w.x))) * sign
        if m.length < 1e-6:
            continue
        m.normalize()
        k = amount / max(0.35, m.dot(Vector((u.y, -u.x)) * sign))
        out.append((p.x + m.x * k, p.y + m.y * k))
    return out


def boolean(obj, cutter, how="DIFFERENCE", keep=False):
    mod = obj.modifiers.new("cut", "BOOLEAN")
    mod.operation, mod.solver, mod.object = how, "EXACT", cutter
    mod.use_self = True
    apply(obj)
    if not keep:
        bpy.data.objects.remove(cutter)
    return obj


def copy(obj, name="copy"):
    twin = obj.copy()
    twin.data = obj.data.copy()
    twin.name = name
    bpy.context.collection.objects.link(twin)
    return twin


def swell(obj, amount):
    """Offset a smooth surface along its normals."""
    for vertex, normal in zip(obj.data.vertices, [x.normal.copy() for x in obj.data.vertices]):
        vertex.co += normal * amount
    return obj


def surface(skin, region, offset, thick=0.0):
    """The part of a smooth skin inside a cutter, moved out by `offset`. Only the outer sheet stays."""
    sheet = copy(skin)
    outer = swell(sheet, offset)
    piece = boolean(outer, region, "INTERSECT")
    return piece


def keep_outer(obj, skin, offset, tolerance=0.004):
    """Drop the walls and the back that a cutter leaves behind, so that only the skin remains."""
    from mathutils.bvhtree import BVHTree
    ref = swell(copy(skin), offset)
    bm = bmesh.new()
    bm.from_mesh(ref.data)
    tree = BVHTree.FromBMesh(bm)
    bm.free()
    bpy.data.objects.remove(ref)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    gone = []
    for face in bm.faces:
        spots = [face.calc_center_median()] + [p.co for p in face.verts]
        if any((tree.find_nearest(p)[3] or 0) > tolerance for p in spots):
            gone.append(face)
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bm.to_mesh(obj.data)
    bm.free()
    return obj


class Car:
    def __init__(self, kind):
        self.kind, self.parts = kind, []

    def add(self, obj, material, skin=None):
        obj["part"] = material
        if skin:
            obj["skin"] = skin.name
        self.parts.append(obj)
        return obj

    def box(self, material, x, y, z, w, h, d, round_=0.008, turn=0.0, tilt=0.0, both=False):
        for f in ((1, -1) if both else (1,)):
            bpy.ops.mesh.primitive_cube_add(size=1)
            obj = bpy.context.object
            obj.scale = (w, d, h)
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            if round_:
                mod = obj.modifiers.new("round", "BEVEL")
                mod.width, mod.segments = round_, 2
                apply(obj)
            for face in obj.data.polygons:
                face.use_smooth = True
            obj.rotation_euler = (tilt, 0, turn * f)
            obj.location = v(x * f, y, z)
            self.add(obj, material)

    def disc(self, material, x, y, z, r, depth, axis="z", both=False, steps=24, bulge=0.0, tall=1.0, turn=0.0):
        for f in ((1, -1) if both else (1,)):
            bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=steps)
            obj = bpy.context.object
            if bulge:
                bm = bmesh.new()
                bm.from_mesh(obj.data)
                bm.free()
            obj.rotation_euler = (math.pi / 2, 0, turn * f) if axis == "z" else (0, math.pi / 2, 0) if axis == "x" else (0, 0, 0)
            obj.scale = (1, tall, 1)
            for face in obj.data.polygons:
                face.use_smooth = len(face.vertices) == 4
            obj.location = v(x * f, y, z)
            self.add(obj, material)


def body_skin(spec):
    """The lower body: sections along the car, wider over the wheels, with a rounded nose and tail."""
    rows = spec["body"]  # z, half width, floor, crease height, shoulder, edge of the deck, middle of the deck
    nose, tail = rows[0][0], rows[-1][0]
    bow_front, bow_back = spec["bow"]

    def bend(x, z, w):
        # Seen from above, the ends curve back towards the sides.
        k = min(1.0, abs(x) / w) ** 2.6
        front = max(0.0, 1 - (z - nose) / 0.75) ** 1.5
        back = max(0.0, 1 - (tail - z) / 0.6) ** 1.5
        return z + bow_front * k * front - bow_back * k * back

    rings = []
    for z, w, floor, crease, shoulder, edge, deck in rows:
        ring = [
            (0, floor, z), (0.42 * w, floor, z), (0.8 * w, floor, z),
            (0.955 * w, floor + 0.02, z), (0.985 * w, floor + 0.12, z), (w, (floor + crease) / 2 + 0.05, z),
            (w * 0.998, crease - 0.02, z), (w * 0.982, crease + 0.035, z), (w * 0.945, shoulder, z),
            (0.8 * w, edge, z), (0.42 * w, edge + (deck - edge) * 0.75, z), (0, deck, z),
        ]
        rings.append([(x, y, bend(x, zz, w)) for x, y, zz in ring])

    def cap(end, push):
        z, w = rows[end][0], rows[end][1]

        def inner(c, r, ring):
            x = (0, 0.42, 0.8)[c] * w
            y = ring[3 + r][1]
            lean = push[r - 1] if r - 1 < len(push) else 0
            return x, y, bend(x, z, w) + lean
        return inner

    return loft("body", rings, cap(0, spec["nose"]), cap(-1, spec["tail"]), 2, spec.get("creases", ()))


def cabin_skin(spec):
    """The glasshouse: rings from the belt line up to the roof."""
    rings = []
    for y, front, back, w, bow_front, bow_back in spec["cabin"]:
        ring = [(0, y, front), (0.45 * w, y, front + bow_front * 0.2), (0.82 * w, y, front + bow_front * 0.66)]
        for t in (0.0, 0.1, 0.3, 0.55, 0.8, 0.94, 1.0):
            z = front + bow_front + (back - bow_back - front - bow_front) * t
            pull = 0.955 if t in (0.0, 1.0) else 0.995 if t in (0.1, 0.94) else 1.0
            ring.append((w * pull * (1 - 0.05 * max(0, t - 0.55) / 0.45), y, z))
        ring += [(0.82 * w, y, back - bow_back * 0.66), (0.45 * w, y, back - bow_back * 0.2), (0, y, back)]
        rings.append([(x, y, z) for x, y, z in ring])
    crown = spec["crown"]

    def top(c, r, ring):
        side = ring[3 + r]
        x = (0, 0.45, 0.82)[c] * side[0]
        return x, side[1] + crown * (1 - (x / side[0]) ** 2) * math.sin(math.pi * r / 6) ** 0.5, side[2]

    def bottom(c, r, ring):
        side = ring[3 + r]
        return (0, 0.45, 0.82)[c] * side[0], side[1], side[2]

    return loft("cabin", rings, bottom, top, 2)


def shade_like(obj, skin):
    """Give the cut body the normals of the smooth one, so that cuts leave no dents in the paint."""
    mod = obj.modifiers.new("normals", "DATA_TRANSFER")
    mod.object = skin
    mod.use_loop_data = True
    mod.data_types_loops = {"CUSTOM_NORMAL"}
    mod.loop_mapping = "POLYINTERP_NEAREST"
    mod.use_max_distance = True
    mod.max_distance = 0.0025
    obj.data.use_auto_smooth = True
    obj.data.auto_smooth_angle = math.radians(40)
    return apply(obj)


def line(points, width=0.007):
    """Thin closed outline along a path, for the gaps between panels."""
    left, right = [], []
    for i, p in enumerate(points):
        a, b = Vector(points[max(0, i - 1)]), Vector(points[min(len(points) - 1, i + 1)])
        d = (b - a).normalized()
        n = Vector((-d.y, d.x)) * width / 2
        left.append((p[0] + n.x, p[1] + n.y))
        right.append((p[0] - n.x, p[1] - n.y))
    return left + right[::-1]


def build(kind, spec):
    car = Car(kind)
    body, cabin = body_skin(spec), cabin_skin(spec)
    skin_body, skin_cabin = copy(body, kind + "-body-skin"), copy(cabin, kind + "-cabin-skin")

    # ---- Lower body ----
    for z in spec["axles"]:
        bpy.ops.mesh.primitive_cylinder_add(radius=spec["arch"], depth=3, vertices=56, rotation=(0, math.pi / 2, 0), location=v(0, spec["wheel"] + 0.012, z))
        boolean(body, bpy.context.object)
        # A thin rolled lip keeps the edge of the arch from looking like paper.
        lip = copy(skin_body)
        swell(lip, 0.006)
        ring = [(z + math.cos(a / 40 * 2 * math.pi) * (spec["arch"] + 0.02), spec["wheel"] + 0.012 + math.sin(a / 40 * 2 * math.pi) * (spec["arch"] + 0.02)) for a in range(40)]
        boolean(lip, prism(ring, "x", 0.55, 1.2, True), "INTERSECT")
        bpy.ops.mesh.primitive_cylinder_add(radius=spec["arch"] - 0.002, depth=3, vertices=56, rotation=(0, math.pi / 2, 0), location=v(0, spec["wheel"] + 0.012, z))
        boolean(lip, bpy.context.object)
        keep_outer(lip, skin_body, 0.006)
        shade_like(lip, skin_body)
        car.add(lip, "paint")
    for outline in spec["side_gaps"]:
        boolean(body, prism(line(outline), "x", 0.6, 1.2, True))
    for outline in spec["top_gaps"]:
        cutter = prism(line(outline), "y", 0.62, 1.2, outline[0][0] > 0.01 or outline[-1][0] > 0.01)
        low = copy(skin_body)
        swell(low, -0.012)
        boolean(cutter, low)
        boolean(body, cutter)
    for one in spec["insets"]:
        # A recess with its own lens or grille: outline, side of the car, material, depth.
        rim = soften(one["outline"], one.get("round", 0.015))
        front = one["end"] < 0
        reach = one.get("reach", 1.9)  # How far a lamp wraps round the corner.
        z0, z1 = (-3, -reach) if front else (reach, 3)
        cutter = prism(grow(rim, 0.004), "z", z0, z1, one.get("both", True))
        floor = swell(copy(skin_body), -one.get("depth", 0.03))
        boolean(cutter, floor)
        boolean(body, cutter)
        for material, inner, lift in one["layers"]:
            shape = rim if inner is None else soften(inner, one.get("round", 0.015))
            sheet = swell(copy(skin_body), lift)
            boolean(sheet, prism(shape, "z", z0, z1, one.get("both", True)), "INTERSECT")
            keep_outer(sheet, skin_body, lift)
            shade_like(sheet, skin_body)
            car.add(sheet, material)
    shade_like(body, skin_body)
    car.add(body, "paint")

    # ---- Bands on the body: rubbing strips, bumpers and sills ----
    for one in spec["bands"]:
        band = swell(copy(skin_body), one["lift"])
        if one["axis"] == "x":
            boolean(band, prism(soften(one["outline"], 0.012), "x", 0.5, 1.2, True), "INTERSECT")
        else:
            boolean(band, prism(one["outline"], "x", -1.3, 1.3), "INTERSECT")
        for z in spec["axles"]:
            bpy.ops.mesh.primitive_cylinder_add(radius=spec["arch"] + 0.004, depth=3, vertices=56, rotation=(0, math.pi / 2, 0), location=v(0, spec["wheel"] + 0.012, z))
            boolean(band, bpy.context.object)
        shade_like(band, skin_body)
        car.add(band, one["material"])

    # ---- Glasshouse ----
    windows = []
    for outline in spec["side_glass"]:
        windows.append((soften(outline, 0.03), "x", 0.2, 1.2, True))
    windows.append((soften(spec["windscreen"], 0.05), "z", -3, spec["split"][0], False))
    windows.append((soften(spec["rear_glass"], 0.05), "z", spec["split"][1], 3, False))
    shell = cabin
    hollow = swell(copy(skin_cabin), -0.035)
    boolean(shell, hollow)
    for rim, axis, low, high, mirror in windows:
        boolean(shell, prism(rim, axis, low, high, mirror))
        glass = swell(copy(skin_cabin), -0.006)
        boolean(glass, prism(grow(rim, 0.003), axis, low, high, mirror), "INTERSECT")
        keep_outer(glass, skin_cabin, -0.006)
        shade_like(glass, skin_cabin)
        car.add(glass, "glass")
        seal = swell(copy(skin_cabin), -0.0035)
        ring = prism(grow(rim, 0.004), axis, low, high, mirror)
        boolean(ring, prism(grow(rim, -0.016), axis, low - 0.1, high + 0.1, mirror))
        boolean(seal, ring, "INTERSECT")
        keep_outer(seal, skin_cabin, -0.0035)
        shade_like(seal, skin_cabin)
        car.add(seal, "trim")
    shade_like(shell, skin_cabin)
    car.add(shell, "paint")
    spec["details"](car, skin_body, skin_cabin)
    for skin in (skin_body, skin_cabin):
        bpy.data.objects.remove(skin)
    return car


# ---- The cars ----
def on_nose(skin, x, y, back=False):
    """Where the skin lies in front of (or behind) a point, to place badges and lamps on it."""
    hit, place, normal, _ = skin.ray_cast(v(x, y, 4 if back else -4), Vector((0, 1 if back else -1, 0)))
    return -place.y if hit else (2.2 if back else -2.2)


def e36_details(car, skin, cabin):
    # Round lamps behind the clear lens, grille bars, fog lamps, mirrors, handles and pipes.
    for x in (0.4, 0.565):
        z = on_nose(skin, x, 0.625)
        car.disc("chrome", x, 0.625, z + 0.034, 0.066, 0.03, both=True)
        car.disc("dark", x, 0.625, z + 0.022, 0.056, 0.02, both=True)
        car.disc("lamp", x, 0.625, z + 0.016, 0.043, 0.022, both=True)
    for k in range(6):
        x = 0.045 + k * 0.0245
        car.box("chrome", x, 0.63, on_nose(skin, x, 0.63) + 0.012, 0.006, 0.078, 0.012, 0, both=True)
    car.disc("lamp", 0.56, 0.29, on_nose(skin, 0.56, 0.29) + 0.012, 0.036, 0.02, both=True)
    car.box("paint", 0.885, 0.965, -0.56, 0.2, 0.125, 0.1, 0.035, turn=-0.18, both=True)
    car.box("chrome", 0.888, 0.968, -0.508, 0.165, 0.09, 0.006, 0.002, turn=-0.18, both=True)
    car.box("trim", 0.785, 0.915, -0.56, 0.1, 0.03, 0.07, 0.01, both=True)
    car.box("paint", 0.838, 0.765, 0.34, 0.022, 0.034, 0.19, 0.009, both=True)
    car.box("dark", 0.828, 0.765, 0.34, 0.012, 0.055, 0.21, 0.004, both=True)
    for x in (0.4, 0.49):
        car.disc("chrome", -x, 0.262, 2.12, 0.031, 0.18)
        car.disc("dark", -x, 0.262, 2.211, 0.025, 0.002)
    # Two wipers that rest on the foot of the windscreen.
    for x0, x1 in ((-0.56, 0.0), (0.02, 0.56)):
        points = []
        for t in range(7):
            x = x0 + (x1 - x0) * t / 6
            y = 0.947 + 0.035 * t / 6
            hit, place, _, _ = cabin.ray_cast(v(x, y, -3), Vector((0, -1, 0)))
            points.append((x, y, (-place.y if hit else -0.9) - 0.012))
        for a, b in zip(points, points[1:]):
            m = [(a[i] + b[i]) / 2 for i in range(3)]
            car.box("trim", *m, math.dist(a, b) + 0.01, 0.014, 0.01, 0.002, turn=math.atan2(-(b[2] - a[2]), b[0] - a[0]))
    # Sunroof with its gap, boot lock, reflectors, side indicators, washer jets and door locks.
    roof = lambda x, z: cabin.ray_cast(v(x, 3, z), Vector((0, 0, -1)))[1].z
    frame = soften([(-0.36, 0.02), (0.36, 0.02), (0.36, 0.42), (-0.36, 0.42)], 0.05)
    for grown, lift, tone in ((0.006, 0.0015, "dark"), (-0.002, 0.003, "paint")):
        lid = swell(copy(cabin), lift)
        boolean(lid, prism([(x, z) for x, z in grow(frame, grown)], "y", 1.2, 1.6), "INTERSECT")
        keep_outer(lid, cabin, lift)
        shade_like(lid, cabin)
        car.add(lid, tone)
    car.disc("chrome", 0, 0.775, on_nose(skin, 0, 0.775, True) + 0.002, 0.011, 0.008)
    car.box("red", 0.6, 0.36, on_nose(skin, 0.6, 0.36, True) + 0.002, 0.15, 0.035, 0.012, 0.004, turn=0.2, both=True)
    for x in (0.4, -0.4):
        car.box("trim", x, 0.873, -1.12, 0.03, 0.01, 0.022, 0.003)
    for f in (1, -1):
        for y, z, w, h, tone in ((0.645, -0.905, 0.055, 0.022, "amber"), (0.765, 0.475, 0.016, 0.016, "chrome")):
            hit, place, _, _ = skin.ray_cast(v(2 * f, y, z), Vector((-f, 0, 0)))
            car.box(tone, place.x + 0.002 * f, y, z, 0.01, h, w, 0.003)


def lathe(profile, steps=48):
    """Turned part around the x axis from (radius, x) points."""
    verts, faces, n = [], [], len(profile)
    for i in range(steps):
        a = i / steps * 2 * math.pi
        verts += [v(x, r * math.sin(a), r * math.cos(a)) for r, x in profile]
        j = (i + 1) % steps
        faces += [[i * n + k, j * n + k, j * n + k + 1, i * n + k + 1] for k in range(n - 1)]
    obj = mesh_object("turned", verts, faces)
    obj.data.use_auto_smooth, obj.data.auto_smooth_angle = True, math.radians(32)
    return obj


def bar(points, widths, depth, soft=0.006):
    """A spoke: a strip through (x, y, z) points with a width at each one, thick to the inside."""
    verts, faces = [], []
    for (x, y, z), w in zip(points, widths):
        d = Vector((y, z)).normalized()
        n = Vector((-d.y, d.x)) * w / 2
        verts += [v(x, y + n.x, z + n.y), v(x, y - n.x, z - n.y), v(x - depth, y - n.x * 1.25, z - n.y * 1.25), v(x - depth, y + n.x * 1.25, z + n.y * 1.25)]
    for i in range(len(points) - 1):
        for k in range(4):
            faces.append([i * 4 + k, i * 4 + (k + 1) % 4, i * 4 + 4 + (k + 1) % 4, i * 4 + 4 + k])
    last = len(verts) - 4
    faces += [[3, 2, 1, 0], [last, last + 1, last + 2, last + 3]]
    obj = mesh_object("spoke", verts, faces)
    mod = obj.modifiers.new("round", "BEVEL")
    mod.width, mod.segments, mod.limit_method = soft, 2, "ANGLE"
    obj.data.use_auto_smooth, obj.data.auto_smooth_angle = True, math.radians(50)
    return apply(obj)


def wheel(name, spec):
    """Tyre, rim, spokes, bolts and brake disc. The outside faces +x; the game mirrors the left side."""
    car = Car(name)
    R, r, half = spec["tyre"], spec["rim"], spec["width"] / 2
    wall = R - r
    tread = [(R - 0.004, -half * 0.72)]
    for x in (-0.44, -0.16, 0.16, 0.44):  # Four grooves around the tyre.
        tread += [(R, half * (x - 0.05)), (R - 0.008, half * (x - 0.04)), (R - 0.008, half * (x + 0.04)), (R, half * (x + 0.05))]
    tread.append((R - 0.004, half * 0.72))
    side = [(R - wall * 0.14, 0.9), (R - wall * 0.42, 1.0), (R - wall * 0.5, 1.012), (R - wall * 0.56, 0.99), (R - wall * 0.8, 0.95), (r + 0.004, 0.86)]
    car.add(lathe([(q, -half * k) for q, k in side[::-1]] + tread + [(q, half * k) for q, k in side], 56), "tyre")
    lip = half * 0.9
    car.add(lathe([(r - 0.012, -lip), (r + 0.008, -lip * 1.02), (r - 0.02, -lip * 0.7), (r - 0.034, 0), (r - 0.026, lip * 0.62), (r - 0.012, lip * 0.86), (r + 0.004, lip * 0.98), (r + 0.01, lip), (r + 0.006, lip * 0.93)], 56), "alloy")
    face = lip * spec["face"]
    for k in range(spec["spokes"]):
        for j in spec["pair"]:
            a, b = k / spec["spokes"] * 2 * math.pi + j * 0.55, k / spec["spokes"] * 2 * math.pi + j
            points = []
            for t in (0.0, 0.3, 0.65, 1.0):
                q, turn = 0.036 + (r - 0.024 - 0.036) * t, a + (b - a) * t
                points.append((face - 0.018 * (1 - t) ** 2 + 0.012 * t * (1 - t) - 0.012 * t**3, q * math.sin(turn), q * math.cos(turn)))
            w = spec["spoke"]
            car.add(bar(points, (w * 1.25, w, w * 0.95, w * 1.3), 0.026), "alloy")
    car.add(lathe([(0.001, face + 0.006), (0.026, face + 0.006), (0.031, face + 0.001), (0.034, face - 0.012), (0.064, face - 0.02), (0.07, face - 0.045)], 32), "alloy")
    car.add(lathe([(0.0005, face + 0.0075), (0.021, face + 0.0075), (0.022, face + 0.005)], 24), "trim")
    for k in range(5):
        a = (k + 0.5) / 5 * 2 * math.pi
        bolt = lathe([(0.0005, face - 0.008), (0.007, face - 0.008), (0.0085, face - 0.022)], 6)
        bolt.location = v(0, 0.049 * math.sin(a), 0.049 * math.cos(a))
        car.add(bolt, "chrome")
    car.add(lathe([(0.06, -0.005), (spec["disc"], -0.005), (spec["disc"], -0.024), (0.06, -0.024)], 40), "steel")
    car.add(lathe([(0.0005, -0.03), (r - 0.036, -0.03)], 32), "dark")
    return car


wheels = {
    "double": {"tyre": 0.31, "rim": 0.212, "width": 0.215, "face": 0.86, "spokes": 5, "pair": (-0.14, 0.14), "spoke": 0.026, "disc": 0.145},
}

cars = {
    "e36": {
        "wheel": 0.31, "arch": 0.372, "axles": (-1.36, 1.34), "bow": (0.3, 0.2),
        "nose": (-0.012, -0.018, -0.012, -0.004), "tail": (0.008, 0.02, 0.02, 0.006),
        #         z     width  floor crease should edge   deck
        "body": [
            (-2.19, 0.775, 0.215, 0.50, 0.625, 0.655, 0.672),
            (-2.12, 0.800, 0.190, 0.55, 0.675, 0.705, 0.725),
            (-1.86, 0.832, 0.185, 0.62, 0.730, 0.765, 0.795),
            (-1.55, 0.848, 0.180, 0.66, 0.775, 0.808, 0.842),
            (-1.15, 0.852, 0.175, 0.69, 0.822, 0.852, 0.888),
            (-0.80, 0.850, 0.175, 0.705, 0.855, 0.885, 0.918),
            (-0.30, 0.852, 0.175, 0.718, 0.872, 0.90, 0.915),
            (0.30, 0.854, 0.175, 0.73, 0.884, 0.91, 0.92),
            (0.90, 0.856, 0.178, 0.742, 0.896, 0.922, 0.93),
            (1.40, 0.852, 0.190, 0.752, 0.905, 0.934, 0.955),
            (1.80, 0.834, 0.215, 0.755, 0.905, 0.936, 0.962),
            (2.10, 0.806, 0.250, 0.75, 0.893, 0.925, 0.952),
            (2.19, 0.782, 0.275, 0.735, 0.868, 0.900, 0.925),
        ],
        # Rings of the glasshouse: height, front, back, half width, curve of the front and back glass
        "cabin": [
            (0.84, -0.97, 1.74, 0.775, 0.26, 0.16),
            (0.93, -0.86, 1.62, 0.768, 0.25, 0.16),
            (1.12, -0.545, 1.33, 0.712, 0.22, 0.15),
            (1.285, -0.245, 1.055, 0.622, 0.18, 0.13),
            (1.345, -0.09, 0.90, 0.53, 0.14, 0.11),
        ],
        "crown": 0.03, "split": (0.1, 0.75),
        "side_glass": [
            [(-0.55, 0.935), (0.47, 0.955), (0.43, 1.285, 0.02), (-0.02, 1.278, 0.05)],
            [(0.535, 0.957), (1.05, 0.972, 0.04), (0.82, 1.25, 0.08), (0.495, 1.285, 0.02)],
        ],
        "windscreen": [(-0.66, 0.935), (0.66, 0.935), (0.525, 1.3), (-0.525, 1.3)],
        "rear_glass": [(-0.62, 0.985), (0.62, 0.985), (0.5, 1.29), (-0.5, 1.29)],
        "side_gaps": [
            [(-0.78, 0.9), (-0.79, 0.7), (-0.78, 0.32), (-0.74, 0.235), (0.42, 0.235), (0.5, 0.32), (0.535, 0.6), (0.53, 0.92)],
        ],
        "top_gaps": [
            [(0, -2.085), (0.3, -2.07), (0.52, -2.02), (0.645, -1.93), (0.7, -1.7), (0.735, -1.2), (0.752, -0.86)],
            [(0.715, 1.55), (0.715, 1.9), (0.7, 2.3)],
        ],
        "insets": [
            {"end": -1, "outline": [(0.275, 0.56), (0.715, 0.565), (0.725, 0.685), (0.275, 0.69)], "depth": 0.05,
             "layers": [("dark", None, -0.045), ("lens", None, -0.002)]},
            {"end": -1, "outline": [(0.727, 0.565), (0.9, 0.565), (0.9, 0.68), (0.737, 0.685)], "depth": 0.012, "reach": 1.99,
             "layers": [("amber", None, 0.0)]},
            {"end": -1, "outline": [(0.03, 0.575, 0.03), (0.185, 0.58, 0.04), (0.195, 0.675, 0.04), (0.03, 0.685, 0.03)], "depth": 0.04,
             "layers": [("dark", None, -0.035)]},
            {"end": -1, "outline": [(0.205, 0.575), (0.262, 0.575), (0.262, 0.675), (0.215, 0.675)], "depth": 0.02,
             "layers": [("dark", None, -0.015)]},
            {"end": -1, "outline": [(-0.4, 0.235, 0.03), (0.4, 0.235, 0.03), (0.42, 0.34, 0.03), (-0.42, 0.34, 0.03)], "both": False, "depth": 0.05,
             "layers": [("dark", None, -0.045)]},
            {"end": -1, "outline": [(0.46, 0.245, 0.03), (0.68, 0.25, 0.03), (0.69, 0.33, 0.03), (0.48, 0.335, 0.03)], "depth": 0.03,
             "layers": [("dark", None, -0.025)]},
            {"end": 1, "outline": [(-0.31, 0.575, 0.03), (0.31, 0.575, 0.03), (0.31, 0.735, 0.03), (-0.31, 0.735, 0.03)], "both": False, "depth": 0.022,
             "layers": [("paint", None, -0.02)]},
            {"end": 1, "outline": [(0.36, 0.665), (0.9, 0.67), (0.9, 0.835), (0.36, 0.84)], "depth": 0.02, "reach": 1.99,
             "layers": [("red", [(0.36, 0.665), (0.9, 0.67), (0.9, 0.765), (0.36, 0.765)], 0.003),
                        ("white", [(0.36, 0.77), (0.52, 0.77), (0.52, 0.84), (0.36, 0.84)], 0.003),
                        ("amber", [(0.525, 0.77), (0.9, 0.77), (0.9, 0.835), (0.525, 0.84)], 0.003)]},
        ],
        "bands": [
            {"axis": "x", "outline": [(-0.97, 0.44), (0.95, 0.455), (0.95, 0.5), (-0.97, 0.485)], "lift": 0.011, "material": "trim"},
            {"axis": "ends", "outline": [(-3, 0.42), (-1.65, 0.42), (-1.65, 0.468), (-3, 0.468)], "lift": 0.013, "material": "trim"},
            {"axis": "ends", "outline": [(1.6, 0.45), (3, 0.45), (3, 0.5), (1.6, 0.5)], "lift": 0.013, "material": "trim"},
            {"axis": "x", "outline": [(-1.05, 0.16), (1.05, 0.16), (1.05, 0.225), (-1.05, 0.225)], "lift": 0.012, "material": "trim"},
        ],
        "details": e36_details,
    },
}


def collect(car):
    """One triangle list per material, with quantised positions and normals."""
    out = {}
    graph = bpy.context.evaluated_depsgraph_get()
    for obj in car.parts:
        data = obj.evaluated_get(graph).to_mesh()
        data.calc_loop_triangles()
        data.calc_normals_split()
        place, turn = obj.matrix_world, obj.matrix_world.to_3x3().inverted().transposed()
        verts, index, seen = out.setdefault(obj["part"], ([], [], {}))
        for tri in data.loop_triangles:
            if tri.area < 1e-9:
                continue
            for corner, normal in zip(tri.vertices, tri.split_normals):
                p, n = place @ data.vertices[corner].co, (turn @ Vector(normal)).normalized()
                key = (round(p.x * 8000), round(p.z * 8000), round(-p.y * 8000), round(n.x * 120), round(n.z * 120), round(-n.y * 120))
                if key not in seen:
                    seen[key] = len(verts)
                    verts.append(key)
                index.append(seen[key])
    return {name: (verts, index) for name, (verts, index, _) in out.items()}


def pack(parts):
    import struct
    body = {}
    for name, (verts, index) in parts.items():
        blob = b"".join(struct.pack("<3h", *p[:3]) for p in verts) + b"".join(struct.pack("<3b", *p[3:]) for p in verts)
        blob += b"\0" * (len(blob) % 2) + b"".join(struct.pack("<H", i) for i in index)
        assert len(verts) < 65536
        body[name] = [len(verts), len(index), base64.b64encode(blob).decode()]
    return body


def render(car, folder):
    """Studio pictures for checking the shape."""
    tones = {"paint": (0.045, 0.1, 0.3, 0.3, 0.35), "glass": (0.01, 0.014, 0.016, 0, 0.04), "lens": None, "trim": (0.012, 0.012, 0.013, 0, 0.6), "dark": (0.004, 0.004, 0.004, 0, 0.9),
             "chrome": (0.8, 0.8, 0.8, 1, 0.12), "red": (0.4, 0.004, 0.006, 0, 0.1), "amber": (0.7, 0.2, 0.01, 0, 0.1), "white": (0.8, 0.8, 0.76, 0, 0.15), "lamp": (1, 0.96, 0.86, 0, 0.1)}
    for obj in car.parts:
        name = obj["part"]
        mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
        mat.use_nodes = True
        node = mat.node_tree.nodes["Principled BSDF"]
        if tones[name] is None:
            node.inputs["Alpha"].default_value = 0.12
            node.inputs["Roughness"].default_value = 0.02
        else:
            node.inputs["Base Color"].default_value = (*tones[name][:3], 1)
            node.inputs["Metallic"].default_value, node.inputs["Roughness"].default_value = tones[name][3:]
        if name == "paint":
            node.inputs["Coat Weight"].default_value = 1
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    scene = bpy.context.scene
    spec = cars[car.kind]
    extra = []
    for z in spec["axles"]:
        for f in (1, -1):
            bpy.ops.mesh.primitive_cylinder_add(radius=spec["wheel"], depth=0.2, vertices=48, rotation=(0, math.pi / 2, 0), location=v(f * 0.735, spec["wheel"], z))
            extra.append(bpy.context.object)
            extra[-1].data.materials.append(bpy.data.materials["trim"])
            bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=0.205, vertices=48, rotation=(0, math.pi / 2, 0), location=v(f * 0.735, spec["wheel"], z))
            extra.append(bpy.context.object)
            extra[-1].data.materials.append(bpy.data.materials["chrome"])
    bpy.ops.mesh.primitive_plane_add(size=60)
    extra.append(bpy.context.object)
    for spot, size, power in (((4, 5, 5), 4, 500), ((-6, 2, 3), 3, 260), ((0, -6, 4), 4, 380)):
        bpy.ops.object.light_add(type="AREA", location=spot)
        light = bpy.context.object
        light.data.size, light.data.energy = size, power
        light.rotation_euler = (Vector((0, 0, 0.5)) - Vector(spot)).to_track_quat("-Z", "Y").to_euler()
        extra.append(light)
    world = scene.world or bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.6, 0.68, 0.78, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
    scene.render.engine = "CYCLES"
    scene.cycles.samples, scene.cycles.use_denoising = 24, False
    scene.render.resolution_x, scene.render.resolution_y = 800, 450
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    extra.append(camera)
    scene.camera = camera
    camera.data.lens = 50
    for name, spot in (("front", (3.6, 1.5, -5.4)), ("back", (3.6, 1.6, 5.4)), ("side", (6.9, 1.0, 0)), ("nose", (0.6, 0.9, -5.6))):
        camera.location = v(*spot)
        camera.rotation_euler = (v(0, 0.58, 0) - camera.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(Path(folder) / f"{car.kind}-{name}.png")
        bpy.ops.render.render(write_still=True)
    for obj in extra:
        bpy.data.objects.remove(obj)


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    folder = None
    if "--render" in args:
        at = args.index("--render")
        folder = args[at + 1]
        del args[at:at + 2]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    out = {}
    for kind in args or cars:
        car = build(kind, cars[kind])
        parts = collect(car)
        out[kind] = pack(parts)
        print("CAR", kind, sum(len(i) // 3 for _, i in parts.values()), "triangles", {n: len(i) // 3 for n, (_, i) in parts.items()}, len(json.dumps(out[kind])) // 1024, "KB")
        if folder:
            render(car, folder)
        for obj in list(bpy.data.objects):
            bpy.data.objects.remove(obj)
    for name, spec in ({} if args else wheels).items():
        parts = collect(wheel(name, spec))
        out[name] = pack(parts)
        print("WHEEL", name, sum(len(i) // 3 for _, i in parts.values()), "triangles", len(json.dumps(out[name])) // 1024, "KB")
    if not args:
        text = "// Car bodies modelled in Blender. Generated by tools/make_cars.py. Never edit by hand.\n"
        text += "// Each part: number of vertices, number of indices, then positions (1/8000 m), normals and indices.\n"
        (root / "src/carbodies.js").write_text(text + "const carBodies = " + json.dumps(out, separators=(",", ":")) + ";\n", encoding="utf-8")


main()
