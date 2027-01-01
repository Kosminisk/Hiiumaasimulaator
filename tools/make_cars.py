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
from mathutils import Matrix, Vector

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
    if mirror:
        if axis == "x":
            return prism(outline, axis, low, high), prism(outline, axis, -low, -high)
        return prism(outline, axis, low, high), prism([(-a, b) for a, b in outline], axis, low, high)
    n = len(outline)
    verts, faces = [], []
    for depth in (low, high):
        for a, b in outline:
            verts.append(v(depth, b, a) if axis == "x" else v(a, b, depth) if axis == "z" else v(a, depth, b))
    faces.append(list(range(n)))
    faces.append([n + i for i in range(n)][::-1])
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, n + i, n + j, j])
    obj = mesh_object("cutter", verts, faces, False)
    if volume(obj) < 0:
        obj.data.flip_normals()
    return obj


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
    edges = []
    for i in range(n):
        a, b = Vector(outline[i]), Vector(outline[(i + 1) % n])
        if (b - a).length > 1e-6:
            along = (b - a).normalized()
            edges.append((a + Vector((along.y, -along.x)) * sign * amount, along))
    while True:
        corners = []
        for i, (q, w) in enumerate(edges):
            p, u = edges[i - 1]
            cross = u.x * w.y - u.y * w.x
            corners.append(p + u * (((q - p).x * w.y - (q - p).y * w.x) / cross) if abs(cross) > 1e-3 else q)
        # An edge that turned around was swallowed by a tight corner.
        left = [(corners[(i + 1) % len(edges)] - corners[i]).dot(edges[i][1]) for i in range(len(edges))]
        if min(left) > -1e-6 or len(edges) < 4:
            return [tuple(c) for c in corners]
        edges.pop(left.index(min(left)))


