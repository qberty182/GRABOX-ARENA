#!/usr/bin/env python3
"""GRÅBOX — Blender-generator för VK-72:s och RX-7:s förstapersonssikten.

Körs headless med Blender 5.3:

    "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" ^
        --background --python tools/blender_weapon_sights.py

Skriptet bygger och exporterar tre rena, fasade GLB:er till
`public/models/weapons/` (1 enhet = 1 meter, Y uppåt, mynningen mot −Z):

    vk72-rear-sight.glb   VK-72 bakre ghost-ring-sikte (tunn ram, låg bas,
                          diskret vindratt, skyddande öron, siktlinje i origin)
    vk72-front-sight.glb  VK-72 främre korn med sluten tunn bågskärm (ring),
                          smal pelare och självlysande orange prick (siktlinjen i origin)
    rx7-scope.glb         RX-7 kikarsikte: svarvad tub med mjukt utfallande
                          klockor, solskydd, belagda linser, torn med räfflade
                          rattar, dioptri-ring och integrerat dubbelfäste

ORIGIN OCH SKALA (dokumenteras även i viewmodel-sights.ts)

  Alla tre modellerna är byggda i *vapnets lokala rum* (meter, 1:1):
  +X = skyttens höger, +Y = upp, +Z = mot kolven, −Z = mot mynningen.
  Blender är Z-upp; `TO_BL` roterar (x, y, z) → (x, −z, y) och glTF-exporten
  `export_yup=True` roterar tillbaka, så att GLB:ns koordinater är identiska
  med vapnets lokala rum. Varje GLB har sin nod i (0, 0, 0) och inga
  föräldratransformer.

  vk72-rear-sight.glb
      Origin = mitten av ghost-ringens öppning, i ringens plan (z = 0).
      Siktlinjen går genom origin; ringens innerradie är 18,0 mm och
      godstjockleken 2,0 mm (ytterradie 20,0 mm). Basen sträcker sig ned till
      y = −44,5 mm (läggs på VK-72:ans dust cover, vars topp ligger på
      vapen-y = 0,0550 → monteringspunkt i vapnet: (0, 0,098, 0,018)).
      Mått: 58,6 × 70,2 × 46,0 mm (X × Y × Z), 5 544 trianglar.
  vk72-front-sight.glb
      Origin = centrum av den självlysande orange kornpricken, i kornets plan.
      Siktlinjen går genom origin; kornets topp/prick ligger på y = 0.
      Klämringen greppar pipan (vapen-y = 0,006, radie 12,5 mm → lokal
      y = −92 mm). Monteringspunkt i vapnet: (0, 0,098, −0,500).
      Mått: 43,7 × 127,7 × 26,0 mm, 4 392 trianglar.
  rx7-scope.glb
      Origin = optiska axelns mitt, i tubens mittplan (z = 0). Den optiska
      axeln är vapen-y = 0,120; monteringspunkt i vapnet: (0, 0,120, −0,025).
      Fästets undersida ligger på lokal y = −44 mm (vapen-y = 0,076 = RX-7:ans
      skena). Solskyddets framkant z = −285 mm, eyecupens bakkant z = +216 mm,
      total längd ca 501 mm; tubdiameter 30 mm, objektiv 70,6 mm, okular 71 mm.
      24 836 trianglar. Linserna är separata material (ScopeLens / ScopeCoating)
      så att de kan ges våt, belagd optik i Three.js.

Materialen är rena PBR-metaller (Principled BSDF → glTF metallic/roughness)
och namnges `Sight*` respektive `Scope*`; viewmodel-sights.ts känner igen dem
och justerar envMapIntensity efter scenens PMREM-miljö. Inga texturer, inga
data-URI:er, ingen base64 — allt är procedurgeometri.

Efter varje export läser skriptet tillbaka GLB-bufferten och skriver ut
triangelantal, materialnamn, nodtransform och bounding box (verifiering).
"""

import math
import os
import struct
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "models", "weapons")

# Vapenrum (x höger, y upp, z mot kolven) -> Blender (Z upp).
TO_BL = Matrix(((1.0, 0.0, 0.0, 0.0), (0.0, 0.0, -1.0, 0.0), (0.0, 1.0, 0.0, 0.0), (0.0, 0.0, 0.0, 1.0)))
TO_BL_INV = TO_BL.transposed()

TAU = math.pi * 2.0
SMOOTH_ANGLE = 36.0


# ---------------------------------------------------------------------------
#  Material
# ---------------------------------------------------------------------------

def srgb(hex_color):
    """#rrggbb (sRGB) -> linjära RGBA-värden som Principled BSDF förväntar sig."""
    h = hex_color.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (out[0], out[1], out[2], 1.0)


def material(name, hex_color, metallic, roughness, emission=None, emission_strength=0.0, coat=0.0):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = False  # glTF doubleSided: tryggt för tunna ringar/linser
    mat.diffuse_color = srgb(hex_color)
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = srgb(hex_color)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission:
        bsdf.inputs["Emission Color"].default_value = srgb(emission)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if coat > 0.0:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.06
    return mat


