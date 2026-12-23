"""Delade geometrihjälpare för GRÅBOX originella hamnprops (CC0, byggda i Blender).

Lågpoly-verktyg: fasade lådor, bevelade cylindrar, korrugerade plåtar, rör,
ringar och export med statistik. Används av tools/generate_harbor_props.py.
Blender-koordinater: X = bredd, Y = djup (-Y är framsidan), Z = upp.
glTF-exporten konverterar till Y-up så att -Y blir +Z i Three.js.
"""
import json
import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


def hex_to_linear(hex_color):
    """sRGB-hex -> linjär RGB (Blender/Principled förväntar linjära värden)."""
    h = hex_color.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def make_material(name, hex_color, metallic=0.0, roughness=0.8):
    """Skapa (eller återanvänd) ett tydligt namngivet PBR-material."""
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    rgb = hex_to_linear(hex_color)
    bsdf.inputs['Base Color'].default_value = (*rgb, 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    mat.diffuse_color = (*rgb, 1.0)
    mat.metallic = metallic
    mat.roughness = roughness
    return mat


class Builder:
    """Samlar primitiver per material; varje material blir en mesh i GLB:n."""

    def __init__(self, materials):
        self.materials = materials
        self.groups = {}

    # -- intern bokföring ----------------------------------------------------
    def _finish(self, bm, mat_name):
        bm.normal_update()
        me = bpy.data.meshes.new('tmp')
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new('tmp', me)
        ob.data.materials.append(self.materials[mat_name])
        bpy.context.scene.collection.objects.link(ob)
        self.groups.setdefault(mat_name, []).append(ob)
        return ob

    @staticmethod
    def _apply(bm, matrix):
        bmesh.ops.transform(bm, matrix=matrix, verts=bm.verts)

    # -- primitiver ----------------------------------------------------------
    def box(self, mat, size, loc, rot=(0.0, 0.0, 0.0), bevel=0.0, smooth=False):
        sx, sy, sz = size
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co.x *= sx
            v.co.y *= sy
            v.co.z *= sz
        if bevel > 0:
            bmesh.ops.bevel(
                bm, geom=list(bm.edges), offset=bevel, offset_type='OFFSET',
                segments=1, profile=0.5, affect='EDGES', clamp_overlap=True,
            )
        for f in bm.faces:
            f.smooth = smooth
        m = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        self._apply(bm, m)
        return self._finish(bm, mat)

    def cyl(self, mat, r, h, loc, axis='Z', sides=12, bevel=0.0, r2=None,
            cap=True, rot=(0.0, 0.0, 0.0), smooth=True):
        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm, cap_ends=cap, cap_tris=False, segments=sides,
            radius1=r, radius2=(r if r2 is None else r2), depth=h,
        )
        bm.normal_update()
        if bevel > 0:
            rim = [e for e in bm.edges if all(abs(abs(v.co.z) - h / 2.0) < 1e-4 for v in e.verts)]
            if rim:
                bmesh.ops.bevel(
                    bm, geom=rim, offset=bevel, offset_type='OFFSET',
                    segments=1, profile=0.5, affect='EDGES', clamp_overlap=True,
                )
        bm.normal_update()
        for f in bm.faces:
            f.smooth = smooth and abs(f.normal.z) < 0.92
        axis_rot = Matrix.Identity(4)
        if axis == 'X':
            axis_rot = Matrix.Rotation(math.radians(90), 4, 'Y')
        elif axis == 'Y':
            axis_rot = Matrix.Rotation(math.radians(-90), 4, 'X')
        m = (Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4() @ axis_rot)
        self._apply(bm, m)
        return self._finish(bm, mat)

    def rod(self, mat, p0, p1, radius, sides=8, bevel=0.0):
        """Cylinder mellan två punkter (rör, armeringsjärn, kabel)."""
        a = Vector(p0)
        b = Vector(p1)
        d = b - a
        length = d.length
        if length < 1e-5:
            return None
        bm = bmesh.new()
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=sides,
            radius1=radius, radius2=radius, depth=length,
        )
        bm.normal_update()
        if bevel > 0:
            rim = [e for e in bm.edges if all(abs(abs(v.co.z) - length / 2.0) < 1e-4 for v in e.verts)]
            if rim:
                bmesh.ops.bevel(bm, geom=rim, offset=bevel, offset_type='OFFSET',
                                segments=1, profile=0.5, affect='EDGES', clamp_overlap=True)
            bm.normal_update()
        for f in bm.faces:
            f.smooth = abs(f.normal.z) < 0.9
        rot = Vector((0.0, 0.0, 1.0)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        self._apply(bm, Matrix.Translation((a + b) * 0.5) @ rot)
        return self._finish(bm, mat)

    def sheet(self, mat, profile, z0, height, thickness, rows=2, xoff=0.0,
              ybase=0.0, lean=0.0, rot=(0.0, 0.0, 0.0), pivot=None, smooth=False):
        """Korrugerad/bockad plåt: profil [(x, y)], extruderad i Z med tjocklek."""
        bm = bmesh.new()
        n = len(profile)
        vs = [[], []]
        for side in (0, 1):
            for r in range(rows + 1):
                z = z0 + height * r / rows
                f = r / rows
                for (px, py) in profile:
                    vs[side].append(bm.verts.new((xoff + px, ybase + py + thickness * side + lean * f, z)))

        def face(verts):
            try:
                bm.faces.new(verts)
            except ValueError:
                pass

        for side in (0, 1):
            for r in range(rows):
                for i in range(n - 1):
                    a = vs[side][r * n + i]
                    b = vs[side][r * n + i + 1]
                    c = vs[side][(r + 1) * n + i + 1]
                    d = vs[side][(r + 1) * n + i]
                    face((a, b, c, d) if side == 0 else (d, c, b, a))
        for r in (0, rows):
            for i in range(n - 1):
                o0, o1 = vs[0][r * n + i], vs[0][r * n + i + 1]
                i0, i1 = vs[1][r * n + i], vs[1][r * n + i + 1]
                face((o0, o1, i1, i0) if r == rows else (i0, i1, o1, o0))
        for i in (0, n - 1):
            for r in range(rows):
                o0, o1 = vs[0][r * n + i], vs[0][(r + 1) * n + i]
                i0, i1 = vs[1][r * n + i], vs[1][(r + 1) * n + i]
                face((o0, o1, i1, i0) if i == 0 else (i0, i1, o1, o0))
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        for f in bm.faces:
            f.smooth = smooth
        if pivot is None:
            pivot = (xoff, ybase, z0)
        m = (Matrix.Translation(Vector(pivot)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
             @ Matrix.Translation(-Vector(pivot)))
        self._apply(bm, m)
        return self._finish(bm, mat)

    def ring(self, mat, r_out, r_in, thickness, loc, rot=(0.0, 0.0, 0.0), sides=18, smooth=True):
        """Hålring (hjulring/trumma) i XY-planet, tjocklek längs Z."""
        bm = bmesh.new()
        z0, z1 = -thickness / 2.0, thickness / 2.0
        v = {}
        for i in range(sides):
            a = 2.0 * math.pi * i / sides
            ca, sa = math.cos(a), math.sin(a)
            for key, r, z in (('ot', r_out, z1), ('ob', r_out, z0), ('it', r_in, z1), ('ib', r_in, z0)):
                v[(i, key)] = bm.verts.new((r * ca, r * sa, z))
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((v[(i, 'ob')], v[(j, 'ob')], v[(j, 'ot')], v[(i, 'ot')]))
            bm.faces.new((v[(i, 'it')], v[(j, 'it')], v[(j, 'ib')], v[(i, 'ib')]))
            bm.faces.new((v[(i, 'ot')], v[(j, 'ot')], v[(j, 'it')], v[(i, 'it')]))
            bm.faces.new((v[(i, 'ib')], v[(j, 'ib')], v[(j, 'ob')], v[(i, 'ob')]))
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.normal_update()
        for f in bm.faces:
            # Ytter- och innerväggar blir mjuka; ringens fram-/baksida förblir plan.
            f.smooth = smooth and abs(f.normal.z) < 0.7
        m = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        self._apply(bm, m)
        return self._finish(bm, mat)


def export_prop(builder, kind, glb_name, out_dir):
    """Slå ihop per material, räkna trianglar/mått, exportera GLB och logga."""
    parts = []
    for mat_name, objs in builder.groups.items():
        if len(objs) > 1:
            bpy.ops.object.select_all(action='DESELECT')
            for ob in objs:
                ob.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            bpy.ops.object.join()
        ob = objs[0]
        short = mat_name.replace('Harbor', '')
        ob.name = f'{kind}__{short}'
        ob.data.name = ob.name
        # Join ska lämna en materialplats; städa bort eventuella dubbletter.
        slots = [slot.material for slot in ob.material_slots if slot.material is not None]
        if len(slots) > 1:
            for poly in ob.data.polygons:
                poly.material_index = 0
            while len(ob.data.materials) > 1:
                ob.data.materials.pop(index=len(ob.data.materials) - 1)
        parts.append(ob)

    tris = 0
    verts = 0
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for ob in parts:
        me = ob.data
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        verts += len(me.vertices)
        for v in me.vertices:
            p = ob.matrix_world @ v.co
            for i in range(3):
                mn[i] = min(mn[i], p[i])
                mx[i] = max(mx[i], p[i])

    size = mx - mn
    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, glb_name)
    bpy.ops.object.select_all(action='DESELECT')
    for ob in parts:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_normals=True,
        export_texcoords=False,
        export_tangents=False,
        export_materials='EXPORT',
    )
    stats = {
        'file': glb_name,
        'kind': kind,
        'tris': tris,
        'verts': verts,
        'parts': [ob.name for ob in parts],
        'materials': [mat_name for mat_name in builder.groups],
        'size': {'width_x': round(size.x, 3), 'height_z': round(size.z, 3), 'depth_y': round(size.y, 3)},
        'min': [round(v, 3) for v in mn],
        'max': [round(v, 3) for v in mx],
        'bytes': os.path.getsize(path),
    }
    print('HARBOR_PROP_STATS ' + json.dumps(stats, ensure_ascii=False), flush=True)
    return stats