def volume(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    size = bm.calc_volume(signed=True)
    bm.free()
    return size


def sticks_out(obj, skin):
    """Whether a cut left something outside the smooth skin of the car."""
    from mathutils.bvhtree import BVHTree
    bm = bmesh.new()
    bm.from_mesh(skin.data)
    tree = BVHTree.FromBMesh(bm)
    bm.free()
    for vertex in obj.data.vertices:
        spot, normal, _, gap = tree.find_nearest(vertex.co)
        if gap > 0.003 and (vertex.co - spot).dot(normal) > 0.5 * gap:
            return True
    return False


def boolean(obj, cutter, how="DIFFERENCE", within=None):
    """Cut or intersect with one closed cutter, or with a mirrored pair, one after the other."""
    pair = cutter if isinstance(cutter, tuple) else (cutter,)
    whole, halves = obj.data.copy(), []
    for one in pair:
        before, most = volume(obj), volume(one)
        for thorough in (False, True, False):
            if thorough is False and one.get("tried"):
                one.location.x += 0.0004  # Surfaces that touch exactly confuse the solver.
            one["tried"] = 1
            start = obj.data
            mod = obj.modifiers.new("cut", "BOOLEAN")
            mod.operation, mod.solver, mod.object, mod.use_self = how, "EXACT", one, thorough
            apply(obj)
            # The solver sometimes swallows the car or adds the cutter to it. The slower check then helps.
            after = volume(obj)
            low = before - most if how == "DIFFERENCE" else 0
            if obj.data.polygons and low - 3e-3 < after < min(before, most if how == "INTERSECT" else before) + 1e-4 and not (within and sticks_out(obj, within)):
                break
            obj.data = start
        else:
            raise RuntimeError(f"A cut went wrong: {how} {before:.4f} by {most:.4f} gave {after:.4f}")
        if how == "INTERSECT" and len(pair) > 1:
            halves.append(obj.data)
            obj.data = whole.copy()
        bpy.data.objects.remove(one)
    if halves:
        bm = bmesh.new()
        for half in halves:
            bm.from_mesh(half)
        bm.to_mesh(obj.data)
        bm.free()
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
        sharp = spec.get("sharp_shoulder", False)
        ring = [
            (0, floor, z), (0.42 * w, floor, z), (0.8 * w, floor, z),
            (0.955 * w, floor + 0.02, z), (0.985 * w, floor + 0.12, z), (w, (floor + crease) / 2 + 0.05, z),
            (w * 0.998, crease - 0.02, z),
            (w * (0.998 if sharp else 0.982), crease + 0.035, z),
            (w * (0.978 if sharp else 0.945), shoulder, z),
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
    shape = spec.get("cabin_curve")
    for y, front, back, w, bow_front, bow_back in spec["cabin"]:
        ring = [(0, y, front), (0.45 * w, y, front + bow_front * 0.2), (0.82 * w, y, front + bow_front * 0.66)]
        for t in (0.0, 0.1, 0.3, 0.55, 0.8, 0.94, 1.0):
            z = front + bow_front + (back - bow_back - front - bow_front) * t
            pull = 0.955 if t in (0.0, 1.0) else 0.995 if t in (0.1, 0.94) else 1.0
            ring.append((w * pull * (1 - 0.05 * max(0, t - 0.55) / 0.45), y, z))
        ring += [(0.82 * w, y, back - bow_back * 0.66), (0.45 * w, y, back - bow_back * 0.2), (0, y, back)]
        rings.append([shape(x, y, z) for x, y, z in ring] if shape else ring)
    crown = spec["crown"]

    def top(c, r, ring):
        side = ring[3 + r]
        x = (0, 0.45, 0.82)[c] * side[0]
        return x, side[1] + crown * (1 - (x / side[0]) ** 2) * math.sin(math.pi * r / 6) ** 0.5, side[2]

    def bottom(c, r, ring):
        side = ring[3 + r]
        return (0, 0.45, 0.82)[c] * side[0], side[1], side[2]

    return loft("cabin", rings, bottom, top, 2)


def shade_like(obj, skin, keep=0.42):
    """Thin out the mesh, then give it the normals of the smooth skin, so that cuts leave no dents in the paint."""
    if not obj.data.polygons:
        return obj
    if len(obj.data.polygons) > 60:
        mod = obj.modifiers.new("fewer", "DECIMATE")
        mod.ratio = keep
        apply(obj)
    mod = obj.modifiers.new("normals", "DATA_TRANSFER")
    mod.object = skin
    mod.use_loop_data = True
    mod.data_types_loops = {"CUSTOM_NORMAL"}
    mod.loop_mapping = "POLYINTERP_NEAREST"
    mod.use_max_distance = True
    mod.max_distance = 0.02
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
    car.spec = spec
    body, cabin = body_skin(spec), cabin_skin(spec)
    skin_body, skin_cabin = copy(body, kind + "-body-skin"), copy(cabin, kind + "-cabin-skin")

    def sheet(skin, material, outline, axis, low, high, lift, mirror=False, hole=None):
        """A piece of the skin inside an outline, moved out by `lift`, for frames, trims and seams."""
        piece = swell(copy(skin), lift)
        boolean(piece, prism(outline, axis, low, high, mirror), "INTERSECT")
        if hole:
            boolean(piece, prism(hole, axis, low, high, mirror))
        keep_outer(piece, skin, lift)
        shade_like(piece, skin)
        car.add(piece, material)

    def groove(outline, axis, low, high, mirror=False):
        """A shallow gap between two panels with a dark bottom."""
        cutter = prism(line(outline, 0.008), axis, low, high, mirror)
        for one in cutter if isinstance(cutter, tuple) else (cutter,):
            boolean(one, swell(copy(skin_body), -0.012))
        boolean(body, cutter, within=skin_body)
        sheet(skin_body, "dark", line(outline, 0.011), axis, low, high, -0.008, mirror)

    # ---- Lower body ----
    for z in spec["axles"]:
        bpy.ops.mesh.primitive_cylinder_add(radius=spec["arch"], depth=3, vertices=56, rotation=(0, math.pi / 2, 0), location=v(0, spec["wheel"] + 0.012, z))
        boolean(body, bpy.context.object, within=skin_body)
        # A thin rolled lip keeps the edge of the arch from looking like paper.
        lip = copy(skin_body)
        swell(lip, 0.006)
        ring = [(z + math.cos(a / 40 * 2 * math.pi) * (spec["arch"] + 0.02), spec["wheel"] + 0.012 + math.sin(a / 40 * 2 * math.pi) * (spec["arch"] + 0.02)) for a in range(40)]
        boolean(lip, prism(ring, "x", 0.55, 1.2, True), "INTERSECT")
        bpy.ops.mesh.primitive_cylinder_add(radius=spec["arch"] - 0.002, depth=3, vertices=56, rotation=(0, math.pi / 2, 0), location=v(0, spec["wheel"] + 0.012, z))
        boolean(lip, bpy.context.object)
        keep_outer(lip, skin_body, 0.006)
        shade_like(lip, skin_body)
        car.add(lip, spec["lip"])
    if spec["bed"]:
        z0, z1, x, floor = spec["bed"]
        boolean(body, prism(quad(z0, z1, floor, 2), "x", -x, x), within=skin_body)
    if not spec["open"]:
        # No painted deck inside the cabin.
        boolean(body, swell(copy(skin_cabin), -0.045), within=skin_body)
    else:
        z0, z1, x, floor = spec["open"]
        boolean(body, prism(soften(quad(z0, z1, floor, 2), 0.08), "x", -x, x), within=skin_body)
    for outline in spec["side_gaps"]:
        boolean(body, prism(line(outline), "x", 0.6, 1.2, True), within=skin_body)
    for outline in spec["top_gaps"]:
        groove(outline, "y", 0.62, 1.4, outline[0][0] > 0.01 or outline[-1][0] > 0.01)
    if spec["lid"]:
        groove(spec["lid"], "z", spec["L"] / 2 - 0.4, 3)
    holes = []
    for one in spec["insets"]:
        # A recess with its own lens or grille: outline, side of the car, material, depth.
        if len(one["outline"]) < 3:
            continue
        rim = soften(one["outline"], one.get("round", 0.015))
        front = one["end"] < 0
        reach = one.get("reach", min(1.9, spec["L"] / 2 - 0.475) if front else 1.9)  # How far a lamp wraps round the corner.
        z0, z1 = (-3, -reach) if front else (reach, 3)
        cutter = prism(grow(rim, 0.004), "z", z0, z1, one.get("both", True))
        for half in cutter if isinstance(cutter, tuple) else (cutter,):
            boolean(half, swell(copy(skin_body), -one.get("depth", 0.03)))
        boolean(body, cutter, within=skin_body)
        for material, inner, lift in one["layers"]:
            shape = rim if inner is None else soften(inner, one.get("round", 0.015))
            sheet_ = swell(copy(skin_body), lift)
            boolean(sheet_, prism(shape, "z", z0, z1, one.get("both", True)), "INTERSECT")
            keep_outer(sheet_, skin_body, lift)
            shade_like(sheet_, skin_body)
            car.add(sheet_, material)
        holes.append((grow(rim, 0.004), z0, z1, one.get("both", True)))
        if one.get("frame"):
            material, width, lift = one["frame"]
            sheet(skin_body, material, grow(rim, width), "z", z0, z1, lift, one.get("both", True), rim)
    if spec["flap"]:
        # Fuel filler on the right side.
        z, y, r = spec["flap"]
        ring = soften(quad(z - r, z + r, y - r * 0.85, y + r * 0.85), r * 0.6)
        sheet(skin_body, "dark", grow(ring, 0.004), "x", 0.5, 1.2, 0.0008, False, ring)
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
        if one.get("holes"):
            for rim, z0, z1, both in holes:
                if (z0 < 0) == (one["outline"][0][0] < -2) and min(y for _, y in rim) < max(y for _, y in one["outline"]):
                    boolean(band, prism(rim, "z", z0, z1, both))
        shade_like(band, skin_body)
        car.add(band, one["material"])

    # ---- Glasshouse ----
    windows = []
    for outline in spec["side_glass"]:
        windows.append((soften(outline, 0.03), "x", 0.2, 1.2, True))
    windows.append((soften(spec["windscreen"], 0.05), "z", -3, spec["split"][0], False))
    if spec["open"]:
        windows = windows[-1:]
    else:
        windows.append((soften(spec["rear_glass"], 0.05), "z", spec["split"][1], 3, False))
    if not spec["open"]:
        # Moulding around the side windows and black pillars between the doors.
        glass = spec["side_glass"]
        ring = soften([glass[0][0], glass[-1][1], glass[-1][2], glass[0][3]], 0.03)
        sheet(skin_cabin, spec["moulding"], grow(ring, 0.014), "x", 0.2, 1.2, 0.004, True, grow(ring, 0.002))
        if not spec["tall"] and not spec["boxy"]:
            for a, b in zip(glass, glass[1:]):
                sheet(skin_cabin, "trim", [a[1][:2], b[0][:2], b[3][:2], a[2][:2]], "x", 0.2, 1.2, 0.002, True)
    shell = cabin
    hollow = swell(copy(skin_cabin), -0.035)
    boolean(shell, hollow, within=skin_cabin)
    if spec["open"]:
        # Only the frame of the windscreen stays.
        (z0, z1), y0, y1 = spec["F"], spec["belt"], spec["H"]
        boolean(shell, prism([(-2, y0 - 0.2), (z0 + 0.2, y0 - 0.2), (z0 + 0.33, y0), (z1 + 0.27, y1 - 0.07), (z1 + 0.17, 2), (-2, 2)], "x", -1.2, 1.2), "INTERSECT", within=skin_cabin)
    windows = [w[:4] for w in windows] + [(rim, axis, -high, -low) for rim, axis, low, high, mirror in windows if mirror]
    for rim, axis, low, high in windows:
        boolean(shell, prism(rim, axis, low, high), within=skin_cabin)
        glass = swell(copy(skin_cabin), -0.006)
        boolean(glass, prism(grow(rim, 0.003), axis, low, high), "INTERSECT")
        keep_outer(glass, skin_cabin, -0.006)
        shade_like(glass, skin_cabin)
        car.add(glass, "glass")
        seal = swell(copy(skin_cabin), -0.0035)
        boolean(seal, prism(grow(rim, 0.004), axis, low, high), "INTERSECT")
        boolean(seal, prism(grow(rim, -0.016), axis, low - 0.1, high + 0.1))
        keep_outer(seal, skin_cabin, -0.0035)
        area = [sum(face.area for face in obj.data.polygons) for obj in (seal, glass)]
        if not 0 < area[0] < area[1] * 0.6:
            raise RuntimeError("No seal around a window of " + kind)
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
    return -place.y if hit else None


def on_side(skin, y, z):
    hit, place, _, _ = skin.ray_cast(v(3, y, z), Vector((-1, 0, 0)))
    return place.x if hit else None


def mix(a, b, t):
    return a + (b - a) * t


def plate_spots(k, skin):
    """Height and depth of the front and the rear number plate."""
    low = lambda y, back: max((abs(p.co.y) for p in skin.data.vertices if abs(p.co.x) < 0.25 and abs(p.co.z - y) < 0.12 and (p.co.y < 0) == back), default=k["L"] / 2)
    return (k["plates"][0], -low(k["plates"][0], False) - 0.034), (k["plates"][1], low(k["plates"][1], True) + 0.006)



def lower_fascia(car, skin, span, drop, depth, material):
    """A closed, curved lower bumper with its ends tucked into the original skin."""
    spec = car.spec
    top = min(spec["plates"][0] - 0.075, spec["low"] + 0.14)
    if spec["fog"]:
        top = min(top, spec["fog"][1] - 0.043)
    rings = []
    for i in range(-8, 9):
        u = i / 8
        x = u * spec["W"] * span
        y = top - 0.027 * u * u
        z = on_nose(skin, x, max(y, spec["low"] + 0.028))
        if z is None:
            continue
        taper = 1 - 0.72 * abs(u) ** 3
        bottom = max(spec["low"] - 0.017, y - drop * taper)
        rings.append([v(x, y, z + 0.022), v(x, y, z - depth * taper),
                      v(x, bottom, z - depth * taper * 0.73), v(x, bottom + 0.009, z + 0.022)])
    if len(rings) > 2:
        cargo_strip(car, "lower bumper", rings, material)


def roof_deflector(car, skin, z, width, rise, length):
    """Build a cambered roof-edge spoiler on the fitted roof points."""
    rings = []
    for i in range(-8, 9):
        u = i / 8
        x = u * width
        hit, p, _, _ = skin.ray_cast(v(x, 4, z), Vector((0, 0, -1)))
        if not hit:
            continue
        y = p.z
        lift = rise * (1 - 0.66 * u * u)
        rings.append([v(x, y - 0.015, z - 0.055), v(x, y + lift, z - 0.03),
                      v(x, y + lift + 0.014, z + length), v(x, y + lift - 0.014, z + length)])
    if len(rings) > 2:
        cargo_strip(car, "roof deflector", rings, "paint")


def utility_sill(car, skin, height, thickness):
    """A boxed protective rocker below the doors, ending before the wheel openings."""
    spec = car.spec
    first = spec["axles"][0] + spec["arch"] + 0.08
    last = spec["axles"][1] - spec["arch"] - 0.08
    top = spec["low"] + height
    for side in (-1, 1):
        rings = []
        for i in range(13):
            f = i / 12
            z = mix(first, last, f)
            x = on_side(skin, top, z)
            if x is None:
                continue
            reach = thickness * (0.32 + 0.68 * math.sin(math.pi * f))
            rings.append([v(side * (x - 0.025), top, z), v(side * (x + reach), top - 0.021, z),
                          v(side * (x + reach * 0.68), spec["low"] + 0.025, z),
                          v(side * (x - 0.048), spec["low"] + 0.04, z)])
        if len(rings) > 2:
            cargo_strip(car, "protective rocker", rings, "trim")


def body_character(car, skin, cabin):
    # Width, drop and projection keep each bumper style in its own proportions.
    fascia = {
        "omega": (0.46, 0.10, 0.041, "paint"),
        "passat": (0.43, 0.09, 0.07, "trim"),
        "superb": (0.45, 0.085, 0.055, "trim"),
        "surf": (0.45, 0.09, 0.042, "trim"),
        "ponyche": (0.42, 0.068, 0.082, "paint"),
        "vito": (0.46, 0.115, 0.058, "trim"),
        "van": (0.46, 0.15, 0.068, "trim"),
        "pickup": (0.425, 0.12, 0.07, "chrome"),
        "hatch": (0.43, 0.115, 0.07, "paint"),
        "sedan": (0.43, 0.10, 0.036, "dark"),
    }.get(car.kind)
    if fascia:
        lower_fascia(car, skin, *fascia)
    if car.kind in ("surf", "vito", "van", "pickup", "sedan"):
        height = 0.18 if car.kind in ("van", "pickup") else 0.14
        utility_sill(car, skin, height, 0.048)
    if car.kind == "pickup":
        # Caps protect the exposed upper edges of both load-bed sidewalls.
        z0, z1, inner, _ = car.spec["bed"]
        for side in (-1, 1):
            rings = []
            for i in range(13):
                t = i / 12
                z = mix(z0 + 0.09, z1 - 0.08, t)
                x = side * (inner + 0.064)
                hit, p, _, _ = skin.ray_cast(v(x, 4, z), Vector((0, 0, -1)))
                if not hit:
                    continue
                lift = 0.024 + 0.021 * math.sin(math.pi * t)
                rings.append([v(x - 0.038, p.z - 0.012, z), v(x - 0.038, p.z + lift, z),
                              v(x + 0.038, p.z + lift, z), v(x + 0.038, p.z - 0.012, z)])
            if len(rings) > 2:
                cargo_strip(car, "bed rail cap", rings, "trim")
    if car.kind == "surf":
        # Raised traction pad near the fin, visible above the rear of the roof.
        for i in range(3):
            car.box("dark", 0, car.spec["H"] + 0.128, 1.18 + i * 0.12,
                    0.38 - i * 0.045, 0.011, 0.11, 0.018)
    if car.kind == "superb":
        roof_deflector(car, cabin, 1.83, 0.57, 0.064, 0.19)
    if car.kind == "hatch":
        roof_deflector(car, cabin, 1.47, 0.50, 0.088, 0.21)
    if car.kind == "ponyche":
        roof_deflector(car, skin, 1.91, 0.55, 0.10, 0.19)


def details(car, skin, cabin):
    """Lamps, grille bars, mirrors, handles, wipers, pipes and badge, placed on the finished skins."""
    k = car.spec
    half = k["W"] / 2
    for x, y, r in k["bulbs"]:
        z = on_nose(skin, x, y)
        # A polished bowl with a ring at its edge and a round glass in the middle.
        for f in (1, -1):
            for material, profile, steps in (
                ("chrome", [(r * 1.02, -0.022), (r * 1.02, 0.001), (r * 0.94, 0.003), (r * 0.9, -0.002), (r * 0.78, -0.013), (r * 0.56, -0.022), (r * 0.5, -0.02), (r * 0.48, -0.026)], 24),
                ("lamp", [(r * 0.48, -0.024), (r * 0.42, -0.014), (r * 0.24, -0.007), (0.0005, -0.005)], 16)):
                bowl = lathe(profile, steps)
                bowl.rotation_euler, bowl.location = (0, 0, math.pi / 2), v(x * f, y, z + 0.017)
                car.add(bowl, material)
    for (x0, x1, y0, y1), style in k["grilles"]:
        mirrored = x0 > 0
        if style == "up":
            n = max(3, round((x1 - x0) / 0.027))
            for i in range(n):
                x = mix(x0, x1, (i + 0.5) / n)
                car.box("chrome", x, (y0 + y1) / 2, on_nose(skin, x, (y0 + y1) / 2) + 0.012, 0.006, (y1 - y0) * 0.8, 0.012, 0, both=mirrored)
        else:
            n = max(2, round((y1 - y0) / 0.045))
            for i in range(n):
                y = mix(y0, y1, (i + 0.5) / n)
                for j in range(6):
                    x = mix(x0, x1, (j + 0.5) / 6)
                    car.box("chrome", x, y, on_nose(skin, x, y) + 0.01, (x1 - x0) / 6 + 0.004, 0.009, 0.012, 0, both=mirrored)
    if k["fog"]:
        x, y = k["fog"]
        car.disc("lamp", x, y, on_nose(skin, x, y) + 0.012, 0.034, 0.02, both=True, steps=16)
    if k["intake"]:
        # Slats in the lower air intake.
        w = half * 0.48
        for i in range(3):
            y = k["low"] + 0.085 + i * 0.028
            for j in range(8):
                x = mix(-w, w, (j + 0.5) / 8)
                car.box("trim", x, y, on_nose(skin, x, y) + 0.012, w / 4 + 0.004, 0.007, 0.02, 0)
    k["plate_spots"] = plate_spots(k, skin)
    if "roof_spoiler_z" in k:
        z = k["roof_spoiler_z"]
        hit, point, _, _ = cabin.ray_cast(v(0, 4, z), Vector((0, 0, -1)))
        if not hit:
            raise ValueError(f"{car.kind}: missing roof under spoiler")
        k["roof_spoiler_mount"] = (point.z + 0.006, z)
    for (y, z), end in zip(k["plate_spots"], (-1, 1)):
        car.box("trim", 0, y, z - end * 0.011, 0.532, 0.134, 0.018, 0.006)
    y = k["plates"][1] + 0.088
    z = on_nose(skin, 0, y, True)
    if not k["tall"] and not k["boxy"] and z:
        car.box(k["moulding"] if k["moulding"] == "chrome" else "paint", 0, y, z + 0.004, 0.56, 0.02, 0.024, 0.006)
    if not k["open"] and not k["profile"]:
        # High brake light above the rear window.
        y = k["H"] - 0.075
        z = on_nose(cabin, 0, y, True)
        if z:
            car.box("red", 0, y, z + 0.001, 0.26, 0.016, 0.014, 0.004)
    if not k["boxy"]:
        # Fins under the rear bumper, washer jets on the bonnet and a short aerial on the roof.
        for x in (0.09, 0.27):
            y = k["low"] + 0.15
            car.box("trim", x, y - 0.01, on_nose(skin, x, y, True) + 0.005, 0.012, 0.08, 0.07, 0.003, both=True)
        z = k["F"][0] - 0.1
        car.box("trim", 0.3, spline(k["deck"], z)[0] + 0.001, z, 0.03, 0.014, 0.03, 0.005, both=True)
    if not k["open"]:
        z = k["R"][1] - 0.22
        hit, top, _, _ = cabin.ray_cast(v(0, 4, z), Vector((0, 0, -1)))
        if hit:
            car.box("trim", 0, top.z + 0.012, z, 0.03, 0.03, 0.1, 0.01)
            car.box("trim", 0, top.z + 0.1, z + 0.09, 0.006, 0.2, 0.006, 0, tilt=-0.75)
    for y, back in k["badges"]:
        z = on_nose(skin, 0, y, back)
        if z is not None:
            car.disc("chrome", 0, y, z, 0.04, 0.012, steps=20)
    # Mirrors stand on the door in front of the first window.
    y, z = k["belt"] + 0.075, k["window"] + 0.07
    x = half + 0.055
    big = k["tall"]
    car.box("paint", x, y + big * 0.05, z, 0.2, 0.125 + big * 0.12, 0.1, 0.035, turn=-0.18, both=True)
    # Rubber gasket between the painted mirror shell and the inset glass.
    mirror_y = y + 0.003 + big * 0.05
    car.box("dark", x + 0.003, mirror_y, z + 0.052,
            0.181, 0.109 + big * 0.12, 0.008, 0.008, turn=-0.18, both=True)
    car.box("chrome", x + 0.003, mirror_y, z + 0.055,
            0.162, 0.09 + big * 0.12, 0.006, 0.004, turn=-0.18, both=True)
    car.box("trim", half - 0.05, y - 0.05, z, 0.14, 0.03, 0.07, 0.01, both=True)
    car.box("trim", x, y - 0.05 - big * 0.01, z, 0.17, 0.03, 0.085, 0.012, turn=-0.18, both=True)
    if not k["boxy"]:
        car.box("amber", x + 0.035, y + 0.012 + big * 0.05, z - 0.051, 0.1, 0.014, 0.014, 0.004, turn=-0.18, both=True)
    y = k["belt"] - 0.15
    for z in k["handles"]:
        x = on_side(skin, y, z)
        car.box("dark", x - 0.004, y, z, 0.012, 0.055, 0.21, 0.004, both=True)
        car.box(k["handle"], x + 0.008, y, z, 0.022, 0.034, 0.19, 0.009, both=True)
    y, z = k["belt"] - 0.28, k["axles"][0] + k["arch"] + 0.09
    car.box("amber", on_side(skin, y, z) + 0.002, y, z, 0.01, 0.022, 0.055, 0.003, both=True)
    for x, y in k["pipes"]:
        z = k["L"] / 2 - 0.2
        # The rolled lip turns into a hollow chamber instead of ending in a flat cap.
        profile = [(0.029, -0.170), (0.029, 0.157), (0.031, 0.163), (0.030, 0.170),
                   (0.025, 0.170), (0.023, 0.165), (0.023, 0.109), (0.024, -0.170)]
        tip = lathe([*profile, profile[0]], 20)
        tip.rotation_euler.z = -math.pi / 2
        tip.location = v(x, y, z)
        car.add(tip, "chrome")
        car.disc("dark", x, y, z + 0.111, 0.024, 0.004, steps=20)
    for x0, x1 in ((-0.65, 0.0), (0.02, 0.62)):
        points = []
        for t in range(6):
            x, y = half * mix(x0, x1, t / 5), k["glass"] + 0.012 + 0.03 * t / 5
            z = on_nose(cabin, x, y)
            points.append((x, y, (z if z is not None else k["F"][0]) - 0.012))
        for a, b in zip(points, points[1:]):
            m = [(a[i] + b[i]) / 2 for i in range(3)]
            car.box("trim", *m, math.dist(a, b) + 0.01, 0.014, 0.01, 0, turn=math.atan2(-(b[2] - a[2]), b[0] - a[0]))
    if k["extra"]:
        k["extra"](car, skin, cabin, k)
    body_character(car, skin, cabin)


def quad(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def plan(L, W, H, base, nose, wheel, deck, F, R, belt, end, pillars, head, rear, **more):
    """Turn the numbers read from a drawing into cages and cutters.

    L, W, H, base: length, width, height and wheelbase; nose: front overhang; deck: (z, y) along the top
    of the body; F and R: windscreen and rear window, z at the foot and at the roof; belt: foot of the side
    windows; end: rear edge of the last side window at the belt and at the roof; pillars: z between windows.
    """
    k = dict(L=L, W=W, H=H, wheel=wheel, belt=belt, F=F, R=R, arch=wheel + 0.058, low=0.175, strip=None, bow=(0.3, 0.2), tall=0, lean=(0.906, 0.898, 0.833, 0.735, 0.63),
             bulbs=(), grilles=(), fog=None, badges=(), pipes=(), handle="paint", extra=None, bed=None, open=None, blind=(), intake=True, amber=None, lip="paint", bows=(0.25, 0.15), style="five", plates=(0.39, 0.66), boxy=False, moulding="trim", bumper=True, profile=None, flap=None, lid=None, deck=deck)
    k.update(more)
    half, front, tail, low = W / 2, -L / 2 + 0.025, L / 2 - 0.025, k["low"]
    k["axles"] = axles = (-L / 2 + nose, -L / 2 + nose + base)
    arch = k["arch"]
    # Sections of the body.
    rows = []
    stops = [(front, 0.907, 0.04), (front + 0.07, 0.936, 0.015), (front + 0.33, 0.973, 0.01), (front + 0.64, 0.992, 0.005)]
    n = 5
    stops += [(mix(front + 1.04, tail - 0.79, i / (n - 1)), 1, 0) for i in range(n)]
    stops += [(tail - 0.39, 0.976, 0.04), (tail - 0.09, 0.943, 0.075), (tail, 0.915, 0.1)]
    for z, wide, up in stops:
        if k["boxy"]:
            wide = 1 - (1 - wide) * 0.45
        top = spline(deck, z)[0]
        shoulder = top - (0.03 if k["boxy"] else 0.05)
        crease = low + up + (shoulder - low - up) * 0.76
        w = half * wide * (1 + k.get("hips", 0) * math.exp(-(((z - axles[1]) / 0.5) ** 2)))
        rows.append((z, w, low + up, crease, shoulder, top - 0.018, top))
    k["body"] = rows
    k["nose"], k["tail"] = more.get("nose_push", (-0.012, -0.018, -0.012, -0.004)), more.get("tail_push", (0.008, 0.02, 0.02, 0.006))
    # Rings of the glasshouse.
    h = H - 0.027 - belt
    f_at = lambda t: mix(F[0], F[1], t / 0.86)
    r_at = lambda t: mix(R[0], R[1], t / 0.86)
    bf, bb = k["bows"]
    lean = k["lean"]
    k["cabin"] = [(belt - 0.09, f_at(-0.2), min(r_at(-0.2), tail - 0.02), half * lean[0], bf * 1.03, bb), (belt, F[0], R[0], half * lean[1], bf, bb), (belt + 0.46 * h, f_at(0.46), r_at(0.46), half * lean[2], bf * 0.88, bb * 0.94),
                  (belt + 0.86 * h, F[1], R[1], half * lean[3], bf * 0.72, bb * 0.82), (belt + h, F[1] + 0.16, R[1] - min(0.15, abs(R[0] - R[1]) * 0.4 + 0.03), half * lean[4], bf * 0.56, bb * 0.7)]
    k["crown"], k["split"] = 0.03, (F[1] + 0.22, R[1] - 0.1)
    top = H - 0.088 - k["tall"] * 0.05
    t_top = 0.86 * (top - belt) / (0.86 * h)
    # Side windows between the pillars.
    a_low, a_top = f_at(0.02) + bf + 0.06, f_at(t_top) + bf * 0.72 + 0.05
    k["window"] = a_low
    edges = [(a_low, a_top)] + [(p, p + 0.05 * (1 - k["tall"])) for p in pillars] + [end]
    glass = []
    for i, (a, b) in enumerate(zip(edges, edges[1:])):
        if i in k["blind"]:
            continue
        g = 0.032 if i else 0
        e = 0.032 if i < len(edges) - 2 else 0
        glass.append([(a[0] + g, belt + 0.012), (b[0] - e, belt + 0.012 + 0.015), (b[1] - e, top, 0.03 if e else 0.09), (a[1] + g, top, 0.02 if g else 0.05)])
    k["side_glass"] = glass
    base_y = max(belt, spline(deck, F[0])[0]) + 0.012
    k["glass"] = base_y
    narrow = lambda y: half * (spline([(belt - 0.09, lean[0]), (belt, lean[1]), (belt + 0.46 * h, lean[2]), (belt + 0.86 * h, lean[3]), (belt + h, lean[4])], y)[0])
    k["windscreen"] = [(-narrow(base_y) * 0.87, base_y), (narrow(base_y) * 0.87, base_y), (narrow(top) * 0.86, top + 0.005), (-narrow(top) * 0.86, top + 0.005)]
    y = max(belt, spline(deck, min(R[0], tail - 0.05))[0]) + k.get("sill", 0.035)
    w = 0.75 if tail - R[0] > 0.3 else 0.82  # A saloon has wide rear pillars.
    k["rear_glass"] = [(-narrow(y) * w, y), (narrow(y) * w, y), (narrow(top) * w, top), (-narrow(top) * w, top)]
    # Gaps around doors, bonnet and boot.
    door = [a_low - 0.17] + list(k.get("doors", pillars))
    k["handles"] = [z - 0.14 for z in door[1:]]
    first = door[0]
    gaps = [[(first + 0.02, belt - 0.01), (first, belt - 0.2), (first, low + 0.12), (first + 0.04, low + 0.055), (door[1] - 0.06, low + 0.055), (door[1] - 0.01, low + 0.13), (door[1], belt - 0.3), (door[1], belt)]]
    for z in door[2:]:
        x0 = axles[1] - arch - 0.05
        gaps.append([(door[1], low + 0.055), (min(z, x0) - 0.04, low + 0.055), (min(z, x0), low + 0.12), (min(z, x0 + 0.04), low + 0.32), (z, belt - 0.18), (z, belt)])
    k["side_gaps"] = gaps
    hood = F[0] + 0.02
    k["top_gaps"] = [[(0, front + 0.105), (0.35 * half, front + 0.12), (0.61 * half, front + 0.17), (0.755 * half, front + 0.26), (0.82 * half, front + 0.5), (0.86 * half, hood - 0.35), (0.88 * half, hood)]]
    if tail - R[0] > 0.3 and not k["bed"]:
        k["top_gaps"].append([(0.835 * half, R[0] - 0.1), (0.835 * half, tail + 0.2)])
    insets = []
    if head:
        insets.append({"end": -1, "outline": head, "depth": 0.05, "reach": k.get("wrap", -front - 0.45), "round": k.get("soft", 0.02), "frame": ("dark", 0.005, 0.001), "layers": [("dark", None, -0.045), ("lens", None, -0.002)]})
    if k["amber"]:
        insets.append({"end": -1, "outline": k["amber"], "depth": 0.012, "reach": -front - 0.45, "layers": [("amber", None, 0.0)]})
    for (x0, x1, y0, y1), _ in k["grilles"]:
        r = 0.035 if x0 > 0 else 0.03
        insets.append({"end": -1, "outline": [(x, y, r) for x, y in quad(x0, x1, y0, y1)], "both": x0 > 0, "depth": 0.04, "frame": ("chrome", 0.01, 0.006), "layers": [("dark", None, -0.035)]})
    if k["intake"]:
        w, y = half * 0.48, low + 0.06
        insets.append({"end": -1, "outline": [(-w, y, 0.03), (w, y, 0.03), (w * 1.04, y + 0.105, 0.03), (-w * 1.04, y + 0.105, 0.03)], "both": False, "depth": 0.05, "layers": [("dark", None, -0.045)]})
        insets.append({"end": -1, "outline": [(w * 1.15, y + 0.01, 0.03), (w * 1.68, y + 0.015, 0.03), (w * 1.7, y + 0.095, 0.03), (w * 1.18, y + 0.1, 0.03)], "depth": 0.03, "layers": [("dark", None, -0.025)]})
        k["fog"] = (w * 1.42, y + 0.055)
    y = k["plates"][1]
    insets.append({"end": 1, "outline": [(x, yy, 0.03) for x, yy in quad(-0.31, 0.31, y - 0.08, y + 0.08)], "both": False, "depth": 0.022, "layers": [("paint", None, -0.02)]})
    outline, layers = rear
    insets.append({"end": 1, "outline": outline, "depth": 0.02, "reach": tail - k.get("tail_wrap", 0.2), "frame": ("dark", 0.005, 0.001),
                   "layers": [(m, shape, 0.003) for m, shape in layers] + [(m, grow(shape, -0.014), 0.009) for m, shape in layers if m == "red" and min(shape[2][1] - shape[0][1], shape[1][0] - shape[0][0]) > 0.05]})
    k["insets"] = insets
    bands = [{"axis": "x", "outline": quad(-1.2 + (axles[0] + axles[1]) / 2 - 0.1, 1.2 + (axles[0] + axles[1]) / 2 + 0.1, low - 0.02, low + 0.045), "lift": 0.012, "material": "trim"}]
    if k["strip"]:
        y = k.get("strip_y", 0.44)
        bands += [{"axis": "x", "outline": quad(axles[0] + arch + 0.03, axles[1] - arch - 0.03, y, y + 0.045), "lift": 0.011, "material": "trim"},
                  {"axis": "ends", "outline": quad(-3, axles[0] - arch + 0.06, y - 0.02, y + 0.03), "lift": 0.013, "material": k["strip"]},
                  {"axis": "ends", "outline": quad(axles[1] + arch - 0.06, 3, y + 0.01, y + 0.06), "lift": 0.013, "material": k["strip"]}]
    else:
        y = low + 0.3 + k["tall"] * 0.06
        bands += [{"axis": "ends", "outline": quad(-3, axles[0] - arch + 0.03, y, y + 0.007), "lift": 0.0015, "material": "dark"},
                  {"axis": "ends", "outline": quad(axles[1] + arch - 0.03, 3, y, y + 0.007), "lift": 0.0015, "material": "dark"}]
    if k["bumper"]:
        # Bumpers stand out from the body, with a dark lip below.
        y = low + 0.29 + k["tall"] * 0.06
        for one in bands:
            if k["strip"] and one["axis"] == "ends":
                one["lift"] = 0.022
        for quad_ in (quad(-3, axles[0] - arch + 0.03, low - 0.02, y), quad(axles[1] + arch - 0.03, 3, low - 0.02, y)):
            bands.append({"axis": "ends", "outline": quad_, "lift": 0.013, "material": "paint", "holes": True})
        bands += [{"axis": "ends", "outline": quad(-3, axles[0] - arch + 0.1, low - 0.02, low + 0.052), "lift": 0.024, "material": "trim"},
                  {"axis": "ends", "outline": quad(axles[1] + arch - 0.1, 3, low - 0.02, low + 0.2), "lift": 0.017, "material": "trim"}]
        x, y0, y1 = min(p[0] for p in outline) + 0.03, min(p[1] for p in outline) - 0.002, y + 0.03
        if y0 - y1 > 0.05 and not k["profile"]:
            k["lid"] = [(-x, y0), (-x, y1 + 0.03), (-x + 0.03, y1), (x - 0.03, y1), (x, y1 + 0.03), (x, y0)]
    if not k["open"]:
        k["flap"] = (axles[1] + 0.2, (wheel + arch + belt) / 2 + 0.035, 0.07)
    k["bands"] = bands
    k["details"] = details
    if k["badges"] == ():
        k["badges"] = ((spline(deck, front + 0.06)[0] - 0.012, False), (spline(deck, tail)[0] - 0.09, True))
    if not k["bulbs"] and head:
        xs = [p[0] for p in head]
        bulbs = []
        for t in (0.27, 0.62):
            # In the middle of the glass at this place, and small enough to stay behind it.
            x = min(xs) + (max(xs) - min(xs)) * t
            ys = [mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])) for a, b in zip(head, head[1:] + head[:1]) if (a[0] - x) * (b[0] - x) < 0]
            bulbs.append((x, sum(ys) / 2, min(0.066, (max(ys) - min(ys)) * 0.42)))
        k["bulbs"] = tuple(bulbs)
    return k


