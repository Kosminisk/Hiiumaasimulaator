"""Model three reusable Hiiumaa façade details and export their triangles.

Run from the repository root with Blender 4.3:
    blender -b -t 2 -P tools/make_facades.py

Open /tmp/Hiiumaa-fassaadid.blend to inspect the separate named components.
All measurements use metres in the game's coordinate system. Positive Z
faces the street. Hidden rear faces against the wall are deliberately open.
"""
import json
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'


def paint(name, value):
    """Blender diffuse colours and Three.js vertex colours both use linear RGB."""
    def linear(channel):
        c = channel / 255
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4

    material = bpy.data.materials.new(name)
    material.diffuse_color = [linear((value >> shift) & 255) for shift in (16, 8, 0)] + [1]
    return material


ivory = paint('Linaõlivärv', 0xF5EED8)
shade = paint('Vana valge', 0xCECEBF)
teal = paint('Mereroheline', 0x29675F)
green = paint('Petrooleumroheline', 0x184840)
edge = paint('Värvitud liist', 0x689384)
brass = paint('Messing', 0xDEA750)
slate = paint('Valtsplekk', 0x41494D)
zinc = paint('Tsink', 0x9DAAAE)
steel = paint('Alumiinium', 0x68757B)
white = paint('Aknaraam', 0xF0F1E9)
seal = paint('Kummitihend', 0x242F33)
blue = paint('Klaas', 0x405D6B)
sky = paint('Taevapeegeldus', 0x658692)
cloud = paint('Pilvepeegeldus', 0x91ABB0)
stone = paint('Paekivi', 0xB3ACA0)
basalt = paint('Trepi esiserv', 0x86867F)


def vector(point):
    x, y, z = point
    return Vector((x, -z, y))