def make_materials():
    """Skapar hela paletten en gång; oanvända material exporteras inte."""
    m = {}
    # VK-72 järnsikte: fosfaterat stål, maskerade kanter, diskret orange index.
    m["SightSteel"] = material("SightSteel", "#2a3037", 0.78, 0.40)
    m["SightEdge"] = material("SightEdge", "#8f99a2", 0.95, 0.24)
    m["SightBore"] = material("SightBore", "#08090b", 0.25, 0.82)
    m["SightAccent"] = material("SightAccent", "#e56b22", 0.42, 0.40, "#e56b22", 0.22)
    m["SightGlow"] = material("SightGlow", "#ff7418", 0.0, 0.32, "#ff6410", 1.9)
    # RX-7 kikarsikte: eloxerad grafit, maskinbearbetade kanter, gummi, belagd optik.
    m["ScopeBody"] = material("ScopeBody", "#2f3540", 0.80, 0.33)
    m["ScopeEdge"] = material("ScopeEdge", "#9ba5ae", 0.95, 0.20)
    m["ScopeBore"] = material("ScopeBore", "#06080a", 0.22, 0.84)
    m["ScopeRubber"] = material("ScopeRubber", "#111214", 0.0, 0.92)
    m["ScopeLens"] = material("ScopeLens", "#0a2a44", 0.84, 0.035, "#0b3d5e", 0.40, coat=0.8)
    m["ScopeCoating"] = material("ScopeCoating", "#3a2c6b", 0.88, 0.09, "#2c205c", 0.34, coat=0.7)
    m["ScopeAccent"] = material("ScopeAccent", "#e56b22", 0.45, 0.38, "#e56b22", 0.28)
    return m


# ---------------------------------------------------------------------------
#  Lågnivå-byggare (all geometri hamnar i vapenrum via TO_BL, objektens
#  transform är alltid identitet så att join() behåller origin i (0,0,0)).
# ---------------------------------------------------------------------------

def _new_object(name, bm, mat):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    return obj


def _shade(bm, smooth_angle=SMOOTH_ANGLE, recalc=True):
    """Sätt mjuka ytor + vassa kanter (vinkel > smooth_angle) inför exporten."""
    if recalc:
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    limit = math.radians(smooth_angle)
    for face in bm.faces:
        face.smooth = True
    for edge in bm.edges:
        if len(edge.link_faces) == 2:
            try:
                edge.smooth = edge.calc_face_angle(0.0) < limit
            except ValueError:
                edge.smooth = False
        else:
            edge.smooth = False


def _bevel(bm, width, segments=2):
    if width <= 0.0:
        return
    bmesh.ops.bevel(
        bm,
        geom=list(bm.edges),
        offset=width,
        offset_type="OFFSET",
        segments=segments,
        profile=0.5,
        affect="EDGES",
        clamp_overlap=True,
    )


def _transform(obj, matrix):
    """Baka in en vapenrumstransformation i meshen (origin förblir (0,0,0))."""
    s = TO_BL @ matrix @ TO_BL_INV
    obj.data.transform(s)
    obj.data.update()


def revolve(name, profile, mat, segments=48, center_xy=(0.0, 0.0), smooth_angle=SMOOTH_ANGLE, bevel=0.0, bevel_segments=2):
    """Varvtalskropp kring vapen-Z. `profile` = [(z, r), ...] sluten loop.

    Punkter med r = 0 blir poler (triangelfläkt); övriga blir ringar. Profilen
    kan vara en solid (börjar/slutar på axeln) eller en ihålig ring (loop runt
    ett tvärsnitt, t.ex. solskydd eller fästklämma).
    """
    bm = bmesh.new()
    cx, cy = center_xy
    rings = []
    for z, r in profile:
        if abs(r) < 1e-7:
            rings.append([bm.verts.new(Vector((cx, -z, cy)))])
        else:
            ring = []
            for k in range(segments):
                a = TAU * k / segments
                x = cx + r * math.cos(a)
                y = cy + r * math.sin(a)
                ring.append(bm.verts.new(Vector((x, -z, y))))
            rings.append(ring)
    n = len(profile)
    for i in range(n):
        a = rings[i]
        b = rings[(i + 1) % n]
        if len(a) == 1 and len(b) == 1:
            continue
        for k in range(segments):
            k2 = (k + 1) % segments
            if len(a) == 1:
                bm.faces.new((a[0], b[k], b[k2]))
            elif len(b) == 1:
                bm.faces.new((a[k], a[k2], b[0]))
            else:
                bm.faces.new((a[k], a[k2], b[k2], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bevel > 0.0:
        _bevel(bm, bevel, bevel_segments)
    _shade(bm, smooth_angle, recalc=True)
    return _new_object(name, bm, mat)


def extruded(name, points_xy, z0, z1, mat, bevel=0.0009, bevel_segments=2, smooth_angle=SMOOTH_ANGLE):
    """Extrudera en XY-polygon (vapenrum) längs Z mellan z0 och z1, med fasning."""
    bm = bmesh.new()
    front = [bm.verts.new(Vector((x, -z1, y))) for x, y in points_xy]
    back = [bm.verts.new(Vector((x, -z0, y))) for x, y in points_xy]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    n = len(points_xy)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[j], front[i], back[i], back[j]))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bevel > 0.0:
        _bevel(bm, bevel, bevel_segments)
    _shade(bm, smooth_angle, recalc=True)
    return _new_object(name, bm, mat)