def tail_lamp(x0, x1, y0, y1, style="low"):
    """Outline and glass of a rear lamp. low: red below, white and amber above; wide: white line in red; tall: stacked."""
    out, g, h, w = quad(x0, x1, y0, y1), 0.003, y1 - y0, x1 - x0
    if style == "low":
        m = y0 + h * 0.57
        return out, [("red", quad(x0, x1, y0, m)), ("white", quad(x0, x0 + w * 0.3, m + g, y1)), ("amber", quad(x0 + w * 0.3 + g, x1, m + g, y1))]
    if style == "wide":
        a, b = y0 + h * 0.36, y0 + h * 0.56
        return out, [("red", quad(x0, x1, y0, a)), ("white", quad(x0, x0 + w * 0.42, a + g, b)), ("amber", quad(x0 + w * 0.42 + g, x1, a + g, b)), ("red", quad(x0, x1, b + g, y1))]
    a, b = y0 + h * 0.2, y0 + h * 0.42
    return out, [("white", quad(x0, x1, y0, a)), ("amber", quad(x0, x1, a + g, b)), ("red", quad(x0, x1, b + g, y1))]


def kidneys(x0, x1, y0, y1):
    return (((x0, x1, y0, y1), "up"),)


def paired_bumper_trim(car, skin, outline, bars=(), accent="trim"):
    """Build paired bumper inserts that follow the finished nose curvature."""
    reach = -car.spec["L"] / 2 + 0.6
    patches = [("dark", outline, 0.022)]
    patches.extend((accent, quad(x0, x1, y - 0.004, y + 0.004), 0.028) for x0, x1, y in bars)
    fog = car.spec["fog"]
    if fog:
        x, y = fog
        # The existing 34 mm radius fog lens needs clearance through the applique.
        clearance = [(x + 0.043 * math.cos(a * math.tau / 20),
                      y + 0.043 * math.sin(a * math.tau / 20)) for a in range(20)]
    for material, shape, lift in patches:
        cutter = prism(soften(shape, 0.012), "z", -3, reach, mirror=True)
        piece = surface(skin, cutter, lift)
        if fog:
            boolean(piece, prism(clearance, "z", -3.1, reach + 0.02, mirror=True))
        keep_outer(piece, skin, lift)
        shade_like(piece, skin)
        car.add(piece, material)


