"""Blender: cut the exterior and tyres out of the 872k Superb download for tools/import_car.py.
   blender -b --factory-startup --python tools/prepare_superb.py -- Skoda_Superb_Sketchfab.glb outfolder"""
import re, sys
import bpy
source, out = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
NAMES = [(r"carpaint", "carpaint"), (r"glass_red|light_rear|rear_light", "redglass"), (r"blinker", "amber"),
         (r"plate", "plate"), (r"light|lens|parabola", "headlight"), (r"glass", "glass"),
         (r"mirror|e_chrome(?!_unique)|chrome\.", "chrome"), (r"", "black")]
shared = {}
def named(name):
    new = next(n for p, n in NAMES if re.search(p, name.lower()))
    return shared.setdefault(new, bpy.data.materials.new(new))
body, tyres = [], []
for o in [o for o in bpy.data.objects if o.type == "MESH"]:
    mats = [s.material.name for s in o.material_slots if s.material]
    if re.search(r"tire", o.name, re.I):
        tyres.append(o); continue
    # The lettering on the boot is a real brand; the game's cars are parodies.
    if "ELQ_Trunk" in o.name or not (mats and mats[0].lower().startswith("e_")) or re.search(r"rim|brake|bolt|wheel", (o.name + mats[0]).lower()):
        bpy.data.objects.remove(o); continue
    for s in o.material_slots:
        if s.material: s.material = named(s.material.name)
    body.append(o)
def join(objects, name):
    world = {o: o.matrix_world.copy() for o in objects}
    for o in objects:
        o.data = o.data.copy(); o.parent = None; o.matrix_world = world[o]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects: o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    o = bpy.context.active_object; o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    return o
body, tyres = join(body, "body"), join(tyres, "wheel")
# Indicator glass at the back is part of the tail lamp: the game adds its own amber corner.
slot = {m.name: i for i, m in enumerate(body.data.materials)}
for poly in body.data.polygons:
    if poly.material_index == slot["amber"] and poly.center.x > 1.5:
        poly.material_index = slot["redglass"]
for o, most in ((body, 80000), (tyres, 2000)):
    bpy.context.view_layer.objects.active = o
    mod = o.modifiers.new("d", "DECIMATE"); mod.ratio = min(1, most / sum(len(p.vertices) - 2 for p in o.data.polygons))
    bpy.ops.object.modifier_apply(modifier="d")
for o in [o for o in bpy.data.objects if o not in (body, tyres)]: bpy.data.objects.remove(o)
bpy.ops.export_scene.gltf(filepath=out + "/superb-kere.glb", export_format="GLB", export_texcoords=False, export_animations=False)