def box(name, size, center, mat, rot=(0.0, 0.0, 0.0), bevel=0.001, bevel_segments=2, smooth_angle=SMOOTH_ANGLE):
    """Rundad låda i vapenrum: storlek (x, y, z), centrum, Euler-rotation (XYZ)."""
    sx, sy, sz = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    rot_m = Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[0], 4, "X")
    local = Matrix.Translation(Vector(center)) @ rot_m @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bm.transform(TO_BL @ local @ TO_BL_INV)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bevel > 0.0:
        _bevel(bm, bevel, bevel_segments)
    _shade(bm, smooth_angle, recalc=True)
    return _new_object(name, bm, mat)


def cylinder(name, radius, length, center, axis, mat, segments=32, bevel=0.001, bevel_segments=2,
             end_radius=None, smooth_angle=SMOOTH_ANGLE):
    """Fasad cylinder (ev. konisk) längs 'x', 'y' eller 'z' i vapenrum."""
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segments,
        radius1=radius, radius2=radius if end_radius is None else end_radius, depth=length,
    )
    # bmesh-konen ligger längs Blender-Z. Tolka först om till vapenrum
    # (vapen +Y) och rotera sedan +Y -> vald axel, med centrum kvar i vapenrum.
    rot = Matrix.Identity(4)
    if axis == "x":
        rot = Matrix.Rotation(-math.pi / 2.0, 4, "Z")   # vapen +Y -> +X
    elif axis == "z":
        rot = Matrix.Rotation(math.pi / 2.0, 4, "X")    # vapen +Y -> +Z
    local = Matrix.Translation(Vector(center)) @ rot
    bm.transform(TO_BL @ local @ TO_BL_INV)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bevel > 0.0:
        rim = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(30.0)]
        if rim:
            bmesh.ops.bevel(bm, geom=rim, offset=bevel, offset_type="OFFSET", segments=bevel_segments,
                            profile=0.5, affect="EDGES", clamp_overlap=True)
    _shade(bm, smooth_angle, recalc=True)
    return _new_object(name, bm, mat)