def omega_cabin_curve(x, y, z):
    """The upper roof rolls down into the swept pillars, unlike the belt line."""
    reach = min(1.0, abs(z - 0.38) / 1.21)
    upper = min(1.0, max(0.0, (y - 0.99) / 0.40))
    return x, y - 0.049 * reach ** 2 * upper ** 2, z


def omega_plan():
    """Rounded executive saloon with a long, softly falling boot lid."""
    k = plan(
        4.788, 1.785, 1.455, 2.73, 0.92, 0.314,
        [(-2.37, 0.70), (-2.26, 0.742), (-2.08, 0.794), (-1.84, 0.86),
         (-1.53, 0.916), (-1.12, 0.96), (-0.65, 0.999), (0.32, 1.011),
         (1.28, 1.001), (1.72, 0.986), (2.05, 0.964), (2.24, 0.927), (2.37, 0.881)],
        (-1.12, -0.22), (1.85, 1.05), 0.95, (1.50, 0.93), (0.18, 0.68),
        [(0.335, 0.574), (0.527, 0.555), (0.695, 0.566), (0.783, 0.606),
         (0.793, 0.651), (0.737, 0.696), (0.599, 0.708), (0.342, 0.681), (0.322, 0.650)],
        tail_lamp(0.42, 0.92, 0.677, 0.853, "wide"),
        bow=(0.445, 0.295), bows=(0.31, 0.23),
        lean=(0.919, 0.902, 0.814, 0.686, 0.59),
        nose_push=(0.019, -0.041, -0.031, 0.013),
        tail_push=(0.014, 0.027, 0.032, 0.024),
        cabin_curve=omega_cabin_curve, doors=(0.18, 0.88), wrap=1.71, soft=0.027, tail_wrap=0.33,
        extra=omega_trim, strip="trim", pipes=((-0.5, 0.27),), style="multi",
        plates=(0.4, 0.68), badges=((0.731, False), (0.826, True)))
    # The window cutters follow the rolled roof. Leave a strip of painted
    # metal above them so the black glass seal stays inside the roof edge.
    k["side_glass"] = [[(z, omega_cabin_curve(0, y, z)[1] - (0.008 if y > 1.2 else 0), *corner)
                       for z, y, *corner in pane] for pane in k["side_glass"]]
    for name in ("windscreen", "rear_glass"):
        k[name] = [(x, y - (0.023 if i >= 2 else 0)) for i, (x, y) in enumerate(k[name])]
    # The upper air opening has its own swept outline and contoured bars.
    grille = [(-0.299, 0.625), (-0.246, 0.588), (-0.117, 0.576), (0.0, 0.571),
              (0.117, 0.576), (0.246, 0.588), (0.299, 0.625), (0.275, 0.669),
              (0.148, 0.698), (0.0, 0.707), (-0.148, 0.698), (-0.275, 0.669)]
    k["omega_grille"] = grille
    k["insets"].insert(1, {"end": -1, "outline": grille, "both": False,
                          "depth": 0.055, "frame": ("chrome", 0.009, 0.004),
                          "layers": [("dark", None, -0.048)]})
    return k


def omega_trim(car, skin, cabin, k):
    """Horizontal blades follow the curved grille instead of spanning it flat."""
    reach = -k["L"] / 2 + 0.53
    grille = k["omega_grille"]
    for y, w in ((0.607, 0.258), (0.638, 0.274), (0.668, 0.242)):
        lift = -0.009
        blade = surface(skin, prism(quad(-w, w, y - 0.004, y + 0.004), "z", -3, reach), lift)
        boolean(blade, prism(soften(grille), "z", -3.1, reach + 0.01), "INTERSECT")
        keep_outer(blade, skin, lift)
        shade_like(blade, skin)
        car.add(blade, "chrome")
    # The flat registration plate needs a backing that meets the bowed bumper.
    y, plate = k["plate_spots"][0]
    back = max(on_nose(skin, x, y + off) for x in (-0.24, 0, 0.24) for off in (-0.042, 0.042)) + 0.006
    front = plate + 0.014
    if back > front:
        car.box("trim", 0, y, (front + back) / 2, 0.505, 0.111, back - front, 0.005)

    outline = [(0.51, 0.267), (0.708, 0.279), (0.741, 0.364), (0.500, 0.355)]
    paired_bumper_trim(car, skin, outline, [(0.532, 0.696, 0.334)], "chrome")


