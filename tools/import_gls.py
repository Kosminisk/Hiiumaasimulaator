"""Pack a locally supplied GLS FBX into the offline game's existing mesh format.

Usage:
    blender -b --python tools/import_gls.py -- --asset PATH --output src/carbodies.js

The FBX and optional studio pictures stay outside the repository. The import
changes only coordinate axes and centres, and keeps the selected source trim.
"""
import argparse
import base64
import collections
import itertools
import json
import math
from pathlib import Path
import struct
import sys

import bpy
from mathutils import Vector


MARKER = "const carBodies = "
BODY_KEY = "gls"
WHEEL_KEY = "glsOriginal"
LIMIT = 65000
SCALE = 8000
# Coincident factory trim alternatives in the FBX. Keep the original dark-wood set.
TRIM_ALTERNATIVES = {"gls_int_vstav_carbon", "gls_int_vstav_wood1", "gls_int_vstav_black"}
# Front and rear on each side, paired with the source models' actual tire centres.
TYRE_NAMES = ("Object_4.010", "Object_4.011", "Object_4.012", "Object_4.009")
RIM_NAMES = ("wheel.001", "wheel.002", "wheel.003", "wheel.004")


def bounds(obj):
    points = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    return tuple((min(p[i] for p in points), max(p[i] for p in points)) for i in range(3))


def centre(box):
    return tuple((a + b) / 2 for a, b in box)


def rounded(*values):
    return [round(x, 5) for x in values]


