"""Blender 4.3: generate the island's editable shells and export roof meshes.

blender -b -t 2 -P tools/make_houses.py -- /tmp/Hiiumaa.blend
Coordinates from © OpenStreetMap contributors via Protomaps, ODbL 1.0.
"""
import base64
import gzip
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

src = Path(__file__).resolve().parents[1] / "src"
raw = (src / "real-data.js").read_text().split('"')[1]
buildings = json.loads(gzip.decompress(base64.b64decode(raw)))["buildings"]
special = {249448393, 31299699, 251781723, 1304839791, 709025969, 213321292, 211207815, 213318718}
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
materials = []
for name, rgb in [("Puit", (.83, .67, .46)), ("Plekk", (.26, .07, .04)), ("Korsten", (.29, .16, .11))]:
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*rgb, 1)
    materials.append(material)


def make_house(fid, height, ring):
    origin = Vector((ring[0], -ring[1], 0))
    points = [Vector((x, -z, 0)) - origin for x, z in zip(ring[::2], ring[1::2])]
    if (points[1] - points[0]).length > (points[2] - points[1]).length:
        points = points[1:] + points[:1]
    a, b, c, d = points
    length, width = (d - a).length, (b - a).length
    # Avoid a fictitious ridge over a courtyard, a tower or an industrial hall.
    if min(length, width) < 1.4 or width * length > 800 or height > 12:
        return
    if any(abs((points[i-1]-p).normalized().dot((points[(i+1)%4]-p).normalized())) > .2
           for i, p in enumerate(points)):
        return
    eave = round(height - min(height * .32, width * .32), 2)
    up = Vector((0, 0, 1))
    u, v = (a+b)/2, (c+d)/2
    run = (v-u).normalized()
    across = (b-a).normalized()
    # Alternating pitched and half-hipped ends are illustrative.
    hip = min(width * .29, length * .2) if fid % 4 == 0 else 0
    vertices = points + [p+up*eave for p in points]
    vertices += [u+up*height+run*hip, v+up*height-run*hip]
    faces = [(i, (i+1)%4, 4+(i+1)%4, i+4) for i in range(4)]
    faces += [(4, 5, 8), (6, 7, 9), (4, 8, 9, 7), (5, 6, 9, 8)]
    slots = [0]*4 + [int(bool(hip))]*2 + [1, 1]
    if width > 4 and length > 6 and height > 3.8:
        foot = u.lerp(v, .38) + across*.45
        vertices.extend(foot+across*x+run*y+up*z for z in (eave, height+.65)
                        for x, y in [(-.23,-.33),(.23,-.33),(.23,.33),(-.23,.33)])
        faces += [(10+i, 10+(i+1)%4, 14+(i+1)%4, 14+i) for i in range(4)]
        faces.append((14, 15, 16, 17))
        slots.extend([2]*5)

    mesh = bpy.data.meshes.new(str(fid))
    mesh.from_pydata(vertices, [], faces)
    for material in materials:
        mesh.materials.append(material)
    for face, slot in zip(mesh.polygons, slots):
        face.material_index = slot
    mesh.update()
    mesh.calc_loop_triangles()
    obj = bpy.data.objects.new("Hoone " + str(fid), mesh)
    obj.location = origin
    scene.collection.objects.link(obj)
    # Walls retain their source coordinates in the game for UVs and collision.
    pos = [round(n, 3) for p in mesh.vertices[4:] for n in (p.co.x, p.co.z, -p.co.y)]
    triangles = [n for t in mesh.loop_triangles if t.polygon_index >= 4
                 for n in (t.material_index, *(i-4 for i in t.vertices))]
    return [pos, triangles]


roofs = {}
for fid, height, ring, *holes in buildings:
    if fid not in special and not holes and len(ring) == 8:
        roof = make_house(fid, abs(height), ring)
        if roof:
            roofs[fid] = roof
assert len(roofs) > 12000
payload = json.dumps(roofs, separators=(",", ":"), allow_nan=False).encode()
encoded = base64.b64encode(gzip.compress(payload, mtime=0)).decode()
(src / "real-roofs.js").write_text(
    '// Blender export via tools/make_houses.py. © OpenStreetMap contributors, ODbL 1.0.\n'
    f'const realRoofs = "{encoded}";\n')
print(f"{len(roofs)} roofs exported")
if "--" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index("--")+1], compress=True)