def passat_profile(*args, **kwargs):
    """Straighter front corners, a rising shoulder and a short, squared deck."""
    k = plan(*args, **kwargs)
    half = k["W"] / 2
    nose = k["body"][0][0]
    tail = k["body"][-1][0]
    profile = []
    for z, w, floor, crease, shoulder, edge, deck in k["body"]:
        front_weight = max(0, 1 - (z - nose) / 0.65)
        rear_weight = max(0, 1 - (tail - z) / 0.43)
        w += half * (0.055 * front_weight + 0.041 * rear_weight)
        floor -= 0.012 * front_weight
        crease += 0.028 * (z - nose) / (tail - nose)
        profile.append((z, w, floor, crease, shoulder + 0.014, edge, deck))
    k["body"] = profile
    k["sharp_shoulder"] = True
    k["crown"] = 0.039
    return k


def passat_trim(car, skin, cabin, k):
    """Estate roof rails and dark corner inlets below the upper grille."""
    rails(car, skin, cabin, k)
    outline = [(0.473, 0.254), (0.745, 0.261), (0.764, 0.393), (0.501, 0.401)]
    paired_bumper_trim(car, skin, outline,
                       [(0.504, 0.736, 0.315), (0.522, 0.75, 0.363)], "trim")


def superb_trim(car, skin, cabin, k):
    """Keep the estate rails and add bumper air curtains and a loading protector."""
    rails(car, skin, cabin, k)
    outlet = [(0.56, 0.272), (0.725, 0.285), (0.759, 0.395), (0.61, 0.367)]
    paired_bumper_trim(car, skin, outlet, [(0.605, 0.728, 0.334)], "chrome")
    # Broad rear scuff strip sits below the registration plate and hatch opening.
    outline = [(-0.49, 0.54), (0.49, 0.54), (0.53, 0.58), (-0.53, 0.58)]
    lift = 0.022
    piece = surface(skin, prism(soften(outline), "z", k["L"] / 2 - 0.5, 3), lift)
    keep_outer(piece, skin, lift)
    shade_like(piece, skin)
    car.add(piece, "chrome")


def rails(car, skin, cabin, k):
    """Roof rails of an estate."""
    x, a, b = k["W"] / 2 * k["lean"][4] * 0.98, k["F"][1] + 0.45, k["R"][1] - 0.1
    top = lambda z: cabin.ray_cast(v(x, 4, z), Vector((0, 0, -1)))[1].z
    n = 8
    for i in range(n):
        z0, z1 = mix(a, b, i / n), mix(a, b, (i + 1) / n)
        y0, y1 = top(z0) + 0.04, top(z1) + 0.04
        car.box("trim", x, (y0 + y1) / 2, (z0 + z1) / 2, 0.03, 0.022, z1 - z0 + 0.012, 0.006, tilt=math.atan2(y1 - y0, z1 - z0) * -1, both=True)
    for z in (a, (a + b) / 2, b):
        car.box("trim", x, top(z) + 0.012, z, 0.03, 0.05, 0.07, 0.006, both=True)


def surf_board(car, skin, cabin, k):
    """Two roof bars and Liis's board: a lens-shaped plate with a fin."""
    rails(car, skin, cabin, k)
    top = k["H"] + 0.05
    for z in (0.1, 1.0):
        car.box("trim", 0, top, z, 1.16, 0.035, 0.05, 0.01)
    side = [(0.27 * math.sin(math.pi * (i / 12)) ** 0.62, -0.95 + 2.7 * i / 12) for i in range(13)]
    outline = [(x, z) for x, z in side] + [(-x, z) for x, z in side[-2:0:-1]]
    for grown, y0, y1, tone in ((0, 0.02, 0.075, "white"), (0.004, 0.036, 0.052, "red")):
        car.add(prism(grow(outline, grown), "y", top + y0, top + y1), tone)
    car.add(prism([(1.42, top + 0.07), (1.62, top + 0.07), (1.68, top + 0.27), (1.6, top + 0.26)], "x", -0.008, 0.008), "trim")
    # Webbing wraps over the board above each crossbar and closes at one edge.
    for z in (0.1, 1.0):
        width = 0.54 * math.sin(math.pi * (z + 0.95) / 2.7) ** 0.62
        car.box("dark", 0, top + 0.077, z, width + 0.006, 0.007, 0.045, 0.003)
        car.box("dark", width / 2, top + 0.044, z, 0.009, 0.065, 0.045, 0.003, both=True)
        car.box("chrome", width * 0.35, top + 0.084, z, 0.043, 0.012, 0.055, 0.004)
        car.box("trim", width * 0.35, top + 0.091, z, 0.026, 0.005, 0.033, 0.002)


def lada_extras(car, skin, cabin, k):
    """Chrome bumpers with rubber ends."""
    for end, z in ((-1, -k["L"] / 2 - 0.03), (1, k["L"] / 2 + 0.03)):
        car.box("chrome", 0, 0.44, z, k["W"] * 0.94, 0.11, 0.05, 0.02)
        car.box("trim", 0, 0.44, z + end * 0.022, k["W"] * 0.9, 0.035, 0.03, 0.01)
        car.box("trim", k["W"] * 0.475, 0.44, z - end * 0.09, 0.05, 0.115, 0.24, 0.02, both=True)


def van_doors(car, skin, cabin, k):
    """Hinges, handle and the rail of the sliding door."""
    x = on_side(skin, k["belt"] - 0.1, 1.4)
    car.box("dark", x, k["belt"] - 0.1, mix(k["handles"][0], k["L"] / 2, 0.62), 0.012, 0.025, 1.2, 0.004, both=True)
    y = k["belt"] - 0.2
    car.box("trim", 0.1, y, on_nose(skin, 0.1, y, True), 0.16, 0.04, 0.03, 0.01)


def bed_extras(car, skin, cabin, k):
    """Bed floor, hoop behind the cabin, side steps and a towing bar."""
    z0, z1, x, floor = k["bed"]
    car.box("dark", 0, floor + 0.004, (z0 + z1) / 2, x * 2 + 0.02, 0.01, z1 - z0 + 0.02, 0)
    for i in range(9):
        car.box("trim", mix(-x, x, (i + 0.5) / 9), floor + 0.012, (z0 + z1) / 2, 0.05, 0.012, z1 - z0 - 0.04, 0)
    top = k["H"] - 0.12
    for f in (1, -1):
        car.box("chrome", f * 0.62, (top + k["belt"]) / 2, z0 + 0.09, 0.055, top - k["belt"], 0.055, 0.02)
    car.box("chrome", 0, top, z0 + 0.09, 1.3, 0.055, 0.055, 0.02)
    car.box("chrome", k["W"] / 2 + 0.01, k["low"] - 0.01, (k["axles"][0] + k["axles"][1]) / 2, 0.09, 0.05, 1.7, 0.02, both=True)
    car.box("chrome", 0, 0.5, k["L"] / 2 + 0.02, k["W"] * 0.9, 0.12, 0.1, 0.03)


def van_cargo_details(car, skin, cabin, k):
    """External hinges and the split seam of the van's two rear doors."""
    van_doors(car, skin, cabin, k)
    for y in (k["belt"] - 0.32, k["belt"] - 0.13):
        x = k["W"] * 0.28
        z = on_nose(skin, x, y, True)
        if z is not None:
            car.box("trim", x, y, z + 0.008, 0.122, 0.041, 0.031, 0.005, both=True)
            car.box("chrome", x, y, z + 0.026, 0.063, 0.014, 0.011, 0, both=True)
    bottom, top = k["plates"][1] + 0.09, k["belt"] - 0.026
    step = (top - bottom) / 5
    for i in range(5):
        y = bottom + (i + 0.5) * step
        z = on_nose(skin, 0, y, True)
        if z is not None:
            car.box("dark", 0, y, z + 0.001, 0.009, step + 0.002, 0.008, 0)


def cargo_strip(car, name, rings, material="trim"):
    """Cap a four-sided strip fitted along a body panel."""
    verts = [point for ring in rings for point in ring]
    last = (len(rings) - 1) * 4
    faces = [[3, 2, 1, 0], [last + j for j in range(4)]]
    for i in range(len(rings) - 1):
        for j in range(4):
            nxt = (j + 1) % 4
            faces.append([i * 4 + j, i * 4 + nxt, (i + 1) * 4 + nxt, (i + 1) * 4 + j])
    car.add(mesh_object(name, verts, faces, False), material)


def vito_trim(car, skin, cabin, k):
    """Add the side rub strips and ribbed loading edge of the passenger van."""
    van_doors(car, skin, cabin, k)
    first, last = k["axles"][0] + k["arch"] + 0.14, k["axles"][1] - k["arch"] - 0.14
    y = k["low"] + 0.34
    for side in (-1, 1):
        rings = []
        for i in range(8):
            z = mix(first, last, i / 7)
            x = on_side(skin, y, z)
            if x is None:
                break
            cap = i in (0, 7)
            outer = x + (0.003 if cap else 0.015)
            h = 0.025 if cap else 0.034
            rings.append([v(side * (x - 0.01), y - h, z), v(side * outer, y - h, z),
                          v(side * outer, y + h, z), v(side * (x - 0.01), y + h, z)])
        if len(rings) == 8:
            cargo_strip(car, "side rub strip", rings)
    y = k["low"] + 0.29
    for i in range(-4, 5):
        x = i * 0.12
        z = on_nose(skin, x, y, True)
        if z is not None:
            car.box("trim", x, y, z + 0.025, 0.122, 0.035, 0.06, 0)
            car.box("trim", x, y + 0.022, z + 0.042, 0.094, 0.012, 0.018, 0)


def pickup_bed_trim(car, skin, cabin, k):
    """Protective upper bed edges and metal tie-down loops inside the bed."""
    bed_extras(car, skin, cabin, k)
    z0, z1, inner, floor = k["bed"]
    for side in (-1, 1):
        rings = []
        for i in range(8):
            z = mix(z0 + 0.17, z1 - 0.18, i / 7)
            points = []
            for x in (inner + 0.026, inner + 0.086):
                hit, point, _, _ = skin.ray_cast(v(x * side, 4, z), Vector((0, 0, -1)))
                if hit:
                    points.append(point.z)
            if len(points) != 2:
                break
            a, b = points
            x0, x1 = side * (inner + 0.026), side * (inner + 0.086)
            rings.append([v(x0, a - 0.005, z), v(x1, b - 0.005, z),
                          v(x1, b + 0.018, z), v(x0, a + 0.018, z)])
        if len(rings) == 8:
            cargo_strip(car, "bed edge cap", rings)
    for z in (z0 + 0.3, z1 - 0.27):
        for off in (-0.042, 0.042):
            car.box("chrome", inner - 0.023, floor + 0.076, z + off, 0.049, 0.017, 0.015, 0, both=True)
        car.box("chrome", inner - 0.05, floor + 0.076, z, 0.015, 0.017, 0.088, 0, both=True)