def arc_hood(name, r_in, r_out, z0, z1, a0, a1, mat, steps=32, bevel=0.0007, bevel_segments=2):
    """Bågformat skärmtak (annulär sektor) i XY-planet, extruderad i Z."""
    bm = bmesh.new()
    rings = []
    for i in range(steps + 1):
        a = a0 + (a1 - a0) * i / steps
        ca, sa = math.cos(a), math.sin(a)
        ring = [
            bm.verts.new(Vector((r_in * ca, -z0, r_in * sa))),
            bm.verts.new(Vector((r_out * ca, -z0, r_out * sa))),
            bm.verts.new(Vector((r_out * ca, -z1, r_out * sa))),
            bm.verts.new(Vector((r_in * ca, -z1, r_in * sa))),
        ]
        rings.append(ring)
    for i in range(steps):
        a, b = rings[i], rings[i + 1]
        for k in range(4):
            k2 = (k + 1) % 4
            bm.faces.new((a[k], a[k2], b[k2], b[k]))
    bm.faces.new(tuple(rings[0]))
    bm.faces.new(tuple(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if bevel > 0.0:
        _bevel(bm, bevel, bevel_segments)
    _shade(bm, SMOOTH_ANGLE, recalc=True)
    return _new_object(name, bm, mat)


def sphere(name, radius, center, mat, segments=24, rings=14):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius)
    bm.transform(Matrix.Translation(TO_BL @ Vector(center)))
    _shade(bm, 60.0, recalc=True)
    return _new_object(name, bm, mat)


def radial_ribs_z(prefix, count, radius, t0, t1, thickness, depth, mat, bevel=0.0004, phase=0.0, center_xy=(0.0, 0.0)):
    """Räfflor runt en Z-axel (t.ex. dioptri-ring): små rundade tänder."""
    objs = []
    cx, cy = center_xy
    zc = (t0 + t1) * 0.5
    for i in range(count):
        a = phase + TAU * i / count
        c = (cx + radius * math.cos(a), cy + radius * math.sin(a), zc)
        objs.append(box(f"{prefix}-{i:02d}", (depth, thickness, t1 - t0), c, mat, rot=(0.0, 0.0, a),
                        bevel=bevel, bevel_segments=1))
    return objs


def orient_objects(objs, center, axis_dir, scale=1.0):
    """Flytta objekt byggda kring lokal +Z till en axel/position i vapenrummet."""
    rot = Matrix.Identity(4)
    if axis_dir == "y":
        rot = Matrix.Rotation(-math.pi / 2.0, 4, "X")   # lokal +Z -> +Y
    elif axis_dir == "x":
        rot = Matrix.Rotation(math.pi / 2.0, 4, "Y")    # lokal +Z -> +X
    elif axis_dir == "-x":
        rot = Matrix.Rotation(-math.pi / 2.0, 4, "Y")   # lokal +Z -> -X
    elif axis_dir == "-y":
        rot = Matrix.Rotation(math.pi / 2.0, 4, "X")
    m = Matrix.Translation(Vector(center)) @ rot @ Matrix.Scale(scale, 4)
    for o in objs:
        _transform(o, m)


def join(name, objs):
    objs = [o for o in objs if o is not None]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    obj.data.name = name
    return obj


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------------------------------------------------------------------------
#  VK-72 bakre ghost-ring-sikte
#  Origin = ringens öppningscentrum i ringens plan. Ring: r_in 18 mm, r_out 20 mm.
# ---------------------------------------------------------------------------

def build_vk72_rear_sight():
    m = bpy.data.materials
    steel, edge, bore, accent = m["SightSteel"], m["SightEdge"], m["SightBore"], m["SightAccent"]
    objs = []

    # Låg, fasningad basplatta som vilar på dust covern (topp vapen-y 0,055).
    objs.append(box("base-plate", (0.046, 0.0060, 0.046), (0.0, -0.0415, 0.004), steel, bevel=0.0016, bevel_segments=3))
    # Dovetail-liknande sadel: smal midja upp mot ringen (rör aldrig hålet).
    pedestal = [
        (-0.0195, -0.0405), (0.0195, -0.0405), (0.0214, -0.0382), (0.0214, -0.0312),
        (0.0146, -0.0244), (0.0094, -0.0232), (0.0094, -0.0192),
        (-0.0094, -0.0192), (-0.0094, -0.0232), (-0.0146, -0.0244),
        (-0.0214, -0.0312), (-0.0214, -0.0382),
    ]
    objs.append(extruded("pedestal", pedestal, -0.014, 0.018, steel, bevel=0.0012, bevel_segments=2))

    # Ghost ring: tunn (2 mm) ring med mjukt avfasade kanter.
    ring_profile = [
        (-0.0034, 0.0180), (-0.0034, 0.0192), (-0.0030, 0.0198), (-0.0024, 0.0200),
        (0.0024, 0.0200), (0.0030, 0.0198), (0.0034, 0.0192), (0.0034, 0.0180),
    ]
    objs.append(revolve("ghost-ring", ring_profile, steel, segments=56))
    # Polerad innerkant mot skytten (fångar ljuset i ADS).
    lip_profile = [
        (0.0032, 0.0181), (0.0032, 0.0189), (0.0036, 0.0193), (0.0040, 0.0189), (0.0040, 0.0181),
    ]
    objs.append(revolve("ghost-ring-lip", lip_profile, edge, segments=56))

    # Skyddande öron: slanka, utåtlutande blad med fasade kanter och rundad topp.
    right_ear = [
        (0.0188, -0.0132), (0.0232, -0.0132), (0.0240, -0.0082), (0.0234, 0.0026),
        (0.0228, 0.0126), (0.0244, 0.0188), (0.0240, 0.0242), (0.0228, 0.0258),
        (0.0206, 0.0256), (0.0196, 0.0222), (0.0194, 0.0170), (0.0190, 0.0070), (0.0188, -0.0040),
    ]
    objs.append(extruded("ear-right", right_ear, -0.0036, 0.0026, steel, bevel=0.0009, bevel_segments=2))
    objs.append(extruded("ear-left", [(-x, y) for x, y in right_ear], -0.0036, 0.0026, steel, bevel=0.0009, bevel_segments=2))

    # Diskret vindratt på höger örons baksida: liten räfflad trumma med orange index.
    knob = [revolve("wind-knob", [
        (0.0002, 0.0), (0.0002, 0.0052), (0.0008, 0.0056), (0.0056, 0.0056),
        (0.0064, 0.0050), (0.0068, 0.0042), (0.0068, 0.0),
    ], steel, segments=24)]
    # 12 räfflor runt Z
    knob += radial_ribs_z("wind-rib", 12, 0.0055, 0.0018, 0.0058, 0.0012, 0.0012, steel, bevel=0.0003)
    knob.append(revolve("wind-cap", [
        (0.0064, 0.0), (0.0064, 0.0036), (0.0072, 0.0034), (0.0078, 0.0024), (0.0078, 0.0),
    ], edge, segments=20))
    knob.append(cylinder("wind-dot", 0.0010, 0.0009, (0.0, 0.0, 0.0082), "z", accent, segments=12, bevel=0.0002))
    orient_objects(knob, (0.0240, -0.0048, 0.0042), "z", 1.0)
    objs += knob

    # Genomgående klämbult med sexkantshuvud och orange vittnesmärke.
    objs.append(cylinder("clamp-bolt", 0.0040, 0.050, (0.0, -0.0338, 0.004), "x", edge, segments=20, bevel=0.0007))
    objs.append(cylinder("clamp-head", 0.0064, 0.0052, (0.0262, -0.0338, 0.004), "x", steel, segments=6, bevel=0.0010, bevel_segments=2))
    objs.append(cylinder("clamp-socket", 0.0028, 0.0012, (0.0290, -0.0338, 0.004), "x", bore, segments=6, bevel=0.0003))
    objs.append(cylinder("clamp-dot", 0.0010, 0.0008, (0.0298, -0.0338, 0.0072), "x", accent, segments=10, bevel=0.0002))
    objs.append(cylinder("clamp-nut", 0.0056, 0.0044, (-0.0262, -0.0338, 0.004), "x", steel, segments=6, bevel=0.0010, bevel_segments=2))

    # Två små insexskruvar på basplattans bakre krage.
    for sx in (-0.0135, 0.0135):
        objs.append(cylinder(f"base-screw-{sx}", 0.0028, 0.0022, (sx, -0.0382, 0.0218), "y", edge, segments=14, bevel=0.0005))
        objs.append(cylinder(f"base-socket-{sx}", 0.0013, 0.0006, (sx, -0.0370, 0.0218), "y", bore, segments=6, bevel=0.0002))

    return join("vk72-rear-sight", objs)


# ---------------------------------------------------------------------------
#  VK-72 främre korn
#  Origin = kornprickens centrum (siktlinjen). Klämring kring pipan (lokal y = -92 mm).
# ---------------------------------------------------------------------------

def build_vk72_front_sight():
    m = bpy.data.materials
    steel, edge, bore, accent, glow = m["SightSteel"], m["SightEdge"], m["SightBore"], m["SightAccent"], m["SightGlow"]
    objs = []

    # Klämring kring pipan (pipa: vapen-y 0,006, radie 12,5 mm -> lokal y -92 mm).
    clamp_cy = -0.092
    objs.append(revolve("barrel-clamp", [
        (-0.0130, 0.0126), (-0.0130, 0.0164), (-0.0116, 0.0178), (-0.0045, 0.0182),
        (0.0045, 0.0182), (0.0116, 0.0178), (0.0130, 0.0164), (0.0130, 0.0126),
    ], steel, segments=40, center_xy=(0.0, clamp_cy)))
    # Låg krage där tornet möter klämringen.
    objs.append(box("tower-collar", (0.028, 0.0090, 0.018), (0.0, -0.0728, 0.0), steel, bevel=0.0024, bevel_segments=3))
    # Klämskruv på höger sida.
    objs.append(cylinder("clamp-screw", 0.0046, 0.0070, (0.0195, clamp_cy, 0.0), "x", steel, segments=18, bevel=0.0008))
    objs.append(cylinder("clamp-screw-cap", 0.0034, 0.0026, (0.0234, clamp_cy, 0.0), "x", edge, segments=16, bevel=0.0006))
    objs.append(cylinder("clamp-screw-socket", 0.0016, 0.0008, (0.0248, clamp_cy, 0.0), "x", bore, segments=6, bevel=0.0002))
    objs.append(cylinder("clamp-screw-dot", 0.0009, 0.0008, (0.0251, clamp_cy + 0.0036, 0.0), "x", accent, segments=10, bevel=0.0002))

    # Slank pelare med smal midja upp mot den slutna bågskärmen (ringen).
    # Pelarens axel och ringen delar siktlinje med den bakre ghostringen.
    pillar = [
        (-0.0108, -0.0790), (0.0108, -0.0790), (0.0108, -0.0700), (0.0072, -0.0560),
        (0.0054, -0.0420), (0.0054, -0.0310), (0.0070, -0.0245), (0.0086, -0.0200),
        (0.0086, -0.0160), (-0.0086, -0.0160), (-0.0086, -0.0200), (-0.0070, -0.0245),
        (-0.0054, -0.0310), (-0.0054, -0.0420), (-0.0072, -0.0560), (-0.0108, -0.0700),
    ]
    objs.append(extruded("sight-pillar", pillar, -0.0062, 0.0062, steel, bevel=0.0010, bevel_segments=2))

    # Sluten, tunn bågskärm (ring) kring kornet: 35 mm ytterdiameter, 2,7 mm gods.
    # Ringens centrum = siktlinjen, så kornet blir koncentriskt med ghostringen.
    hood_ring = [
        (-0.0082, 0.0148), (-0.0082, 0.0158), (-0.0074, 0.0169), (-0.0060, 0.0175),
        (0.0060, 0.0175), (0.0074, 0.0169), (0.0082, 0.0158), (0.0082, 0.0148),
    ]
    objs.append(revolve("hood-ring", hood_ring, steel, segments=48))
    # Polerad bakkant på bågskärmen (fångar ljuset och ger ren kant i ADS).
    objs.append(revolve("hood-ring-lip", [
        (0.0078, 0.0150), (0.0078, 0.0159), (0.0084, 0.0162), (0.0089, 0.0158), (0.0089, 0.0150),
    ], edge, segments=48))

    # Smal kornstolpe med rundad topp under pricken.
    post = [
        (-0.0020, -0.0230), (0.0020, -0.0230), (0.0017, -0.0140), (0.0014, -0.0045),
        (0.0011, -0.0012), (-0.0011, -0.0012), (-0.0014, -0.0045), (-0.0017, -0.0140),
    ]
    objs.append(extruded("post", post, -0.0017, 0.0017, steel, bevel=0.0005, bevel_segments=2))

    # Självlysande kornprick (sfär) med siktlinjen exakt i origin.
    objs.append(sphere("glow-dot", 0.0024, (0.0, 0.0002, 0.0010), glow, segments=24, rings=14))
    # Tunn mörk bricka bakom pricken så att den läses mot bågskärmen.
    objs.append(cylinder("dot-seat", 0.0026, 0.0012, (0.0, 0.0002, -0.0014), "z", bore, segments=16, bevel=0.0003))

    return join("vk72-front-sight", objs)


# ---------------------------------------------------------------------------
#  RX-7 kikarsikte
#  Origin = optiska axelns mitt (z = 0). Optisk axel = vapen-y 0,120.
#  Solskyddets framkant z = -285 mm, eyecupens bakkant z = +216 mm.
# ---------------------------------------------------------------------------

def build_rx7_scope():
    m = bpy.data.materials
    body, edge, bore, rubber = m["ScopeBody"], m["ScopeEdge"], m["ScopeBore"], m["ScopeRubber"]
    lens, coating, accent = m["ScopeLens"], m["ScopeCoating"], m["ScopeAccent"]
    objs = []

    # --- Huvudkropp: tub (r 15 mm) + mjuka, konkava övergångar + klockor ----
    profile = [(-0.172, 0.0), (-0.172, 0.0338), (-0.1700, 0.0344), (-0.1670, 0.0346), (-0.152, 0.0346)]
    for i in range(1, 7):
        t = i / 7.0
        s = t * t * (3.0 - 2.0 * t)
        profile.append((-0.152 + 0.048 * t, 0.0346 + (0.0150 - 0.0346) * s))
    profile += [(-0.104, 0.0150), (0.094, 0.0150)]
    for i in range(1, 7):
        t = i / 7.0
        s = t * t * (3.0 - 2.0 * t)
        profile.append((0.094 + 0.056 * t, 0.0150 + (0.0300 - 0.0150) * s))
    profile += [(0.150, 0.0300), (0.154, 0.0308), (0.186, 0.0308), (0.190, 0.0300), (0.192, 0.0288), (0.192, 0.0)]
    objs.append(revolve("scope-body", profile, body, segments=56))

    # --- Solskydd (ihålig, 3,2 mm vägg) + maskinbearbetad skarvring ----------
    objs.append(revolve("sunshade", [
        (-0.285, 0.0342), (-0.283, 0.0350), (-0.278, 0.0353), (-0.172, 0.0353),
        (-0.172, 0.0330), (-0.285, 0.0330),
    ], body, segments=56))
    objs.append(revolve("trim-ring", [
        (-0.181, 0.0348), (-0.179, 0.0364), (-0.171, 0.0364), (-0.1685, 0.0348),
        (-0.1685, 0.0334), (-0.181, 0.0334),
    ], edge, segments=56))
    # Mörk innerhylsa i solskyddet så att objektivet ligger indraget och skyddat.
    objs.append(revolve("objective-bore", [
        (-0.285, 0.0308), (-0.285, 0.0332), (-0.240, 0.0332), (-0.240, 0.0308),
    ], bore, segments=56))

    # --- Objektiv: välvt, blåtonat glas med violett coatingskant ---------------
    objs.append(revolve("objective-lens", [
        (-0.2360, 0.0), (-0.2360, 0.0308), (-0.2390, 0.0314), (-0.2440, 0.0314),
        (-0.2458, 0.0306), (-0.2472, 0.0290), (-0.2490, 0.0252), (-0.2508, 0.0200),
        (-0.2524, 0.0136), (-0.2534, 0.0070), (-0.2538, 0.0),
    ], lens, segments=48))
    objs.append(revolve("objective-coating", [
        (-0.2470, 0.0298), (-0.2470, 0.0316), (-0.2440, 0.0316), (-0.2440, 0.0298),
    ], coating, segments=48))

    # --- Okular: klocka, dioptri-ring med räfflor, gummerad eyecup, bakre lins --
    objs.append(revolve("diopter-ring", [
        (0.1635, 0.0306), (0.1650, 0.0318), (0.1668, 0.0324), (0.1812, 0.0324),
        (0.1830, 0.0318), (0.1845, 0.0306),
    ], body, segments=56))
    diopter_ribs = radial_ribs_z("diopter-rib", 26, 0.0327, 0.1678, 0.1802, 0.0016, 0.0013, body, bevel=0.00035)
    objs += diopter_ribs
    objs.append(revolve("eyepiece-trim", [
        (0.1848, 0.0300), (0.1848, 0.0316), (0.1860, 0.0320), (0.1884, 0.0316), (0.1890, 0.0300),
    ], edge, segments=56))
    objs.append(revolve("eyepiece-bore", [
        (0.1920, 0.0240), (0.1920, 0.0264), (0.2060, 0.0264), (0.2060, 0.0240),
    ], bore, segments=48))
    objs.append(revolve("eyepiece-lens", [
        (0.1978, 0.0), (0.1978, 0.0240), (0.2024, 0.0248), (0.2036, 0.0248),
        (0.2046, 0.0240), (0.2058, 0.0220), (0.2070, 0.0186), (0.2080, 0.0140),
        (0.2087, 0.0080), (0.2090, 0.0),
    ], lens, segments=48))
    objs.append(revolve("eyepiece-coating", [
        (0.2026, 0.0228), (0.2026, 0.0246), (0.2042, 0.0246), (0.2042, 0.0228),
    ], coating, segments=48))
    objs.append(revolve("eyecup", [
        (0.1880, 0.0302), (0.1930, 0.0334), (0.1985, 0.0352), (0.2040, 0.0358),
        (0.2090, 0.0350), (0.2130, 0.0332), (0.2152, 0.0310), (0.2158, 0.0288),
        (0.2140, 0.0268), (0.2100, 0.0258), (0.2020, 0.0255), (0.1960, 0.0262),
        (0.1880, 0.0272),
    ], rubber, segments=56))

    # --- Fokuseringsring (zoom) på tuben mellan tornet och bakre fästet --------
    objs.append(revolve("zoom-ring", [
        (0.0100, 0.0150), (0.0116, 0.0172), (0.0136, 0.0178), (0.0264, 0.0178),
        (0.0284, 0.0172), (0.0300, 0.0150),
    ], body, segments=48))
    objs += radial_ribs_z("zoom-rib", 22, 0.0180, 0.0140, 0.0260, 0.0017, 0.0013, body, bevel=0.00035)

    # --- Integrerat dubbelfäste: bas, klämmor, byglar och skruvar ---------------
    # Basen är 180 mm lång (lokal z -92..+88 mm) så att hela fästet vilar på
    # RX-7:ans toppskena när siktet monteras på (0, 0,120, -0,025).
    objs.append(box("mount-base", (0.038, 0.014, 0.180), (0.0, -0.0370, -0.002), body, bevel=0.0026, bevel_segments=3))
    # Låg ryggrad längs basen som binder ihop byglarna.
    objs.append(box("mount-spine", (0.026, 0.010, 0.160), (0.0, -0.0300, -0.002), body, bevel=0.0022, bevel_segments=3))
    ring_z = (-0.070, 0.060)
    for zc in ring_z:
        # Bygel kring tuben (r_in 14,8 mm, r_out 22 mm, 30 mm bred).
        objs.append(revolve(f"ring-{zc}", [
            (zc - 0.0150, 0.0148), (zc - 0.0150, 0.0188), (zc - 0.0126, 0.0212),
            (zc - 0.0108, 0.0220), (zc + 0.0108, 0.0220), (zc + 0.0126, 0.0212),
            (zc + 0.0150, 0.0188), (zc + 0.0150, 0.0148),
        ], body, segments=48))
        # Pelare ner till basen.
        objs.append(box(f"post-{zc}", (0.030, 0.030, 0.030), (0.0, -0.0270, zc), body, bevel=0.0040, bevel_segments=3))
        # Övre klämmplatta med två insexskruvar.
        objs.append(box(f"ring-cap-{zc}", (0.019, 0.0054, 0.022), (0.0, 0.0238, zc), body, bevel=0.0020, bevel_segments=2))
        for sx in (-0.0056, 0.0056):
            objs.append(cylinder(f"ring-screw-{zc}-{sx}", 0.0024, 0.0030, (sx, 0.0272, zc), "y", edge, segments=14, bevel=0.0005))
            objs.append(cylinder(f"ring-socket-{zc}-{sx}", 0.0011, 0.0006, (sx, 0.0287, zc), "y", bore, segments=6, bevel=0.0002))
        # Sidokäkar som griper om skenan + genomgående bult.
        for sx in (-1, 1):
            objs.append(box(f"jaw-{zc}-{sx}", (0.0075, 0.0140, 0.030), (sx * 0.0215, -0.0378, zc), body, bevel=0.0018, bevel_segments=2))
            objs.append(cylinder(f"jaw-bolt-{zc}-{sx}", 0.0046, 0.0032, (sx * 0.0262, -0.0378, zc - 0.0070), "x", edge, segments=16, bevel=0.0008))
            objs.append(cylinder(f"jaw-socket-{zc}-{sx}", 0.0021, 0.0006, (sx * 0.0279, -0.0378, zc - 0.0070), "x", bore, segments=6, bevel=0.0002))

    # Orange indexmärke på basens bakkant (mot skytten).
    objs.append(box("mount-index", (0.012, 0.0016, 0.0030), (0.0, -0.0296, 0.0790), accent, bevel=0.0006, bevel_segments=2))

    # --- Torn: höjd (topp), vind (höger), parallax (vänster) -------------------
    def turret(prefix, scale, rib_count):
        parts = []
        # Trumma med krage, räfflad midja och fasnad topp (lokal +Z = tornets axel).
        parts.append(revolve(f"{prefix}-drum", [
            (0.0, 0.0), (0.0, 0.0164), (0.0012, 0.0176), (0.0046, 0.0176),
            (0.0056, 0.0152), (0.0064, 0.0150), (0.0196, 0.0150),
            (0.0210, 0.0142), (0.0220, 0.0132), (0.0226, 0.0122), (0.0226, 0.0108),
            (0.0238, 0.0104), (0.0242, 0.0092), (0.0256, 0.0086), (0.0262, 0.0070),
            (0.0262, 0.0),
        ], body, segments=32))
        parts += radial_ribs_z(f"{prefix}-rib", rib_count, 0.0152, 0.0070, 0.0190, 0.0016, 0.0016, body, bevel=0.00035)
        parts.append(revolve(f"{prefix}-index", [
            (0.0196, 0.0150), (0.0196, 0.0157), (0.0202, 0.0160), (0.0212, 0.0157), (0.0216, 0.0150),
        ], accent, segments=32))
        parts.append(box(f"{prefix}-slot", (0.0016, 0.0180, 0.0014), (0.0, 0.0, 0.0264), accent, bevel=0.0004, bevel_segments=1))
        orient_objects(parts, (0.0, 0.0, 0.0), "z", scale)
        return parts

    # Höjd: sadel på tubens topp (y 0,015) + torn.
    objs.append(box("elev-saddle", (0.036, 0.017, 0.050), (0.0, 0.0185, -0.020), body, bevel=0.0045, bevel_segments=3))
    elev = turret("elev", 1.0, 18)
    orient_objects(elev, (0.0, 0.0268, -0.020), "y", 1.0)
    objs += elev
    # Vind: sadel på tubens högersida + torn (något mindre).
    objs.append(box("wind-saddle", (0.018, 0.036, 0.050), (0.0160, 0.0, -0.020), body, bevel=0.0045, bevel_segments=3))
    wind = turret("wind", 0.94, 16)
    orient_objects(wind, (0.0248, 0.0, -0.020), "x", 1.0)
    objs += wind
    # Parallax: mindre ratt på vänster sida, längre fram.
    objs.append(box("para-saddle", (0.014, 0.030, 0.040), (-0.0150, 0.0, 0.032), body, bevel=0.0040, bevel_segments=3))
    para = turret("para", 0.80, 16)
    orient_objects(para, (-0.0228, 0.0, 0.032), "-x", 1.0)
    objs += para

    return join("rx7-scope", objs)


# ---------------------------------------------------------------------------
#  Export + GLB-verifiering
# ---------------------------------------------------------------------------

def export_glb(obj, filename):
    path = os.path.join(OUT_DIR, filename)
    os.makedirs(OUT_DIR, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_texcoords=False,
        export_normals=True,
        export_tangents=False,
        export_materials="EXPORT",
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_skins=False,
        export_morph=False,
        export_extras=False,
        export_vertex_color="NONE",
    )
    return path


def read_glb(path):
    with open(path, "rb") as fh:
        data = fh.read()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    assert magic == b"glTF" and version == 2 and length == len(data), "Inte en giltig GLB"
    offset = 12
    doc = None
    binary = b""
    while offset < len(data):
        clen, ctype = struct.unpack_from("<II", data, offset)
        chunk = data[offset + 8: offset + 8 + clen]
        if ctype == 0x4E4F534A:
            doc = __import__("json").loads(chunk.decode("utf-8"))
        elif ctype == 0x004E4942:
            binary = chunk
        offset += 8 + clen + ((4 - clen % 4) % 4 if clen % 4 else 0)
    return doc, binary, len(data)


def verify_glb(path):
    doc, blob, size = read_glb(path)
    accessors = doc.get("accessors", [])
    materials = [m.get("name", "?") for m in doc.get("materials", [])]
    triangles = 0
    vertices = 0
    lo = [1e9, 1e9, 1e9]
    hi = [-1e9, -1e9, -1e9]
    for mesh in doc.get("meshes", []):
        for prim in mesh.get("primitives", []):
            assert prim.get("mode", 4) == 4, "Endast trianglar förväntas"
            if "indices" in prim:
                triangles += accessors[prim["indices"]]["count"] // 3
            else:
                triangles += accessors[prim["attributes"]["POSITION"]]["count"] // 3
            pos = accessors[prim["attributes"]["POSITION"]]
            vertices += pos["count"]
            for i in range(3):
                lo[i] = min(lo[i], pos["min"][i])
                hi[i] = max(hi[i], pos["max"][i])
    nodes = doc.get("nodes", [])
    transforms = [n for n in nodes if any(k in n for k in ("matrix", "translation", "rotation", "scale"))]
    report = {
        "file": os.path.basename(path),
        "bytes": size,
        "nodes": len(nodes),
        "meshes": len(doc.get("meshes", [])),
        "primitives": sum(len(m.get("primitives", [])) for m in doc.get("meshes", [])),
        "triangles": triangles,
        "vertices": vertices,
        "materials": materials,
        "bounds_min_m": [round(v, 4) for v in lo],
        "bounds_max_m": [round(v, 4) for v in hi],
        "size_mm": [round((hi[i] - lo[i]) * 1000.0, 1) for i in range(3)],
        "node_transforms": transforms,
        "extensions_used": doc.get("extensionsUsed", []),
    }
    print("GLB-REPORT " + __import__("json").dumps(report, ensure_ascii=False))
    return report


def main():
    only = None
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if "--only" in args:
        only = args[args.index("--only") + 1]
    specs = [
        ("vk72-rear-sight.glb", build_vk72_rear_sight),
        ("vk72-front-sight.glb", build_vk72_front_sight),
        ("rx7-scope.glb", build_rx7_scope),
    ]
    reports = []
    for filename, builder in specs:
        if only and only not in filename:
            continue
        reset_scene()
        make_materials()
        obj = builder()
        # Säkerhetskontroll: allt ska ha origin i (0,0,0) och identitetstransform.
        assert all(abs(v) < 1e-9 for v in obj.location), "Objektets origin är inte (0,0,0)"
        path = export_glb(obj, filename)
        reports.append(verify_glb(path))
    print("BLENDER-SIGHTS-DONE " + __import__("json").dumps({"exports": len(reports), "triangles": sum(r["triangles"] for r in reports)}, ensure_ascii=False))


if __name__ == "__main__":
    main()