def import_properties(material):
    node = next((node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED"), None) if material and material.use_nodes else None
    if not node:
        return dict(color=rounded(*material.diffuse_color[:3]) if material else [0.5]*3,
                    roughness=0.5, metalness=0, opacity=1)
    return dict(color=rounded(*node.inputs["Base Color"].default_value[:3]),
                roughness=round(node.inputs["Roughness"].default_value, 5),
                metalness=round(node.inputs["Metallic"].default_value, 5),
                opacity=round(node.inputs["Alpha"].default_value, 5))


def semantic(material, object_name, wheel):
    name = material.name if material else ""
    if wheel and object_name.startswith("Object_4."):
        return "tyre"
    if name == "gls_paint.021" and not wheel:
        return "paint"
    if object_name.startswith("gls_headlightglass"):
        return "lens"
    if name.startswith("gls_glass_1.043"):
        return "glass"
    if name.startswith("gls_run."):
        return "red"
    if name.startswith("gls_svet."):
        return "lamp"
    return None


def pack_parts(objects, origin, scale=1, wheel=False):
    """Preserve material values and source triangles in 16-bit index batches."""
    materials, material_ids, batches = {}, {}, collections.defaultdict(list)
    for obj in objects:
        mesh = obj.data
        mesh.calc_loop_triangles()
        mesh.calc_normals_split()
        transform = obj.matrix_world
        rotation = transform.to_3x3()
        normal = rotation.inverted().transposed()
        corners = (0, 2, 1) if rotation.determinant() < 0 else (0, 1, 2)
        tags = {}
        for tag in sorted({triangle.material_index for triangle in mesh.loop_triangles}):
            material = obj.material_slots[tag].material if tag < len(obj.material_slots) else None
            props = import_properties(material)
            key = semantic(material, obj.name, wheel)
            signature = (key, tuple(props["color"]), props["roughness"], props["metalness"], props["opacity"])
            if not key or key in materials and materials[key] != props:
                key = material_ids.setdefault(signature, f"fbx{len(material_ids):02d}")
            materials[key] = props
            tags[tag] = key
        if not tags:
            tags[0] = "fbxUnassigned"
            materials["fbxUnassigned"] = import_properties(None)
        positions = []
        for vertex in mesh.vertices:
            p = transform @ vertex.co - Vector(origin)
            positions.append((round(-p.x * scale * SCALE), round(p.z * scale * SCALE), round(p.y * scale * SCALE)))
        for triangle in mesh.loop_triangles:
            tag = tags[triangle.material_index]
            pieces = batches[tag]
            if not pieces or len(pieces[-1][0]) >= LIMIT:
                pieces.append(({}, []))
            vertices, indices = pieces[-1]
            for i in corners:
                n = (normal @ Vector(triangle.split_normals[i])).normalized()
                key = (*positions[triangle.vertices[i]], round(-n.x * 120), round(n.z * 120), round(n.y * 120))
                indices.append(vertices.setdefault(key, len(vertices)))
    packed = {}
    for tag, pieces in batches.items():
        for i, (vertices, indices) in enumerate(pieces):
            suffix = "" if i == 0 else f".{i}"
            values = list(vertices)
            count = len(vertices)
            # Raw records match modelledBody's Int16 positions, Int8 normals, and Uint16 indices.
            xyz = struct.pack(f"<{count * 3}h", *itertools.chain.from_iterable(v[:3] for v in values))
            normals = struct.pack(f"<{count * 3}b", *itertools.chain.from_iterable(v[3:] for v in values))
            mesh_indices = struct.pack(f"<{len(indices)}H", *indices)
            blob = xyz + normals + b"\x00" * (count % 2) + mesh_indices
            packed[tag + suffix] = (count, len(indices), base64.b64encode(blob).decode("ascii"))
    return packed, {tag: materials[tag] for tag in batches}


def metadata(objects, by_name, origin, front, rear, radius, materials):
    area = [bounds(o) for o in objects]
    low = [min(b[i][0] for b in area) for i in range(3)]
    high = [max(b[i][1] for b in area) for i in range(3)]
    ox, oy, oz = origin
    front_windshield = bounds(by_name["gls_windshield.002"])[1]
    steering = centre(bounds(by_name["gls_steer_amg.002"]))
    driver = bounds(by_name["gls_seat_FL.002"])
    return dict(L=round(max(abs(low[1]-oy), abs(high[1]-oy)), 5),
                W=round(max(abs(low[0]), abs(high[0])), 5),
                roof=round(high[2]-oz, 5), wheel=round(radius, 5),
                base=round(rear[1]-front[1], 5), axles=rounded(front[1]-oy, rear[1]-oy),
                track=rounded(-centre(bounds(by_name["Object_4.010"]))[0], -front[0]),
                belt=round(1.09-oz, 5), arch=round(radius+0.06, 5), low=round(low[2]-oz, 5),
                rim=WHEEL_KEY, plates=[rounded(0.7-oz, low[1]-oy), rounded(0.9-oz, high[1]-oy)],
                glass=rounded(front_windshield[0]-oy, front_windshield[1]-oy, 2.36-oy, 2.08-oy),
                doors=2, pipe=None, dash=round(-0.74-oy,5),
                originalCabin=True, steering=rounded(-steering[0], steering[2]-oz, steering[1]-oy),
                # The driver sits forward of the midpoint of the full seat mesh,
                # whose bounds also include the reclined back and headrest.
                driverSeat=rounded(-centre(driver)[0], 0.68-oz, centre(driver)[1]-oy-0.11),
                importMaterials=materials)


def replace_gls(path, body, wheel):
    text = path.read_text(encoding="utf-8")
    comments, content = text.split(MARKER, 1)
    original = json.loads(content.rstrip().removesuffix(";"))
    sanitized = dict(original)
    sanitized[BODY_KEY], sanitized[WHEEL_KEY] = body, wheel
    assert {k: v for k, v in sanitized.items() if k not in {BODY_KEY, WHEEL_KEY}} == {
        k: v for k, v in original.items() if k not in {BODY_KEY, WHEEL_KEY}}
    path.write_text(comments + MARKER + json.dumps(sanitized, separators=(",", ":")) + ";\n", encoding="utf-8")


def render_previews(folder, objects, tyres, rims, origin):
    folder.mkdir(parents=True, exist_ok=True)
    visible = {obj.name for obj in [*objects, *tyres, *rims]}
    for obj in bpy.context.scene.objects:
        obj.hide_render = obj.name not in visible
    bpy.ops.mesh.primitive_plane_add(size=70, location=(0, 0, origin[2] - 0.006))
    aim = Vector((0, origin[1], 0.81))
    for pos, size, power in (((4, -5, 6), 4, 850), ((-5, -2, 4), 4, 650), ((1, 6, 6), 4, 1050)):
        bpy.ops.object.light_add(type="AREA", location=pos)
        sun = bpy.context.object
        sun.data.size, sun.data.energy = size, power
        sun.rotation_euler = (aim-Vector(pos)).to_track_quat("-Z","Y").to_euler()
    scene = bpy.context.scene
    world = bpy.data.worlds.new("studio")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (.58,.63,.75,1)
    world.node_tree.nodes["Background"].inputs[1].default_value = .55
    scene.world = world
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 20
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 960, 540, 100
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    scene.camera = camera
    camera.data.lens = 50
    for name, pos in (("front",(-5.3,-7.2,2.7)), ("rear",(-5.5,7.3,2.7)), ("side",(-9.1,0.2,1.55))):
        camera.location = pos
        camera.rotation_euler = (aim-Vector(pos)).to_track_quat("-Z","Y").to_euler()
        scene.render.filepath = str(folder / f"gls-import-{name}.png")
        bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--asset", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--render", type=Path)
    opt = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(opt.asset.resolve()), use_anim=False, use_custom_props=False)
    by_name = {obj.name: obj for obj in bpy.context.scene.objects if obj.type == "MESH"}
    tyres, rims = [by_name[k] for k in TYRE_NAMES], [by_name[k] for k in RIM_NAMES]
    front, rear = centre(bounds(tyres[1])), centre(bounds(tyres[3]))
    floor, top = bounds(tyres[1])[2]
    radius = (top-floor)/2
    origin = (0, (front[1]+rear[1])/2, floor)
    wheel_names = set(TYRE_NAMES + RIM_NAMES)
    shell = [ob for ob in by_name.values() if ob.name not in wheel_names and ob.name.rsplit(".",1)[0] not in TRIM_ALTERNATIVES]
    body, material = pack_parts(shell, origin)
    wheel, wheel_mat = pack_parts([tyres[1], rims[1]], front, scale=0.31/radius, wheel=True)
    body["at"] = metadata(shell, by_name, origin, front, rear, radius, material)
    wheel["importMaterials"] = wheel_mat
    print("IMPORTED GLS", len(by_name), "mesh objects", "body", sum(n[1]//3 for key,n in body.items() if key!="at"),
          "wheel", sum(n[1]//3 for key,n in wheel.items() if key!="importMaterials"), flush=True)
    print("GLS BASIS", body["at"], flush=True)
    replace_gls(opt.output, body, wheel)
    if opt.render:
        render_previews(opt.render, shell, tyres, rims, origin)


main()