def hatch_tail_details(car, skin, cabin, k):
    """A shallow roof extension and a short rear-window wiper."""
    y = k["H"] - 0.061
    xs = [k["W"] * i / 20 for i in range(-6, 7)]
    edge = [(x, on_nose(cabin, x, y, True)) for x in xs]
    if all(z is not None for _, z in edge):
        front = [(x, z - 0.045) for x, z in edge]
        rear = [(x, z + 0.07) for x, z in reversed(edge)]
        car.add(prism(soften(front + rear, 0.022), "y", y, y + 0.021), "paint")
    y = k["belt"] + 0.18
    for x in (-0.135, -0.035, 0.065, 0.165):
        z = on_nose(cabin, x, y, True)
        if z is not None:
            car.box("trim", x, y, z + 0.005, 0.105, 0.022, 0.015, 0)
    z = on_nose(cabin, 0.2, y - 0.026, True)
    if z is not None:
        car.disc("trim", 0.2, y - 0.026, z + 0.008, 0.026, 0.021, steps=12)


def classic_sedan_details(car, skin, cabin, k):
    """Separate bumper overriders and pressed vents below the windscreen."""
    lada_extras(car, skin, cabin, k)
    for end in (-1, 1):
        z = end * (k["L"] / 2 + 0.058)
        car.box("trim", k["W"] * 0.225, 0.445, z, 0.072, 0.148, 0.066, 0.013, both=True)
    for col in range(6):
        x = 0.175 + col * 0.038
        z = k["F"][0] - 0.2 - col * 0.005
        hit, point, _, _ = skin.ray_cast(v(x, 4, z), Vector((0, 0, -1)))
        if hit:
            car.box("dark", x, point.z + 0.002, z, 0.021, 0.009, 0.095, 0, both=True)


def ponyche_extras(car, skin, cabin, k):
    """Ducktail spoiler, engine lid slats and paired lower cooling ducts."""
    outline = [(0.43, 0.278), (0.685, 0.283), (0.712, 0.32), (0.695, 0.371),
               (0.47, 0.396), (0.43, 0.368)]
    paired_bumper_trim(car, skin, outline, [(0.455, 0.682, 0.32), (0.455, 0.687, 0.355)])
    for i in range(6):
        z = 1.62 + i * 0.05
        y = spline(k["profile"], z)[0]
        car.box("dark", 0, y + 0.004, z, 0.86 - i * 0.03, 0.006, 0.02, 0, tilt=0.18)
    car.box("paint", 0, 0.835, 2.0, 1.0, 0.035, 0.17, 0.014, tilt=-0.1)
    car.box("red", 0, 0.826, 2.087, 0.4, 0.014, 0.01, 0.003)


def gills(car, skin, cabin, k):
    """Vents with three blades behind the front wheels."""
    z, y = -0.72, 0.64
    x = on_side(skin, y, z)
    car.box("dark", x - 0.004, y, z, 0.014, 0.11, 0.3, 0.005, both=True)
    for d in (-0.034, 0, 0.034):
        car.box("chrome", x + 0.004, y + d, z + 0.02, 0.01, 0.009, 0.22, 0.003, both=True)
    car.disc("chrome", x + 0.004, y, z - 0.1, 0.034, 0.008, axis="x", both=True, steps=16)


def wmb_face_line(car, skin, outline, width, material, *, back=False, lift=0.026):
    """A narrow moulding that follows both corners of the nose or tail.

    Sample the two edges on the actual skin. A strip placed from just one
    depth would float at the ends of the bumper on its curved corners.
    """
    side = 1 if back else -1
    points = []
    for a, b in zip(outline, outline[1:]):
        steps = max(1, math.ceil(math.dist(a, b) / 0.035))
        points.extend((mix(a[0], b[0], i / steps), mix(a[1], b[1], i / steps)) for i in range(steps))
    points.append(outline[-1])
    for mirror in (1, -1):
        verts, faces = [], []
        for i, (x, y) in enumerate(points):
            a, b = points[max(0, i - 1)], points[min(len(points) - 1, i + 1)]
            n = Vector((a[1] - b[1], b[0] - a[0])).normalized() * (width / 2)
            for across, depth in ((-1, lift), (1, lift), (1, lift - 0.024), (-1, lift - 0.024)):
                u, w = mirror * (x + n.x * across), y + n.y * across
                z = on_nose(skin, u, w, back)
                if z is None:
                    raise RuntimeError(f"{car.kind}: WMB moulding outside the skin at {u:.3f}, {w:.3f}")
                verts.append(v(u, w, z + side * depth))
            if i:
                j = (i - 1) * 4
                faces.extend((j + a, j + (a + 1) % 4, j + 4 + (a + 1) % 4, j + 4 + a) for a in range(4))
        j = (len(points) - 1) * 4
        faces.extend(((3, 2, 1, 0), (j, j + 1, j + 2, j + 3)))
        car.add(mesh_object(car.kind + "-moulding", verts, faces, False), material)


def wmb_fascia(*args, intake, ducts, rocker, hood_press, **kwargs):
    """Fit the lower bumper as three cut pockets and a folded side sill."""
    k = plan(*args, **kwargs)
    # The two original lower pockets immediately precede the rear plate
    # and tail lamp. Keep the factory fog optics at their original mounts.
    centre, corners = k["insets"][-4:-2]
    assert centre["depth"] == 0.05 and corners["depth"] == 0.03
    sections, bottom, top, lower, upper = intake
    mouth = [(-lower, bottom), (lower, bottom), (upper, top), (-upper, top)]
    centre.update(outline=mouth, depth=0.075, layers=[("dark", None, -0.07)],
                  frame=("trim", 0.012, 0.009), round=0.022)
    corners.update(outline=ducts, depth=0.064, layers=[("dark", None, -0.056)],
                   frame=("trim", 0.012, 0.008), round=0.023)
    k["intake"] = False  # The wider opening has its own inner grille blades.
    k["wide_intake"] = intake
    k["hood_press"] = hood_press

    front = k["axles"][0] + k["arch"] + 0.12
    back = k["axles"][1] - k["arch"] - 0.10
    low = k["low"]
    rise, flare = rocker
    sill = [(front, low + 0.035), (front + 0.08, low + 0.014), (back - 0.09, low + 0.014),
            (back, low + 0.039), (back - 0.09, low + rise), (front + 0.09, low + rise * 0.88)]
    k["bands"].append({"axis": "x", "outline": sill, "lift": flare, "material": "paint"})
    k["bands"].append({"axis": "x", "outline": quad(front + 0.10, back - 0.10, low + 0.022, low + 0.055),
                       "lift": flare + 0.005, "material": "trim"})
    return k


def wmb_intake_blades(car, skin, k):
    sections, bottom, top, lower, upper = k["wide_intake"]
    reach = -k["L"] / 2 + 0.49
    for i in range(sections):
        t = (i + 1) / (sections + 1)
        y = mix(bottom, top, t)
        w = mix(lower, upper, t) - 0.019
        depth = -0.021 - 0.014 * t
        blade = surface(skin, prism(quad(-w, w, y - 0.006, y + 0.006), "z", -3, reach), depth)
        keep_outer(blade, skin, depth, 0.0045)
        shade_like(blade, skin)
        car.add(blade, "trim")


def wmb_hood_press(car, skin, k):
    """A pressed centre panel rising into the hood between its shut lines."""
    first, last = -k["L"] / 2 + 0.29, k["F"][0] - 0.12
    narrow, wide, rise = k["hood_press"]
    columns = (-1, -0.86, -0.65, -0.36, 0, 0.36, 0.65, 0.86, 1)
    verts, faces = [], []
    for i in range(19):
        t = i / 18
        z = mix(first, last, t)
        breadth = mix(narrow, wide, t)
        for u in columns:
            x = breadth * u
            hit, point, _, _ = skin.ray_cast(v(x, 4, z), Vector((0, 0, -1)))
            if not hit:
                raise RuntimeError(f"{car.kind}: hood press leaves the bonnet")
            height = rise * math.sin(math.pi * t) ** 1.15 * (1 - abs(u) ** 3) ** 1.35
            verts.append(v(x, point.z + height - 0.0015, z))
        if i:
            row = (i - 1) * len(columns)
            faces.extend((row + j, row + j + len(columns), row + j + len(columns) + 1, row + j + 1)
                         for j in range(len(columns) - 1))
    car.add(mesh_object(car.kind + "-pressed-hood", verts, faces), "paint")


def wmb_trim(car, skin, cabin, k):
    """Model-specific bumper and lamp trims, separate from the emissive lamp meshes."""
    wmb_intake_blades(car, skin, k)
    wmb_hood_press(car, skin, k)
    for outline, width, material, back, lift in k["wmb_trim"]:
        wmb_face_line(car, skin, outline, width, material, back=back, lift=lift)


def wmb_roadster_trim(car, skin, cabin, k):
    gills(car, skin, cabin, k)
    wmb_trim(car, skin, cabin, k)