class Facade:
    def __init__(self, label, offset):
        self.collection = bpy.data.collections.new(label)
        scene.collection.children.link(self.collection)
        self.offset = offset

    def add(self, name, vertices, faces, material):
        data = bpy.data.meshes.new(name)
        data.from_pydata([vector(p) for p in vertices], [], faces)
        if data.validate():
            raise ValueError(f'Invalid mesh: {name}')
        data.materials.append(material)
        obj = bpy.data.objects.new(name, data)
        self.collection.objects.link(obj)
        obj.location.x = self.offset

    def trim(self, name, material, outline, front, back=None):
        """Extrude a counterclockwise front profile. Leave flush inlays flat."""
        n = len(outline)
        vertices = [(x, y, front) for x, y in outline]
        faces = [list(range(n))]
        if back is not None:
            vertices.extend((x, y, back) for x, y in outline)
            for i in range(n):
                j = (i + 1) % n
                faces.append([i, i + n, j + n, j])
        self.add(name, vertices, faces, material)

    def bar(self, name, material, x, bottom, width, top, front, back=None):
        a, b = x - width / 2, x + width / 2
        self.trim(name, material, [(a, bottom), (b, bottom), (b, top), (a, top)], front, back)

    def slope(self, name, material, x, width, back, high, front, low, thick):
        """Bent metal or timber with a constant slope away from the building."""
        section = [(high, back), (low, front), (low - thick, front), (high - thick, back)]
        vertices = [(x + side * width / 2, y, z) for side in (-1, 1) for y, z in section]
        faces = [[3, 2, 1, 0], [4, 5, 6, 7]]
        faces.extend([i, (i + 1) % 4, (i + 1) % 4 + 4, i + 4] for i in range(4))
        self.add(name, vertices, faces, material)

    def glass(self, x, bottom, width, top, z):
        """Two shallow reflected bands, clipped to one pane."""
        a, b, h = x - width / 2, x + width / 2, top - bottom
        self.bar('Klaas', blue, x, bottom, width, top, z)
        self.trim('Peegeldus', sky, [(a, bottom + h*.56), (b, bottom + h*.77),
                                     (b, top), (a, top)], z+.002)
        self.trim('Läige', cloud, [(a, bottom + h*.24), (b, bottom + h*.45),
                                   (b, bottom + h*.49), (a, bottom + h*.28)], z+.002)

    def export(self, dimensions):
        positions, colors = [], []
        for obj in self.collection.objects:
            mesh = obj.data
            rgb = [round(c, 5) for c in mesh.materials[0].diffuse_color[:3]]
            mesh.calc_loop_triangles()
            for tri in mesh.loop_triangles:
                if tri.area <= 0:
                    raise ValueError(f'Degenerate face: {obj.name}')
                for i in tri.vertices:
                    x, y, z = mesh.vertices[i].co
                    positions.extend(round(v, 4) or 0 for v in (x, z, -y))
                    colors.extend(rgb)
        width, height, depth = dimensions
        for axis, bounds in enumerate([(-width/2, width/2), (0, height), (0, depth)]):
            values = positions[axis::3]
            assert (min(values), max(values)) == bounds, (self.collection.name, axis)
        assert len(positions) == len(colors) < 1300 * 3
        print(self.collection.name, len(positions) // 3, 'vertices', dimensions)
        return [positions, colors]


def wooden_window():
    f = Facade('Puitaken', -2.15)
    f.bar('Leng', green, 0, .04, 1.43, 1.66, .036, 0)
    for side in (-1, 1):
        f.bar('Piirdelaud', ivory, .65*side, .07, .14, 1.615, .121, .01)
        f.bar('Servaliist', shade, .692*side, .11, .018, 1.605, .135, .12)
        f.bar('Valts', teal, .553*side, .13, .054, 1.545, .093, .032)
        for low, high in [(.17, .624), (.658, 1.117), (1.176, 1.522)]:
            f.glass(.278*side, low, .496, high, .052)
        for y in (.22, 1.024, 1.42):
            f.bar('Hing', brass, .571*side, y, .026, y+.071, .129, .085)
    for low, high in [(.09,.17), (.624,.658), (1.117,1.176), (1.522,1.603)]:
        f.bar('Rõhtpross', ivory, 0, low, 1.12, high, .105, .035)
    f.bar('Püstpross', ivory, 0, .14, .06, 1.566, .115, .034)
    f.bar('Sulur', brass, .028, .784, .024, .898, .152, .109)
    f.bar('Silluse laud', ivory, 0, 1.59, 1.534, 1.694, .142, 0)
    for i in range(-5, 6):
        x = i*.119
        f.trim('Lõikemuster', teal, [(x-.04,1.645),(x,1.615),(x+.04,1.645),(x,1.675)], .144)
    f.slope('Silluse veenina', teal, 0, 1.65, 0, 1.75, .19, 1.714, .036)
    f.slope('Aknaplekk', zinc, 0, 1.595, 0, .123, .21, .064, .023)
    f.bar('Aknalaua serv', teal, 0, 0, 1.526, .061, .197, 0)
    return f.export((1.65, 1.75, .21))


def modern_window():
    f = Facade('Korteriaken', 0)
    f.bar('Metallraam', steel, 0, .06, 1.61, 1.75, .042, 0)
    f.bar('Tihend', seal, 0, .1, 1.51, 1.692, .068, .04)
    f.glass(-.264, .155, .928, 1.652, .071)
    f.glass(.517, .177, .397, 1.151, .076)
    f.glass(.517, 1.263, .397, 1.626, .076)
    for x in (-.762, .762):
        f.bar('Raami külg', white, x, .088, .078, 1.727, .114, .024)
    for y in (.086, 1.655):
        f.bar('Raami põõn', white, 0, y, 1.465, y+.069, .114, .04)
    f.bar('Vahepost', white, .246, .149, .074, 1.658, .119, .042)
    for x in (.295, .733):
        f.bar('Avatav raam', shade, x, .14, .04, 1.663, .142, .065)
    for y in (.145, 1.15, 1.223, 1.626):
        f.bar('Tuulutusaken', white, .516, y, .43, y+.041, .142, .066)
    f.bar('Tuulutusava', steel, .516, 1.19, .43, 1.226, .12)
    for j in range(6):
        f.bar('Ribakardin', zinc, .517, 1.321+j*.051, .398, 1.345+j*.051, .082)
    f.bar('Käepide', steel, .29, .641, .027, .78, .168, .139)
    f.slope('Veeplekk', zinc, 0, 1.65, 0, .12, .176, .046, .02)
    f.bar('Tilgaserv', steel, 0, 0, 1.65, .04, .18, .166)
    return f.export((1.65, 1.75, .18))


def door():
    f = Facade('Tuulekojaga välisuks', 2.15)
    for width, bottom, depth in [(1.68,0,.9),(1.49,.142,.609)]:
        f.bar('Paekiviaste', basalt, 0, bottom, width-.034, bottom+.108, depth-.022, 0)
        f.bar('Astmeplaat', stone, 0, bottom+.108, width, bottom+.142, depth, 0)
    f.bar('Lävepakk', slate, 0, .279, 1.21, .323, .246, 0)
    f.bar('Ukseleht', green, 0, .288, 1.128, 2.164, .075, 0)
    for side in (-1, 1):
        f.bar('Ukselengi piire', ivory, side*.614, .287, .123, 2.179, .137, 0)
        f.bar('Kitsas serv', shade, side*.67, .317, .027, 2.17, .15, .12)
        x = side*.219
        for low, high in [(.424,.712),(.789,1.211)]:
            f.bar('Tahvli raam', edge, x, low, .364, high, .094, .074)
            f.bar('Uksetahvel', teal, x, low+.028, .31, high-.028, .112, .094)
    f.bar('Klaasiraam', edge, 0, 1.365, .84, 2.062, .103, .074)
    f.glass(0, 1.402, .768, 2.025, .107)
    for sign in (-1, 1):
        f.trim('Ristpross', ivory, [(-.384,1.714-.311*sign-.016),(.384,1.714+.311*sign-.016),
                                     (.384,1.714+.311*sign+.016),(-.384,1.714-.311*sign+.016)], .116)
    f.bar('Kirjapilu', brass, 0, 1.251, .309, 1.323, .122, .072)
    f.bar('Pilu', seal, 0, 1.277, .256, 1.299, .124)
    f.bar('Lukukilp', brass, .481, 1.059, .06, 1.279, .116, .072)
    f.bar('Ukselink', brass, .419, 1.197, .156, 1.231, .174, .116)
    f.bar('Sillus', ivory, 0, 2.141, 1.41, 2.29, .158, 0)
    for side in (-1, 1):
        x = side*.617
        f.slope('Tugipuu', teal, x, .086, .11, 1.803, .618, 2.201, .107)
        f.bar('Varikatuse tala', ivory, x, 2.18, .115, 2.26, .754, 0)
    f.slope('Varikatus', slate, 0, 1.70, 0, 2.473, .818, 2.31, .067)
    for i in range(-3,4):
        f.slope('Valts', steel, .252*i, .023, 0, 2.5, .818, 2.337, .029)
    f.bar('Räästalaud', ivory, 0, 2.188, 1.7, 2.27, .822, .776)
    return f.export((1.70, 2.50, .90))


facades = {'wood': wooden_window(), 'modern': modern_window(), 'door': door()}
bpy.ops.wm.save_as_mainfile(filepath='/tmp/Hiiumaa-fassaadid.blend')
output = '// Original Blender meshes. Generated by tools/make_facades.py.\nconst realFacades = '
(ROOT / 'src/real-facades.js').write_text(output + json.dumps(facades, separators=(',', ':')) + ';\n')