deck_911 = [(-2.2, 0.47), (-2.08, 0.58), (-1.8, 0.71), (-1.55, 0.78), (-1.2, 0.84), (-0.86, 0.875), (1.2, 0.9), (1.7, 0.9), (1.95, 0.85), (2.1, 0.78), (2.2, 0.68)]
cars = {
    "e36": wmb_fascia(4.433, 1.71, 1.366, 2.7, 0.735, 0.312, [(-2.2, 0.665), (-2.1, 0.735), (-1.8, 0.82), (-1.4, 0.885), (-0.93, 0.925), (1.7, 0.98), (2.05, 0.975), (2.2, 0.94)],
                (-0.9, -0.25), (1.68, 1.02), 0.93, (1.24, 0.95), (0.5,), quad(0.275, 0.715, 0.565, 0.69), tail_lamp(0.38, 0.95, 0.69, 0.865),
                amber=quad(0.728, 0.95, 0.568, 0.682), grilles=kidneys(0.03, 0.19, 0.58, 0.68), strip="trim", pipes=((-0.4, 0.27), (-0.49, 0.27)), style="double", plates=(0.385, 0.62),
                intake=(3, 0.229, 0.376, 0.37, 0.421), ducts=((0.477, 0.243), (0.694, 0.242), (0.733, 0.386), (0.481, 0.382)),
                rocker=(0.145, 0.033), hood_press=(0.25, 0.45, 0.037),
                extra=wmb_trim,
                # The narrow rectangle separates the two round lamps behind one flat lens.
                wmb_trim=((((0.466, 0.584), (0.466, 0.672)), 0.007, "dark", False, -0.008),
                          (((0.282, 0.396), (0.57, 0.396), (0.715, 0.403)), 0.016, "trim", False, 0.028),
                          (((0.38, 0.35), (0.49, 0.343), (0.66, 0.343), (0.706, 0.357)), 0.011, "dark", False, 0.027),
                          (((0.30, 0.52), (0.59, 0.52), (0.716, 0.529)), 0.012, "trim", True, 0.016))),
    "e46": wmb_fascia(4.488, 1.757, 1.369, 2.725, 0.755, 0.317, [(-2.22, 0.66), (-2.1, 0.745), (-1.8, 0.84), (-1.4, 0.9), (-1.0, 0.94), (1.65, 1.01), (2.08, 1.0), (2.22, 0.95)],
                (-0.98, -0.32), (1.62, 0.98), 0.935, (1.2, 0.92), (0.47,), [(0.35, 0.565), (0.66, 0.56), (0.745, 0.6), (0.74, 0.7), (0.35, 0.69)], tail_lamp(0.42, 0.95, 0.72, 0.905),
                amber=[(0.76, 0.6), (0.95, 0.6), (0.95, 0.7), (0.755, 0.7)], grilles=kidneys(0.033, 0.225, 0.575, 0.69), strip="paint", pipes=((-0.44, 0.27), (-0.53, 0.27)), style="double", plates=(0.39, 0.69),
                intake=(4, 0.227, 0.379, 0.445, 0.482), ducts=((0.535, 0.246), (0.715, 0.259), (0.758, 0.424), (0.599, 0.391)),
                rocker=(0.122, 0.029), hood_press=(0.22, 0.45, 0.034),
                extra=wmb_trim,
                wmb_trim=((((0.38, 0.412), (0.54, 0.394), (0.69, 0.399), (0.75, 0.423)), 0.014, "dark", False, 0.025),
                          (((0.33, 0.557), (0.54, 0.558), (0.66, 0.56)), 0.009, "chrome", True, 0.017))),
    "e92": wmb_fascia(4.58, 1.782, 1.375, 2.76, 0.765, 0.32, [(-2.27, 0.655), (-2.12, 0.765), (-1.8, 0.86), (-1.4, 0.915), (-1.0, 0.945), (1.7, 1.02), (2.12, 1.0), (2.27, 0.94)],
                (-0.97, -0.33), (1.7, 0.95), 0.95, (1.18, 0.9), (0.47,), [(0.36, 0.605), (0.62, 0.575), (0.84, 0.655), (0.84, 0.72), (0.52, 0.705), (0.36, 0.68)], tail_lamp(0.38, 0.95, 0.74, 0.9, "wide"),
                grilles=kidneys(0.035, 0.265, 0.585, 0.7), pipes=((-0.55, 0.28), (0.55, 0.28)), style="multi", plates=(0.4, 0.7),
                intake=(3, 0.222, 0.415, 0.435, 0.516), ducts=((0.549, 0.247), (0.737, 0.261), (0.773, 0.428), (0.598, 0.395)),
                rocker=(0.151, 0.042), hood_press=(0.23, 0.48, 0.066),
                extra=wmb_trim,
                wmb_trim=((((0.35, 0.322), (0.455, 0.354), (0.66, 0.352), (0.756, 0.395)), 0.017, "trim", False, 0.029),
                          (((0.38, 0.308), (0.56, 0.315), (0.70, 0.327)), 0.012, "dark", True, 0.026))),
    "e60": wmb_fascia(4.841, 1.846, 1.468, 2.888, 0.835, 0.332, [(-2.4, 0.71), (-2.24, 0.83), (-1.9, 0.93), (-1.5, 0.985), (-1.1, 1.01), (1.78, 1.085), (2.22, 1.075), (2.4, 1.02)],
                (-1.08, -0.38), (1.8, 1.2), 1.01, (1.32, 1.04), (0.15, 0.97), [(0.38, 0.625), (0.62, 0.605), (0.92, 0.74), (0.92, 0.8), (0.6, 0.735), (0.38, 0.72)], tail_lamp(0.4, 0.98, 0.79, 0.975, "wide"),
                grilles=kidneys(0.04, 0.29, 0.61, 0.75), pipes=((-0.55, 0.28), (0.55, 0.28)), plates=(0.42, 0.74),
                intake=(5, 0.236, 0.378, 0.446, 0.494), ducts=((0.539, 0.245), (0.745, 0.272), (0.778, 0.427), (0.575, 0.394)),
                rocker=(0.127, 0.031), hood_press=(0.21, 0.47, 0.044),
                extra=wmb_trim,
                wmb_trim=((((0.35, 0.389), (0.53, 0.386), (0.69, 0.410), (0.763, 0.437)), 0.014, "trim", False, 0.029),
                          (((0.356, 0.455), (0.55, 0.456), (0.705, 0.482)), 0.008, "chrome", False, 0.024),
                          (((0.335, 0.624), (0.52, 0.629), (0.68, 0.635)), 0.013, "dark", True, 0.018))),
    "z3": wmb_fascia(4.025, 1.692, 1.288, 2.446, 0.767, 0.316, [(-1.99, 0.58), (-1.88, 0.67), (-1.6, 0.765), (-1.2, 0.835), (-0.6, 0.875), (0.8, 0.86), (1.3, 0.89), (1.7, 0.85), (1.99, 0.75)],
               (-0.6, -0.02), (1.2, 0.8), 0.84, (0.6, 0.6), (), [(0.38, 0.5), (0.62, 0.49), (0.76, 0.56), (0.74, 0.62), (0.4, 0.61)], tail_lamp(0.42, 0.9, 0.6, 0.73),
               open=(-0.33, 1.02, 0.66, 0.42), doors=(0.74,), grilles=kidneys(0.03, 0.215, 0.49, 0.585), hips=0.045, pipes=((-0.44, 0.25), (-0.53, 0.25)), plates=(0.37, 0.5), badges=((0.63, False), (0.68, True)),
               intake=(3, 0.231, 0.352, 0.385, 0.427), ducts=((0.48, 0.236), (0.672, 0.254), (0.722, 0.376), (0.507, 0.36)),
               rocker=(0.134, 0.036), hood_press=(0.16, 0.4, 0.041),
               extra=wmb_roadster_trim,
               wmb_trim=((((0.332, 0.353), (0.45, 0.351), (0.60, 0.365), (0.693, 0.414)), 0.018, "trim", False, 0.028),
                         (((0.31, 0.395), (0.52, 0.399), (0.688, 0.419)), 0.015, "dark", True, 0.025))),
    "omega": omega_plan(),
    "passat": passat_profile(
        4.675, 1.74, 1.46, 2.703, 0.87, 0.318,
        [(-2.313, 0.748), (-2.16, 0.786), (-1.86, 0.842), (-1.46, 0.912),
         (-1.045, 0.963), (1.78, 1.03), (2.09, 1.045), (2.313, 1.026)],
        (-1.045, -0.56), (2.28, 1.97), 0.948, (2.11, 1.85), (0.145, 0.97),
        [(0.385, 0.574), (0.69, 0.58), (0.82, 0.602), (0.85, 0.625),
         (0.831, 0.707), (0.745, 0.739), (0.385, 0.728)],
        tail_lamp(0.43, 0.95, 0.743, 0.978, "wide"),
        doors=(0.145, 0.97), bow=(0.159, 0.074), bows=(0.186, 0.091),
        lean=(0.913, 0.910, 0.853, 0.77, 0.681),
        nose_push=(-0.007, -0.005, -0.002, 0.01), tail_push=(0.004, 0.009, 0.009, 0.004),
        grilles=(((-0.343, 0.343, 0.568, 0.728), "across"),),
        bulbs=((0.493, 0.65, 0.04), (0.656, 0.652, 0.045)),
        extra=passat_trim, strip="trim", pipes=((-0.52, 0.26), (-0.6, 0.26)),
        style="multi", plates=(0.4, 0.696), soft=0.012, wrap=1.99, sill=0.064,
        roof_spoiler_z=1.73),
    "superb": plan(4.856, 1.864, 1.477, 2.841, 0.9, 0.334, [(-2.41, 0.69), (-2.22, 0.815), (-1.9, 0.91), (-1.5, 0.97), (-1.12, 0.99), (2.1, 1.0), (2.41, 0.97)],
                   (-1.1, -0.42), (2.3, 1.76), 0.985, (1.8, 1.53), (0.17, 1.07), [(0.42, 0.665), (0.7, 0.65), (0.93, 0.725), (0.93, 0.775), (0.42, 0.735)], tail_lamp(0.55, 0.99, 0.78, 0.93, "wide"),
                   grilles=(((-0.38, 0.38, 0.575, 0.735), "up"),), extra=superb_trim, style="multi", plates=(0.41, 0.72), bows=(0.25, 0.12), sill=0.06),
    "vito": plan(5.14, 1.928, 1.86, 3.2, 0.88, 0.344, [(-2.55, 0.76), (-2.42, 0.92), (-2.1, 1.05), (-1.65, 1.14), (0.0, 1.09), (2.3, 1.08), (2.55, 1.06)],
                 (-1.63, -0.85), (2.5, 2.38), 1.08, (2.26, 2.2), (-0.12, 1.05), [(0.5, 0.75), (0.8, 0.735), (0.94, 0.9), (0.94, 0.96), (0.62, 0.87)], tail_lamp(0.76, 0.99, 0.72, 1.0, "tall"),
                 low=0.2, tall=1, lean=(0.955, 0.95, 0.925, 0.885, 0.79), bows=(0.22, 0.05), bow=(0.3, 0.07), grilles=(((-0.45, 0.45, 0.75, 0.86), "across"),), doors=(-0.12,), extra=vito_trim, style="steel", plates=(0.46, 0.62), sill=0.09),
    "sedan": plan(4.13, 1.62, 1.44, 2.424, 0.64, 0.284, [(-2.05, 0.755), (-1.95, 0.785), (-1.6, 0.83), (-1.05, 0.875), (1.25, 0.895), (1.7, 0.875), (1.96, 0.835), (2.05, 0.81)],
                  (-1.0, -0.63), (1.2, 0.86), 0.885, (0.96, 0.76), (0.02, 0.5), quad(0.42, 0.7, 0.575, 0.735), tail_lamp(0.42, 0.78, 0.58, 0.74), amber=quad(0.71, 0.9, 0.58, 0.73),
                  grilles=(((-0.4, 0.4, 0.58, 0.73), "up"),), boxy=True, bumper=False, bow=(0.05, 0.04), bows=(0.1, 0.08), lean=(0.95, 0.94, 0.88, 0.81, 0.73), handle="chrome", extra=classic_sedan_details, bulbs=((0.56, 0.655, 0.066),), intake=False, style="steel", pipes=((-0.5, 0.23),), plates=(0.33, 0.66), badges=((0.655, False),)),
    "hatch": plan(3.975, 1.735, 1.488, 2.51, 0.77, 0.304, [(-1.97, 0.66), (-1.85, 0.75), (-1.6, 0.84), (-1.3, 0.91), (-1.02, 0.955), (1.6, 0.99), (1.96, 0.96)],
                  (-1.02, -0.28), (1.86, 1.5), 0.945, (1.28, 1.25), (0.35, 0.98), [(0.42, 0.62), (0.66, 0.61), (0.87, 0.73), (0.87, 0.79), (0.6, 0.735), (0.42, 0.69)], tail_lamp(0.62, 0.93, 0.7, 0.93, "tall"),
                  grilles=(((-0.32, 0.32, 0.6, 0.665), "across"),), bow=(0.32, 0.14), pipes=((-0.5, 0.24),), plates=(0.39, 0.63), sill=0.07, extra=hatch_tail_details),
    "van": plan(5.02, 1.915, 1.935, 3.1, 0.86, 0.336, [(-2.49, 0.79), (-2.4, 0.91), (-2.15, 1.04), (-1.72, 1.17), (0.0, 1.12), (2.3, 1.11), (2.49, 1.09)],
                (-1.7, -1.05), (2.45, 2.32), 1.11, (2.1, 2.1), (-0.32,), [(0.5, 0.77), (0.85, 0.76), (0.95, 0.9), (0.95, 0.96), (0.52, 0.9)], tail_lamp(0.76, 0.98, 0.74, 1.03, "tall"),
                low=0.21, tall=1, lean=(0.96, 0.955, 0.935, 0.9, 0.81), bows=(0.2, 0.05), bow=(0.26, 0.06), blind=(1,), grilles=(((-0.46, 0.46, 0.78, 0.88), "across"),), extra=van_cargo_details, style="steel", plates=(0.47, 0.62), sill=0.09),
    "pickup": plan(5.32, 1.96, 1.815, 3.125, 0.88, 0.385, [(-2.63, 0.98), (-2.5, 1.08), (-2.2, 1.18), (-1.8, 1.24), (-1.4, 1.27), (0.9, 1.25), (2.63, 1.25)],
                   (-1.38, -0.74), (0.98, 0.9), 1.23, (0.72, 0.68), (-0.06,), [(0.55, 0.92), (0.85, 0.91), (0.97, 0.95), (0.97, 1.05), (0.56, 1.03)], tail_lamp(0.8, 0.99, 0.82, 1.12, "tall"),
                   low=0.4, boxy=True, doors=(-0.06, 0.8), bow=(0.17, 0.05), bows=(0.2, 0.03), lean=(0.92, 0.91, 0.86, 0.79, 0.69), bed=(1.1, 2.52, 0.76, 0.78), bumper=False, grilles=(((-0.52, 0.52, 0.93, 1.04), "across"),), lip="trim", extra=pickup_bed_trim, style="multi", plates=(0.62, 0.72), badges=((0.99, False),)),
    "surf": plan(4.68, 1.795, 1.48, 2.715, 0.88, 0.32, [(-2.32, 0.66), (-2.12, 0.77), (-1.8, 0.86), (-1.4, 0.915), (-1.12, 0.94), (2.0, 0.985), (2.32, 0.96)],
                 (-1.1, -0.42), (2.18, 1.7), 0.935, (1.75, 1.5), (0.17, 1.08), [(0.42, 0.61), (0.68, 0.595), (0.9, 0.7), (0.9, 0.76), (0.6, 0.715), (0.42, 0.68)], tail_lamp(0.55, 0.96, 0.76, 0.92, "wide"),
                 grilles=(((-0.33, 0.33, 0.57, 0.68), "across"),), extra=surf_board, plates=(0.4, 0.7), bows=(0.25, 0.12), sill=0.06),
    "ponyche": plan(4.427, 1.808, 1.31, 2.35, 0.96, 0.322, deck_911, (-0.86, -0.2), (1.78, 0.72), 0.87, (1.18, 0.72), (0.55,),
                    [(0.62 + 0.1 * math.cos(a / 12 * 2 * math.pi), 0.6 + 0.092 * math.sin(a / 12 * 2 * math.pi)) for a in range(12)], tail_lamp(0.42, 0.98, 0.66, 0.755, "wide"),
                    profile=deck_911, hips=0.05, low=0.16, wrap=1.55, tail_wrap=0.4, bulbs=((0.62, 0.6, 0.058),), bow=(0.36, 0.26), extra=ponyche_extras, pipes=((-0.5, 0.24), (-0.59, 0.24), (0.5, 0.24), (0.59, 0.24)), plates=(0.36, 0.5), badges=((0.53, False),), sill=0.05),
}
for name in ("e60", "omega", "passat", "superb", "sedan"):
    cars[name]["moulding"] = "chrome"
# Model-specific stock wheels. Workshop choices still use the original four styles.
for model, style in {"e36": "radial", "ponyche": "petal", "vito": "pressed",
                     "van": "pressed", "sedan": "pressed"}.items():
    cars[model]["style"] = style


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


def bar(points, widths, depth, soft=0.005):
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
    for x in (-0.3, 0.3):  # Two grooves around the tyre.
        tread += [(R, half * (x - 0.05)), (R - 0.008, half * (x - 0.04)), (R - 0.008, half * (x + 0.04)), (R, half * (x + 0.05))]
    tread.append((R - 0.004, half * 0.72))
    side = [(R - wall * 0.14, 0.9), (R - wall * 0.42, 1.0), (R - wall * 0.5, 1.012), (R - wall * 0.56, 0.99), (R - wall * 0.8, 0.95), (r + 0.004, 0.86)]
    car.add(lathe([(q, -half * k) for q, k in side[::-1]] + tread + [(q, half * k) for q, k in side], 36), "tyre")
    lip = half * 0.9
    car.add(lathe([(r - 0.012, -lip), (r + 0.008, -lip * 1.02), (r - 0.02, -lip * 0.7), (r - 0.034, 0), (r - 0.026, lip * 0.62), (r - 0.012, lip * 0.86), (r + 0.004, lip * 0.98), (r + 0.01, lip), (r + 0.006, lip * 0.93)], 36), "alloy")
    face = lip * spec["face"]
    for k in range(spec["spokes"]):
        for j in spec["pair"]:
            a, b = k / spec["spokes"] * 2 * math.pi + j * 0.55, k / spec["spokes"] * 2 * math.pi + j
            points = []
            for t in (0.0, 0.3, 0.65, 1.0):
                q, turn = 0.036 + (r - 0.024 - 0.036) * t, a + (b - a) * t
                points.append((face - 0.018 * (1 - t) ** 2 + 0.012 * t * (1 - t) - 0.012 * t**3, q * math.sin(turn), q * math.cos(turn)))
            w = spec["spoke"]
            car.add(bar(points, (w * 1.25, w, w * 0.95, w * 1.3), 0.026),
                    spec.get("spoke_material", "alloy"))
    car.add(lathe([(0.001, face + 0.006), (0.026, face + 0.006), (0.034, face - 0.012), (0.064, face - 0.02), (0.07, face - 0.045)], 20), "alloy")
    car.add(lathe([(0.0005, face + 0.0075), (0.021, face + 0.0075), (0.022, face + 0.005)], 16), "trim")
    for k in range(5):
        a = (k + 0.5) / 5 * 2 * math.pi
        bolt = lathe([(0.0005, face - 0.008), (0.007, face - 0.008), (0.0085, face - 0.022)], 6)
        bolt.location = v(0, 0.049 * math.sin(a), 0.049 * math.cos(a))
        car.add(bolt, "chrome")
    car.add(lathe([(0.06, -0.005), (spec["disc"], -0.005), (spec["disc"], -0.024), (0.06, -0.024)], 24), "steel")
    car.add(lathe([(0.0005, -0.03), (r - 0.036, -0.03)], 20), "dark")
    return car


wheels = {
    "double": {"tyre": 0.31, "rim": 0.212, "width": 0.215, "face": 0.86, "spokes": 5, "pair": (-0.14, 0.14), "spoke": 0.026, "disc": 0.145},
    "five": {"tyre": 0.31, "rim": 0.214, "width": 0.215, "face": 0.88, "spokes": 5, "pair": (0,), "spoke": 0.052, "disc": 0.145},
    "multi": {"tyre": 0.31, "rim": 0.208, "width": 0.21, "face": 0.86, "spokes": 10, "pair": (0,), "spoke": 0.022, "disc": 0.14},
    "steel": {"tyre": 0.31, "rim": 0.186, "width": 0.19, "face": 0.6, "spokes": 8, "pair": (0,), "spoke": 0.085, "disc": 0.12},
    "radial": {"tyre": 0.31, "rim": 0.219, "width": 0.215, "face": 0.83, "spokes": 20,
               "pair": (0,), "spoke": 0.012, "disc": 0.145},
    "petal": {"tyre": 0.31, "rim": 0.224, "width": 0.215, "face": 0.78, "spokes": 5,
              "pair": (0,), "spoke": 0.064, "disc": 0.145, "spoke_material": "trim"},
    "pressed": {"tyre": 0.31, "rim": 0.183, "width": 0.19, "face": 0.5, "spokes": 12,
                "pair": (0,), "spoke": 0.059, "disc": 0.125},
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
    tones.update({"tyre": (0.008, 0.008, 0.009, 0, 0.78),
                  "alloy": (0.49, 0.5, 0.52, 0.82, 0.23),
                  "steel": (0.23, 0.24, 0.26, 0.72, 0.37)})

    def finish(obj):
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
    for obj in car.parts:
        finish(obj)
    scene = bpy.context.scene
    spec = cars[car.kind]
    wheel_model = wheel(spec["style"], wheels[spec["style"]])
    for part in wheel_model.parts:
        finish(part)
    bpy.context.view_layer.update()
    poses = [(part, part.matrix_world.copy()) for part in wheel_model.parts]
    extra = list(wheel_model.parts)
    for z in spec["axles"]:
        for side in (-1, 1):
            center = v(side * (spec["W"] / 2 - 0.125), spec["wheel"], z)
            turn = Matrix.Rotation(math.pi if side < 0 else 0, 4, "Z")
            mount = Matrix.Translation(center) @ turn @ Matrix.Scale(spec["wheel"] / 0.31, 4)
            for original, pose in poses:
                part = original.copy()
                bpy.context.collection.objects.link(part)
                part.matrix_world = mount @ pose
                extra.append(part)
    for part in wheel_model.parts:
        part.hide_render = True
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
    scene.cycles.samples, scene.cycles.use_denoising = 10, False
    scene.render.resolution_x, scene.render.resolution_y = 640, 360
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    extra.append(camera)
    scene.camera = camera
    camera.data.lens = 50
    for name, spot in (("front", (3.6, 1.5, -5.4)), ("back", (3.6, 1.6, 5.4)), ("side", (7.4, 1.0, 0)), ("nose", (0, 0.6, -5.2))):
        camera.location = v(*spot)
        camera.rotation_euler = (v(0, 0.58, 0) - camera.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(Path(folder) / f"{car.kind}-{name}.png")
        bpy.ops.render.render(write_still=True)
    for obj in extra:
        bpy.data.objects.remove(obj)


def measures(car):
    """What the game needs to know about a body besides its shape."""
    k = car.spec
    n = lambda x: round(x, 3)
    front, rear = k["F"][0] + 0.38, k["R"][0]
    out = {"L": n(k["L"] / 2), "W": n(k["W"] / 2), "roof": k["H"], "wheel": k["wheel"], "base": n(k["axles"][1] - k["axles"][0]), "axles": [n(z) for z in k["axles"]], "belt": k["belt"], "arch": n(k["arch"]),
            "low": k["low"], "rim": k["style"], "plates": [[y, n(z)] for y, z in k["plate_spots"]],
            "glass": [n(z) for z in (*k["F"], *k["R"])], "doors": len(k["handles"]), "pipe": [k["pipes"][0][0], k["pipes"][0][1], n(k["L"] / 2 + 0.04)] if k["pipes"] else None, "dash": n(front)}
    if "roof_spoiler_mount" in k:
        out["roofSpoiler"] = [n(v) for v in k["roof_spoiler_mount"]]
    return out


def make(name, folder=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    car = build(name, cars[name]) if name in cars else wheel(name, wheels[name])
    parts = collect(car)
    out = pack(parts)
    count = sum(len(i) // 3 for _, i in parts.values())
    print("MADE", name, count, "triangles", {n: len(i) // 3 for n, (_, i) in parts.items()}, len(json.dumps(out)) // 1024, "KB")
    if name in cars:
        out["at"] = measures(car)
        if folder:
            render(car, folder)
    return out


def main():
    """Without names every car is made, four Blenders at a time, and src/carbodies.js is written."""
    import subprocess
    import tempfile
    from concurrent.futures import ThreadPoolExecutor
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    options = {}
    while args and args[0].startswith("--"):
        options[args[0]], args = args[1], args[2:]
    folder = options.get("--render")
    if args:
        for name in args:
            out = make(name, folder)
            if "--out" in options:
                Path(options["--out"], name + ".json").write_text(json.dumps(out, separators=(",", ":")))
        return
    names = [*cars, *wheels]
    with tempfile.TemporaryDirectory() as box:
        def run(name):
            done = subprocess.run([bpy.app.binary_path, "-b", "--python", __file__, "--", "--out", box, *(["--render", folder] if folder else []), name], capture_output=True, text=True)
            print("\n".join(x for x in done.stdout.splitlines() if x.startswith("MADE")) or done.stdout + done.stderr, flush=True)
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(run, names))
        out = {name: json.loads(Path(box, name + ".json").read_text()) for name in names}
    text = "// Car bodies modelled in Blender. Generated by tools/make_cars.py. Never edit by hand.\n"
    text += "// Each part: number of vertices, number of indices, then positions (1/8000 m), normals and indices. at: measures.\n"
    (root / "src/carbodies.js").write_text(text + "const carBodies = " + json.dumps(out, separators=(",", ":")) + ";\n", encoding="utf-8")


main()
