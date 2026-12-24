"""GRÅBOX — Harborfront 01 v2: headless Blender-pipeline för sex hero-tillgångar.

Körning (headless, från repo-roten):
    "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background \
        --python tools/generate_harbor_v2.py

Skriptet bygger all geometri procedurellt med bmesh (originalverk, CC0 1.0) —
inga externa modeller, texturer, bilder eller animationer. Varje GLB innehåller
exakt EN nod, EN mesh och en primitiv per material (en draw call per material i
Three.js). Efter exporten läses GLB:ns JSON/binary-chunk tillbaka och verifieras
(antal noder/mesher/primitiver, material, trianglar, bytes, bounds, frånvaro av
bilder/texturer/animationer). Resultatet skrivs till docs/qa/harbor-hero-assets.json.

Tillgångar (alla mått i meter, glTF = Y-up; Blender = Z-up och -Y framåt):
    gantry-crane.glb       portalkran, bom +X till x≈32, apex (0, 28.7, 0)
    distant-ship.glb       kustlastfartyg, längd ≈58 m, vattenlinje y=2.0
    bollard-rope.glb       gjutjärnspollare med rostband och tågvirke
    worn-pallet.glb        sliten träpall 1.2 × 0.16 × 1.0 m
    electrical-cabinet.glb elskåp 0.9 × 1.7 × 0.42 m, framsida +Z
    conduit-run.glb        4 m konduktörssträcka längs X, vägg bakom z=0

Blender-koordinater: X = bredd, Y = djup (-Y är framsidan), Z = upp.
glTF-exporten (export_yup=True) avbildar (x, y, z) → (x, z, -y).

Körning med "-- --only=gantry-crane,distant-ship" bygger bara valda tillgångar
(används vid iterering; QA-JSON skrivs endast vid komplett körning).

Originalverk för GRÅBOX — CC0 1.0.
"""
import hashlib
import json
import math
import os
import struct
import sys

import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_harbor_common import Builder, hex_to_linear  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'public', 'models', 'harbor-hero')
QA_PATH = os.path.join(ROOT, 'docs', 'qa', 'harbor-hero-assets.json')

TAU = 2.0 * math.pi


# ===========================================================================
# 1. Materialpalett (namn, sRGB-hex, metallic, roughness[, emission-hex])
#    Alla namn har prefixet HarborHero<Asset>* enligt specifikationen.
# ===========================================================================
MATERIAL_SPECS = {
    # -- Gantry crane -------------------------------------------------------
    'HarborHeroCraneSteel': ('#3f4b50', 0.66, 0.52),
    'HarborHeroCraneDark': ('#222a2e', 0.55, 0.58),
    'HarborHeroCraneAccent': ('#a9792f', 0.22, 0.58),
    'HarborHeroCraneRust': ('#6f4530', 0.15, 0.84),
    'HarborHeroCraneCable': ('#191e20', 0.35, 0.50),
    'HarborHeroCraneGlass': ('#27353b', 0.20, 0.22),
    'HarborHeroCraneWarm': ('#ffb055', 0.0, 0.40, '#ffb055'),
    'HarborHeroCraneBeacon': ('#ff3a24', 0.0, 0.35, '#ff2a1a'),
    # -- Distant ship -------------------------------------------------------
    'HarborHeroShipHull': ('#3b4a50', 0.35, 0.58),
    'HarborHeroShipHullRed': ('#6b3a2e', 0.12, 0.76),
    'HarborHeroShipDeck': ('#60655f', 0.10, 0.82),
    'HarborHeroShipSuper': ('#c2beb0', 0.05, 0.74),
    'HarborHeroShipTrim': ('#8a8f88', 0.30, 0.62),
    'HarborHeroShipDark': ('#20272a', 0.40, 0.60),
    'HarborHeroShipAccent': ('#b07a2e', 0.20, 0.60),
    'HarborHeroShipWindow': ('#ffc06a', 0.0, 0.35, '#ffb45a'),
    'HarborHeroShipBeacon': ('#ff3a24', 0.0, 0.35, '#ff2a1a'),
    'HarborHeroShipContainerA': ('#8a4034', 0.20, 0.70),
    'HarborHeroShipContainerB': ('#2f595b', 0.20, 0.70),
    'HarborHeroShipContainerC': ('#9a7a3c', 0.20, 0.70),
    # -- Bollard ------------------------------------------------------------
    'HarborHeroBollardIron': ('#2e3436', 0.70, 0.50),
    'HarborHeroBollardRust': ('#7a4a2e', 0.15, 0.85),
    'HarborHeroBollardRope': ('#9c865c', 0.00, 0.93),
    # -- Pallet -------------------------------------------------------------
    'HarborHeroPalletWood': ('#94764f', 0.00, 0.86),
    'HarborHeroPalletWoodDark': ('#59452e', 0.00, 0.90),
    'HarborHeroPalletMetal': ('#3a3a36', 0.70, 0.55),
    # -- Electrical cabinet -------------------------------------------------
    'HarborHeroCabinetSteel': ('#56666a', 0.55, 0.52),
    'HarborHeroCabinetDark': ('#20272a', 0.40, 0.62),
    'HarborHeroCabinetDoor': ('#687878', 0.45, 0.50),
    'HarborHeroCabinetHazard': ('#c79a35', 0.10, 0.60),
    'HarborHeroCabinetLamp': ('#ffb347', 0.0, 0.35, '#ffb347'),
    # -- Conduit run --------------------------------------------------------
    'HarborHeroConduitSteel': ('#5a6568', 0.65, 0.46),
    'HarborHeroConduitCopper': ('#b16b3d', 0.85, 0.34),
    'HarborHeroConduitDark': ('#232a2d', 0.35, 0.60),
    'HarborHeroConduitBox': ('#465457', 0.50, 0.55),
}


def make_hero_material(name, spec):
    """Principled-material utan texturer; emission ≤ 1.0 så inga extensioner behövs."""
    color, metallic, roughness = spec[0], spec[1], spec[2]
    emission = spec[3] if len(spec) > 3 else None
    mat = bpy.data.materials.new(name)
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    rgb = hex_to_linear(color)
    bsdf.inputs['Base Color'].default_value = (*rgb, 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if emission is not None:
        bsdf.inputs['Emission Color'].default_value = (*hex_to_linear(emission), 1.0)
        bsdf.inputs['Emission Strength'].default_value = 1.0
    # Viewport-färg (används av workbench-förhandsvisningen) och enkelriktade ytor.
    mat.diffuse_color = (*rgb, 1.0)
    mat.metallic = metallic
    mat.roughness = roughness
    mat.use_backface_culling = True
    return mat


# ===========================================================================
# 2. Geometrihjälpare på Builder: samlar allt per material i en BMesh var, så
#    att slutresultatet blir EN mesh med en materialplats per material.
# ===========================================================================
def v3(x, y, z):
    return Vector((x, y, z))


def lerp(a, b, t):
    return a + (b - a) * t


def g3(x, y, z):
    """Blender (x, y, z) → glTF lokala koordinater [x, z, -y] (Y-up), 4 decimaler."""
    return [round(x, 4), round(z, 4), round(-y, 4)]


def g3_round(p):
    return [round(p[0], 4), round(p[1], 4), round(-p[2], 4)]


class HeroBuilder(Builder):
    """Builder som ackumulerar geometri per material utan temporära objekt."""

    def __init__(self, materials):
        self.materials = materials
        self.groups = {}
        self.parts = {}
        self.meta = {}
        self._masters = {}

    # -- ackumulering -------------------------------------------------------
    def _finish(self, bm, mat_name):
        bm.normal_update()
        master = self._masters.get(mat_name)
        if master is None:
            master = bmesh.new()
            self._masters[mat_name] = master
        vmap = {v: master.verts.new(v.co) for v in bm.verts}
        for f in bm.faces:
            try:
                nf = master.faces.new([vmap[v] for v in f.verts])
            except ValueError:
                continue
            nf.smooth = f.smooth
        bm.free()
        self.groups.setdefault(mat_name, [])
        self.parts[mat_name] = self.parts.get(mat_name, 0) + 1
        return None

    def to_object(self, name):
        """Slå ihop alla materialgrupper till en mesh + ett objekt (en nod i GLB)."""
        final = bmesh.new()
        me = bpy.data.meshes.new(name)
        order = [m for m in self.materials if m in self._masters]
        for idx, mat_name in enumerate(order):
            me.materials.append(self.materials[mat_name])
            src = self._masters[mat_name]
            vmap = {v: final.verts.new(v.co) for v in src.verts}
            for f in src.faces:
                try:
                    nf = final.faces.new([vmap[v] for v in f.verts])
                except ValueError:
                    continue
                nf.smooth = f.smooth
                nf.material_index = idx
            src.free()
        final.normal_update()
        final.to_mesh(me)
        final.free()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        self.meta['material_order'] = order
        return ob, order

    # -- extra primitiver ---------------------------------------------------
    def _solid(self, mat, bm, smooth=False, recalc=True, merge=0.0):
        if recalc:
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        if merge > 0.0:
            bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=merge)
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.normal_update()
        for f in bm.faces:
            f.smooth = smooth
        return self._finish(bm, mat)

    def beam(self, mat, p0, p1, w=0.16, h=None, up=(0.0, 0.0, 1.0),
             bevel=0.0, smooth=False):
        """Rektangulär balk mellan två punkter (w = sidled, h = längs 'up')."""
        h = w if h is None else h
        a, b_ = Vector(p0), Vector(p1)
        d = b_ - a
        length = d.length
        if length < 1e-6:
            return
        x = d / length
        u = Vector(up)
        if abs(x.dot(u)) > 0.985:
            u = Vector((0.0, 1.0, 0.0))
            if abs(x.dot(u)) > 0.985:
                u = Vector((1.0, 0.0, 0.0))
        y = u.cross(x).normalized()
        z = x.cross(y).normalized()
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co.x *= length
            v.co.y *= w
            v.co.z *= h
        if bevel > 0.0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel,
                            offset_type='OFFSET', segments=1, profile=0.5,
                            affect='EDGES', clamp_overlap=True)
        rot = Matrix((x, y, z)).transposed().to_4x4()
        rot.translation = (a + b_) * 0.5
        bmesh.ops.transform(bm, matrix=rot, verts=list(bm.verts))
        bm.normal_update()
        for f in bm.faces:
            f.smooth = smooth
        return self._finish(bm, mat)

    def sphere(self, mat, radius, center, seg=12, rings=8, smooth=True,
               squash=1.0):
        """UV-liknande sfär (polfan + kvadrater), deterministisk och billig."""
        cx, cy, cz = center
        bm = bmesh.new()
        top = bm.verts.new((cx, cy, cz + radius * squash))
        bottom = bm.verts.new((cx, cy, cz - radius * squash))
        rows = []
        for r in range(1, rings):
            lat = math.pi * r / rings
            z = math.cos(lat) * radius * squash
            rad = math.sin(lat) * radius
            rows.append([
                bm.verts.new((cx + math.cos(TAU * i / seg) * rad,
                              cy + math.sin(TAU * i / seg) * rad,
                              cz + z)) for i in range(seg)
            ])
        for i in range(seg):
            bm.faces.new((top, rows[0][i], rows[0][(i + 1) % seg]))
        for r in range(len(rows) - 1):
            for i in range(seg):
                j = (i + 1) % seg
                bm.faces.new((rows[r][i], rows[r + 1][i], rows[r + 1][j], rows[r][j]))
        for i in range(seg):
            bm.faces.new((rows[-1][i], bottom, rows[-1][(i + 1) % seg]))
        return self._solid(mat, bm, smooth=smooth)

    def lathe(self, mat, profile, sides=20, loc=(0.0, 0.0, 0.0), smooth=True):
        """Vriden profil [(radie, z), ...] nedifrån och upp; radie 0 = pol."""
        cx, cy, cz = loc
        bm = bmesh.new()
        rings = []
        for rad, z in profile:
            if rad <= 1e-6:
                rings.append([bm.verts.new((cx, cy, cz + z))])
            else:
                rings.append([
                    bm.verts.new((cx + rad * math.cos(TAU * i / sides),
                                  cy + rad * math.sin(TAU * i / sides),
                                  cz + z)) for i in range(sides)
                ])
        for a, b_ in zip(rings[:-1], rings[1:]):
            if len(a) == 1 and len(b_) == 1:
                continue
            if len(a) == 1:
                for i in range(sides):
                    bm.faces.new((a[0], b_[i], b_[(i + 1) % sides]))
            elif len(b_) == 1:
                for i in range(sides):
                    bm.faces.new((a[i], b_[0], a[(i + 1) % sides]))
            else:
                for i in range(sides):
                    j = (i + 1) % sides
                    bm.faces.new((a[i], b_[i], b_[j], a[j]))
        if len(rings[0]) > 1:
            bm.faces.new(list(reversed(rings[0])))
        if len(rings[-1]) > 1:
            bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.normal_update()
        for f in bm.faces:
            f.smooth = smooth and abs(f.normal.z) < 0.9
        return self._finish(bm, mat)

    def torus(self, mat, major_r, minor_r, loc=(0.0, 0.0, 0.0),
              rot=(0.0, 0.0, 0.0), major=18, minor=8, smooth=True):
        bm = bmesh.new()
        rings = []
        for i in range(major):
            th = TAU * i / major
            ring = []
            for j in range(minor):
                ph = TAU * j / minor
                rr = major_r + minor_r * math.cos(ph)
                ring.append(bm.verts.new((rr * math.cos(th), rr * math.sin(th),
                                          minor_r * math.sin(ph))))
            rings.append(ring)
        for i in range(major):
            ni = (i + 1) % major
            for j in range(minor):
                nj = (j + 1) % minor
                bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
        m = Matrix.Translation(Vector(loc)) @ Euler(rot, 'XYZ').to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=m, verts=list(bm.verts))
        return self._solid(mat, bm, smooth=smooth)

    def tube(self, mat, points, radius, sides=8, closed=False, rope=False,
             twist=0.0, strands=3, relief=0.11, smooth=True, caps=True,
             radius_end=None):
        """Svep en cirkel (eller tvinnad tågprofil) längs en polyline."""
        pts = [Vector(p) for p in points]
        n = len(pts)
        if n < 2:
            return
        tangents = []
        for i in range(n):
            if closed:
                t = pts[(i + 1) % n] - pts[(i - 1) % n]
            elif i == 0:
                t = pts[1] - pts[0]
            elif i == n - 1:
                t = pts[-1] - pts[-2]
            else:
                t = pts[i + 1] - pts[i - 1]
            tangents.append(t.normalized())
        arc = [0.0]
        for i in range(1, n):
            arc.append(arc[-1] + (pts[i] - pts[i - 1]).length)
        bm = bmesh.new()
        rings = []
        for i, (p, t) in enumerate(zip(pts, tangents)):
            ref = Vector((0.0, 0.0, 1.0))
            if abs(t.dot(ref)) > 0.9:
                ref = Vector((1.0, 0.0, 0.0))
                if abs(t.dot(ref)) > 0.9:
                    ref = Vector((0.0, 1.0, 0.0))
            u = (ref - t * ref.dot(t)).normalized()
            v = t.cross(u).normalized()
            rad = radius
            if radius_end is not None:
                rad = lerp(radius, radius_end, i / (n - 1))
            ring = []
            for j in range(sides):
                ph = TAU * j / sides
                rr = rad * (1.0 + relief * math.cos(strands * ph + twist * arc[i])) if rope else rad
                ring.append(bm.verts.new(p + u * (math.cos(ph) * rr) + v * (math.sin(ph) * rr)))
            rings.append(ring)
        count = n if closed else n - 1
        for i in range(count):
            a = rings[i]
            b_ = rings[(i + 1) % n]
            for j in range(sides):
                nj = (j + 1) % sides
                bm.faces.new((a[j], a[nj], b_[nj], b_[j]))
        if caps and not closed:
            bm.faces.new(list(reversed(rings[0])))
            bm.faces.new(rings[-1])
        return self._solid(mat, bm, smooth=smooth)

    def prism(self, mat, outline, a0, a1, plane='xy', matrix=None, smooth=False):
        """Extruderad 2D-polygon. plane='xy' → (u,v,a); 'xz' → (u,a,v); 'yz' → (a,u,v)."""
        def pt(u, v, a):
            if plane == 'xy':
                return (u, v, a)
            if plane == 'xz':
                return (u, a, v)
            return (a, u, v)
        bm = bmesh.new()
        lo = [bm.verts.new(pt(u, v, a0)) for u, v in outline]
        hi = [bm.verts.new(pt(u, v, a1)) for u, v in outline]
        bm.faces.new(lo)
        bm.faces.new(hi)
        m = len(outline)
        for i in range(m):
            j = (i + 1) % m
            bm.faces.new((lo[i], lo[j], hi[j], hi[i]))
        if matrix is not None:
            bmesh.ops.transform(bm, matrix=matrix, verts=list(bm.verts))
        return self._solid(mat, bm, smooth=smooth)

    def loft(self, mat, rings, smooth=True, merge=0.0, cap=True):
        """Stängd ring per station, ihopkopplad till ett slutet skal."""
        bm = bmesh.new()
        vr = [[bm.verts.new(Vector(p)) for p in ring] for ring in rings]
        n = len(vr[0])
        for i in range(len(vr) - 1):
            a, b_ = vr[i], vr[i + 1]
            for j in range(n):
                k = (j + 1) % n
                bm.faces.new((a[j], a[k], b_[k], b_[j]))
        if cap:
            bm.faces.new(list(reversed(vr[0])))
            bm.faces.new(vr[-1])
        return self._solid(mat, bm, smooth=smooth, merge=merge)


# ===========================================================================
# 3. GANTRY CRANE — "raw Nordic harbor" ship-to-shore portal crane
# ===========================================================================
CRANE_HX = 4.9                  # portal leg halvspanning i X
CRANE_HY = 5.5                  # portal leg halvspanning i djup (Z i glTF)
CRANE_LEG_TOP = 10.25
CRANE_DECK_Z = 11.18            # portal deck överst; tornet börjar här
CRANE_TOWER_TOP = 20.0
CRANE_APEX = (0.0, 0.0, 28.7)               # apex-fyrans centrum (glTF: 0, 28.7, 0)
CRANE_BOOM_ROOT = (1.35, 0.0, 20.55)
CRANE_BOOM_TRUSS_END = (31.55, 0.0, 23.82)
CRANE_BOOM_TIP = (32.0, 0.0, 23.9)          # bomspetsens fyrcentrum (glTF: 32, 23.9, 0)
CRANE_TROLLEY_X = 19.0
CRANE_HOOK = (19.9, 0.0, 8.42)

# Fyrarnas centrum (Blender-koordinater, radie) — samma lista bygger och dokumenterar.
CRANE_BEACONS = [
    ('apex', (0.0, 0.0, 28.7), 0.21),
    ('boomTip', (32.0, 0.0, 23.9), 0.21),
    ('midBoom', (16.5, 0.0, 23.31), 0.17),
    ('counterJibTail', (-8.65, 0.0, 21.05), 0.18),
    ('towerTopPort', (2.15, -2.05, 20.45), 0.16),
    ('towerTopStarboard', (2.15, 2.05, 20.45), 0.16),
]
# Fyra lanternor vid fyrcentrum (cabin: 3 fram + 2+2 sidor = 7 paneler).
CRANE_CABIN_WINDOWS = [
    (6.51, -0.86, 18.62), (6.51, 0.0, 18.62), (6.51, 0.86, 18.62),
    (4.40, -1.51, 18.62), (5.55, -1.51, 18.62),
    (4.40, 1.51, 18.62), (5.55, 1.51, 18.62),
]


def build_gantry_crane(b):
    steel = 'HarborHeroCraneSteel'
    dark = 'HarborHeroCraneDark'
    accent = 'HarborHeroCraneAccent'
    rust = 'HarborHeroCraneRust'
    cable = 'HarborHeroCraneCable'
    glass = 'HarborHeroCraneGlass'
    warm = 'HarborHeroCraneWarm'
    beacon = 'HarborHeroCraneBeacon'
    hx, hy = CRANE_HX, CRANE_HY

    # --- Bomram (behövs av pendanger, vagn och lyftblock) ------------------
    p0 = Vector(CRANE_BOOM_ROOT)
    p1 = Vector(CRANE_BOOM_TRUSS_END)
    baxis = p1 - p0
    blen = baxis.length
    bdir = baxis / blen
    bup = Vector((-bdir.z, 0.0, bdir.x)).normalized()
    pitch = math.atan2(bdir.z, bdir.x)

    def boom_point(t, vert=0.0, side=0.0):
        c = p0 + baxis * t
        hh = lerp(0.86, 0.46, t)
        hw = lerp(0.80, 0.48, t)
        return c + bup * (vert * hh) + Vector((0.0, side * hw, 0.0))

    # --- 3.1 Skenor, syllar, buffertar, kajfundament och bogier -------------
    for sy in (-1, 1):
        y = sy * hy
        b.box(dark, (13.7, 0.58, 0.34), (0.0, y, 0.21), bevel=0.03)
        b.box(steel, (13.9, 0.16, 0.12), (0.0, y, 0.40), bevel=0.015)
        for i in range(9):
            b.box(dark, (0.34, 1.02, 0.07), (-6.4 + i * 1.6, y, 0.035))
        # Kajfundament/balk under rälsen som når ned under havsytan (y = -0.6).
        b.box(dark, (14.4, 1.35, 0.42), (0.0, y, -0.21), bevel=0.04)
        b.box(rust, (14.46, 1.40, 0.10), (0.0, y, -0.38))
        for px in (-6.2, -3.1, 0.0, 3.1, 6.2):
            b.cyl(dark, 0.34, 0.68, (px, y, -0.72), sides=10)
            b.cyl(rust, 0.36, 0.12, (px, y, -0.58), sides=10)
        for sx in (-1, 1):
            b.box(accent, (0.22, 0.70, 0.46), (sx * 6.92, y, 0.46), bevel=0.03)
            b.box(rust, (0.16, 0.50, 0.20), (sx * 7.04, y, 0.30))
        for rx in (-3.9, 0.4, 4.2):
            b.box(rust, (0.9, 0.035, 0.21), (rx, y - 0.30, 0.22))

    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * hx, sy * hy
            # Boggi + hjul + accentband.
            b.box(dark, (1.50, 0.80, 0.42), (x, y, 0.92), bevel=0.04)
            b.box(accent, (1.34, 0.86, 0.10), (x, y, 1.16), bevel=0.02)
            for wx in (-0.45, 0.45):
                b.cyl(steel, 0.28, 0.16, (x + wx, y, 0.72), axis='Y', sides=14, bevel=0.02)
                b.cyl(dark, 0.10, 0.20, (x + wx, y, 0.72), axis='Y', sides=8)

            # --- 3.2 Portalben: fyra fackverkschord + ringar + X-kryss -----
            half = 0.42
            z0, z1 = 1.20, CRANE_LEG_TOP
            levels = [z0, 2.70, 4.25, 5.80, 7.35, 8.90, z1]
            c00, c01 = (-half, -half), (-half, half)
            c11, c10 = (half, half), (half, -half)
            face_pairs = [(c00, c01), (c01, c11), (c11, c10), (c10, c00)]
            for cx, cy in (c00, c01, c11, c10):
                b.beam(steel, (x + cx, y + cy, z0), (x + cx, y + cy, z1), 0.24, 0.24)
            for a, bb in face_pairs:
                for lz in levels:
                    b.beam(dark, (x + a[0], y + a[1], lz), (x + bb[0], y + bb[1], lz), 0.105, 0.13)
                for k in range(len(levels) - 1):
                    za, zb = levels[k], levels[k + 1]
                    b.beam(steel, (x + a[0], y + a[1], za), (x + bb[0], y + bb[1], zb), 0.085, 0.10)
                    b.beam(steel, (x + bb[0], y + bb[1], za), (x + a[0], y + a[1], zb), 0.085, 0.10)

            # Accentkrage + rostplåtar vid benfoten.
            for axis in ('x', 'y'):
                for sign in (-1, 1):
                    if axis == 'x':
                        loc = (x + sign * (half + 0.03), y, 1.58)
                        size = (0.07, 0.96, 0.32)
                    else:
                        loc = (x, y + sign * (half + 0.03), 1.58)
                        size = (0.96, 0.07, 0.32)
                    b.box(accent, size, loc, bevel=0.015)
            if sy < 0:
                b.box(rust, (0.50, 0.045, 0.66), (x + 0.10, y - half - 0.035, 2.35), bevel=0.012)
                b.box(rust, (0.40, 0.045, 0.32), (x - 0.14, y - half - 0.035, 3.30), rot=(0, 0.2, 0), bevel=0.01)

    # --- 3.3 Portalens toppram, däck och knäbågar ---------------------------
    for sy in (-1, 1):
        y = sy * hy
        b.box(steel, (11.3, 0.56, 0.82), (0.0, y, 10.62), bevel=0.04)
        for sx in (-1, 1):
            b.box(accent, (0.62, 0.64, 0.88), (sx * 5.26, y, 10.62), bevel=0.04)
        if sy < 0:
            b.box(accent, (8.2, 0.03, 0.20), (0.0, y - 0.295, 10.44))
            b.box(rust, (0.95, 0.035, 0.44), (-2.55, y - 0.31, 10.70), bevel=0.01)
            b.box(rust, (0.62, 0.035, 0.32), (1.95, y - 0.31, 10.50), bevel=0.01)
            b.box(rust, (0.80, 0.035, 0.26), (3.55, y - 0.31, 10.80), bevel=0.01)
    for sx in (-1, 1):
        b.box(steel, (0.56, 12.2, 0.82), (sx * hx, 0.0, 10.62), bevel=0.04)
    b.box(dark, (11.3, 11.9, 0.16), (0.0, 0.0, 11.10), bevel=0.02)
    for sy in (-1, 1):
        b.box(accent, (11.36, 0.10, 0.11), (0.0, sy * 5.95, 11.13))
    for sx in (-1, 1):
        b.box(accent, (0.10, 11.9, 0.11), (sx * 5.65, 0.0, 11.13))

    # Knäbågar mellan ben och toppram (i båda portalrytorna).
    for sy in (-1, 1):
        for sx in (-1, 1):
            b.beam(steel, (sx * (hx - 0.42), sy * hy, 8.85), (sx * (hx - 1.65), sy * hy, 10.38), 0.16, 0.20)
            b.beam(steel, (sx * hx, sy * (hy - 0.42), 8.85), (sx * hx, sy * (hy - 1.65), 10.38), 0.16, 0.20)
            b.beam(steel, (sx * (hx - 0.42), sy * hy, 8.85), (sx * hx, sy * (hy - 1.65), 10.38), 0.13, 0.16)
            b.beam(steel, (sx * (hx - 0.42), sy * hy, 8.85), (sx * (hx - 1.65), sy * hy, 10.38), 0.13, 0.16)

    # Stora X-stag i portalrytorna (övre halvan) + horisontell dragbalk.
    for sy in (-1, 1):
        y = sy * hy
        b.beam(steel, (-hx, y, 5.30), (hx, y, 10.05), 0.15, 0.20)
        b.beam(steel, (hx, y, 5.30), (-hx, y, 10.05), 0.15, 0.20)
        b.box(dark, (0.48, 0.18, 0.48), (0.0, y, 7.675), rot=(0, 0.7, 0), bevel=0.02)
        b.box(dark, (2 * hx, 0.22, 0.26), (0.0, y, 5.80), bevel=0.02)

    # Stege på främre vänstra benet.
    lx = -hx
    for lxo in (-0.24, 0.24):
        b.beam(dark, (lx + lxo, -hy - 0.50, 1.30), (lx + lxo, -hy - 0.50, 9.70), 0.05, 0.06)
    for i in range(17):
        b.box(dark, (0.52, 0.05, 0.035), (lx, -hy - 0.50, 1.50 + i * 0.50))
    for lz in (2.4, 5.2, 8.0):
        b.box(dark, (0.06, 0.24, 0.06), (lx - 0.24, -hy - 0.40, lz))
        b.box(dark, (0.06, 0.24, 0.06), (lx + 0.24, -hy - 0.40, lz))

    # --- 3.4 Torn: avsmalnande fackverk med maskinhus ----------------------
    tz = [CRANE_DECK_Z + (CRANE_TOWER_TOP - CRANE_DECK_Z) * k / 5.0 for k in range(6)]
    thx = [lerp(3.10, 2.15, k / 5.0) for k in range(6)]
    thy = [lerp(2.85, 2.05, k / 5.0) for k in range(6)]
    base_c = [(-1, -1), (-1, 1), (1, 1), (1, -1)]
    for sx, sy in base_c:
        b.beam(steel, (sx * thx[0], sy * thy[0], tz[0]),
               (sx * thx[-1], sy * thy[-1], tz[-1]), 0.27, 0.27)
    for k in range(6):
        corners = [(sx * thx[k], sy * thy[k], tz[k]) for sx, sy in base_c]
        for i in range(4):
            a, bb = corners[i], corners[(i + 1) % 4]
            b.beam(dark, a, bb, 0.15, 0.16)
    for k in range(5):
        lo = [(sx * thx[k], sy * thy[k], tz[k]) for sx, sy in base_c]
        hi = [(sx * thx[k + 1], sy * thy[k + 1], tz[k + 1]) for sx, sy in base_c]
        for i in range(4):
            j = (i + 1) % 4
            if k < 2:
                b.beam(steel, lo[i], hi[j], 0.10, 0.11)
                b.beam(steel, lo[j], hi[i], 0.10, 0.11)
            else:
                if (i + k) % 2 == 0:
                    b.beam(steel, lo[i], hi[j], 0.11, 0.12)
                else:
                    b.beam(steel, lo[j], hi[i], 0.11, 0.12)

    # Maskinhus uppe i tornet (döljer delar av fackverket men ger tyngd).
    b.box(steel, (3.7, 2.5, 2.35), (-0.55, 0.0, 16.75), bevel=0.06)
    b.box(accent, (3.96, 2.76, 0.12), (-0.55, 0.0, 17.99), bevel=0.03)
    b.box(accent, (3.74, 0.035, 0.16), (-0.55, -1.265, 15.82))
    # Lucka + handtag (mot -Y).
    b.box(dark, (0.72, 0.06, 1.75), (-1.55, -1.265, 16.55), bevel=0.02)
    b.box(steel, (0.06, 0.05, 0.22), (-1.24, -1.31, 16.55), bevel=0.01)
    for dz in (-0.68, 0.68):
        b.box(dark, (0.08, 0.04, 0.16), (-1.92, -1.30, 16.55 + dz))
    # Galler på maskinhuset (mörk ram + stållameller).
    b.box(dark, (1.26, 0.06, 0.94), (0.35, -1.265, 16.97), bevel=0.02)
    for i in range(5):
        b.box(steel, (1.10, 0.07, 0.075), (0.35, -1.30, 16.62 + i * 0.165), rot=(0.5, 0, 0))
    # Varm arbetslampa över luckan.
    b.box(warm, (0.18, 0.07, 0.10), (-1.55, -1.31, 17.55))
    b.box(dark, (0.30, 0.17, 0.05), (-1.55, -1.27, 17.63))

    # --- 3.5 A-ram + kungstolpe + fyrar ------------------------------------
    head = Vector((0.0, 0.0, 27.50))
    a_corners = [(sx * 2.15, sy * 2.05, CRANE_TOWER_TOP) for sx, sy in base_c]
    for c in a_corners:
        b.beam(steel, c, head, 0.22, 0.26)
    for tt in (0.42, 0.72):
        ringp = [Vector(c).lerp(head, tt) for c in a_corners]
        for i in range(4):
            b.beam(steel, ringp[i], ringp[(i + 1) % 4], 0.12, 0.14)
    for tt0, tt1 in ((0.42, 0.72),):
        for i in (0, 2):
            a0 = Vector(a_corners[i]).lerp(head, tt0)
            a1 = Vector(a_corners[(i + 1) % 4]).lerp(head, tt0)
            b0 = Vector(a_corners[i]).lerp(head, tt1)
            b1 = Vector(a_corners[(i + 1) % 4]).lerp(head, tt1)
            b.beam(steel, a0, b1, 0.09, 0.10)
            b.beam(steel, a1, b0, 0.09, 0.10)
    b.box(accent, (0.98, 0.88, 0.64), (0.0, 0.0, 27.62), bevel=0.05)
    b.box(dark, (0.52, 0.46, 0.16), (0.0, 0.0, 27.96), bevel=0.02)
    b.cyl(steel, 0.095, 0.46, (0.0, 0.0, 28.20), sides=10)
    b.cyl(accent, 0.14, 0.10, (0.0, 0.0, 28.02), sides=10)

    # --- 3.6 Motviktssvans (counter-jib) + motvikt --------------------------
    cj_x = [-2.25, -3.55, -4.85, -6.15, -7.45, -8.65]
    cj_top, cj_bot, cj_y = 20.55, 19.72, 0.62
    for side in (-1, 1):
        b.beam(steel, (cj_x[0], side * cj_y, cj_top), (cj_x[-1], side * cj_y, cj_top), 0.16, 0.17)
        b.beam(steel, (cj_x[0], side * cj_y, cj_bot), (cj_x[-1], side * cj_y, cj_bot), 0.13, 0.14)
    for xi in cj_x:
        b.beam(dark, (xi, -cj_y, cj_top), (xi, cj_y, cj_top), 0.13, 0.13)
        b.beam(dark, (xi, -cj_y, cj_bot), (xi, cj_y, cj_bot), 0.11, 0.11)
        for side in (-1, 1):
            b.beam(dark, (xi, side * cj_y, cj_bot), (xi, side * cj_y, cj_top), 0.10, 0.11)
    for k in range(len(cj_x) - 1):
        xa, xb = cj_x[k], cj_x[k + 1]
        for side in (-1, 1):
            b.beam(steel, (xa, side * cj_y, cj_bot), (xb, side * cj_y, cj_top), 0.085, 0.095)
            b.beam(steel, (xb, side * cj_y, cj_bot), (xa, side * cj_y, cj_top), 0.085, 0.095)
        b.beam(steel, (xa, -cj_y, cj_top), (xb, cj_y, cj_top), 0.075, 0.085)
        b.beam(steel, (xa, cj_y, cj_bot), (xb, -cj_y, cj_bot), 0.075, 0.085)
    # Svansens ändplåt + fyrstång.
    b.box(accent, (0.36, 1.50, 1.10), (-8.74, 0.0, 20.13), bevel=0.04)
    b.cyl(steel, 0.06, 0.40, (-8.65, 0.0, 20.74), sides=8)
    # Motvikt: stålkropp, accentkinder, bakre accentplåt med varningsränder.
    b.box(steel, (2.6, 2.35, 2.5), (-7.35, 0.0, 17.60), bevel=0.08)
    for side in (-1, 1):
        b.box(accent, (2.2, 0.06, 2.0), (-7.35, side * 1.20, 17.60), bevel=0.02)
    b.box(accent, (0.05, 2.05, 2.05), (-8.67, 0.0, 17.60), bevel=0.02)
    for i in range(5):
        b.box(dark, (0.035, 0.17, 1.08), (-8.705, -0.86 + i * 0.43, 17.60), rot=(0.62, 0, 0))
    b.box(rust, (0.04, 1.15, 0.52), (-6.04, -0.32, 16.95), bevel=0.01)
    b.box(rust, (0.04, 0.70, 0.31), (-6.04, 0.55, 18.10), bevel=0.01)
    # Motviktshängare upp till svansen.
    for side in (-1, 1):
        b.beam(steel, (-6.8, side * cj_y, 19.72), (-6.8, side * 0.95, 18.86), 0.17, 0.19)
        b.beam(steel, (-8.3, side * cj_y, 19.72), (-8.3, side * 0.95, 18.86), 0.13, 0.15)
    # Spelhus på svansen + vinschtrumma.
    b.box(steel, (2.2, 1.85, 1.45), (-4.85, 0.0, 21.30), bevel=0.04)
    b.box(accent, (2.46, 2.05, 0.09), (-4.85, 0.0, 22.07), bevel=0.025)
    b.box(dark, (1.28, 0.06, 0.64), (-4.85, -0.945, 21.42), bevel=0.02)
    for i in range(4):
        b.box(steel, (1.12, 0.07, 0.07), (-4.85, -0.98, 21.22 + i * 0.135), rot=(0.5, 0, 0))
    b.box(dark, (0.045, 0.72, 1.02), (-3.73, -0.28, 21.28), bevel=0.02)
    b.box(steel, (0.05, 0.07, 0.20), (-3.76, -0.66, 21.28))
    b.cyl(cable, 0.34, 1.30, (-6.35, 0.0, 20.95), axis='Y', sides=14)
    for side in (-1, 1):
        b.box(steel, (0.30, 0.10, 0.78), (-6.35, side * 0.68, 20.95), bevel=0.02)
    b.box(dark, (0.34, 0.62, 0.30), (-3.72, 0.0, 21.62), bevel=0.03)

    # --- 3.7 Huvudbom: fackverk från tornet till x≈31,5 ---------------------
    n_panels = 15
    corners = [(-1, -1), (-1, 1), (1, 1), (1, -1)]
    for side in (-1, 1):
        for vert in (-1, 1):
            for i in range(n_panels):
                b.beam(steel, boom_point(i / n_panels, vert, side),
                       boom_point((i + 1) / n_panels, vert, side), 0.20, 0.20, up=bup)
    for i in range(n_panels + 1):
        t = i / n_panels
        for side in (-1, 1):
            b.beam(steel, boom_point(t, -1, side), boom_point(t, 1, side), 0.11, 0.13, up=bup)
        b.beam(steel, boom_point(t, 1, -1), boom_point(t, 1, 1), 0.11, 0.12, up=bup)
        b.beam(steel, boom_point(t, -1, -1), boom_point(t, -1, 1), 0.11, 0.12, up=bup)
    for i in range(n_panels):
        t0, t1 = i / n_panels, (i + 1) / n_panels
        for side in (-1, 1):
            b.beam(steel, boom_point(t0, 1, side), boom_point(t1, -1, side), 0.085, 0.095, up=bup)
            b.beam(steel, boom_point(t0, -1, side), boom_point(t1, 1, side), 0.085, 0.095, up=bup)
        if i % 2 == 0:
            b.beam(steel, boom_point(t0, 1, -1), boom_point(t1, 1, 1), 0.075, 0.085, up=bup)
            b.beam(steel, boom_point(t0, -1, 1), boom_point(t1, -1, -1), 0.075, 0.085, up=bup)
        else:
            b.beam(steel, boom_point(t0, 1, 1), boom_point(t1, 1, -1), 0.075, 0.085, up=bup)
            b.beam(steel, boom_point(t0, -1, -1), boom_point(t1, -1, 1), 0.075, 0.085, up=bup)

    # Bommens gångbrygga + räcke (ena sidan) + fyrstång mitt på bommen.
    for t0, t1 in ((0.05, 0.35), (0.35, 0.65), (0.65, 0.94)):
        a = boom_point(t0, 1, 0) + bup * 0.15
        bb = boom_point(t1, 1, 0) + bup * 0.15
        b.beam(steel, a, bb, 0.64, 0.06, up=bup)
    for t in (0.10, 0.22, 0.34, 0.46, 0.58, 0.70, 0.82, 0.92):
        base = boom_point(t, 1, 0) + bup * 0.17
        post_top = base + bup * 0.92 + Vector((0, 0.56, 0))
        b.beam(steel, base + Vector((0, 0.56, 0)), post_top, 0.045, 0.045, up=bup)
    for t0, t1 in ((0.10, 0.34), (0.34, 0.58), (0.58, 0.82), (0.82, 0.92)):
        a = boom_point(t0, 1, 0) + bup * 1.08 + Vector((0, 0.56, 0))
        bb = boom_point(t1, 1, 0) + bup * 1.08 + Vector((0, 0.56, 0))
        b.beam(steel, a, bb, 0.05, 0.05, up=bup)
        a2 = boom_point(t0, 1, 0) + bup * 0.62 + Vector((0, 0.56, 0))
        bb2 = boom_point(t1, 1, 0) + bup * 0.62 + Vector((0, 0.56, 0))
        b.beam(dark, a2, bb2, 0.04, 0.04, up=bup)
    b.cyl(steel, 0.055, 0.84, (16.5, 0.0, 23.02), sides=8)
    # Bommens rot: gångjärnsbock, tapp och accentkinder.
    b.box(dark, (1.7, 1.5, 0.55), (1.10, 0.0, 20.28), bevel=0.04)
    for side in (-1, 1):
        b.box(accent, (1.55, 0.13, 1.00), (1.35, side * 0.86, 20.55), rot=(0, -pitch, 0), bevel=0.035)
        b.box(accent, (1.5, 0.07, 1.10), (2.55, side * 0.86, 20.68), rot=(0, -pitch, 0), bevel=0.025)
    b.cyl(steel, 0.15, 1.96, (1.35, 0.0, 20.55), axis='Y', sides=12)
    for side in (-1, 1):
        b.cyl(accent, 0.19, 0.08, (1.35, side * 1.00, 20.55), axis='Y', sides=12, bevel=0.015)
    # Bommens spetshuvud + skivor + fyrfäste.
    b.box(accent, (0.86, 1.00, 1.05), (31.55, 0.0, 23.82), bevel=0.06)
    for side in (-1, 1):
        b.box(rust, (0.46, 0.035, 0.34), (31.55, side * 0.52, 23.88), rot=(0, -pitch, 0), bevel=0.01)
        b.box(steel, (0.52, 0.07, 0.62), (31.10, side * 0.25, 23.52), bevel=0.02)
    b.cyl(cable, 0.26, 0.40, (31.10, 0.0, 23.52), axis='Y', sides=14)
    b.cyl(dark, 0.10, 0.54, (31.10, 0.0, 23.52), axis='Y', sides=8)

    # --- 3.8 Pendanger, backstag och lyftlinor ------------------------------
    for side in (-1, 1):
        anchor = Vector((0.0, side * 0.30, 27.42))
        for t in (0.40, 0.93):
            b.rod(cable, anchor, boom_point(t, 1, side), 0.068, sides=6)
        b.rod(cable, anchor, Vector((-8.55, side * cj_y, 20.66)), 0.068, sides=6)
        # Lyftlina från spelhuset till vagnen.
        b.rod(cable, Vector((-3.68, side * 0.28, 21.60)), Vector((18.78, side * 0.28, 23.56)), 0.062, sides=6)

    # --- 3.9 Vagn (trolley) + lyftblock + krok ------------------------------
    t_trolley = (CRANE_TROLLEY_X - p0.x) / (p1.x - p0.x)
    tc = boom_point(t_trolley, 0, 0)
    trolley_z = tc.z
    b.box(steel, (1.9, 1.5, 0.38), (CRANE_TROLLEY_X, 0.0, trolley_z - 0.72), bevel=0.04)
    for side in (-1, 1):
        b.box(accent, (1.96, 0.10, 0.46), (CRANE_TROLLEY_X, side * 0.77, trolley_z - 0.70), bevel=0.02)
    for wx in (-0.62, 0.62):
        for side in (-1, 1):
            b.cyl(dark, 0.19, 0.14, (CRANE_TROLLEY_X + wx, side * 0.62, trolley_z - 0.655), axis='Y', sides=12)
    b.box(dark, (1.08, 0.64, 0.46), (CRANE_TROLLEY_X, 0.0, trolley_z - 1.17), bevel=0.03)
    for wx in (-0.32, 0.32):
        b.cyl(cable, 0.29, 0.26, (CRANE_TROLLEY_X + wx, 0.0, trolley_z - 1.20), axis='Y', sides=14)
    for side in (-1, 1):
        b.box(steel, (0.98, 0.055, 0.66), (CRANE_TROLLEY_X, side * 0.36, trolley_z - 1.19), bevel=0.02)

    hx0, hy0, hz0 = CRANE_HOOK
    for dx, sidey in ((-0.32, -0.22), (-0.32, 0.22), (0.32, -0.22), (0.32, 0.22)):
        b.rod(cable, Vector((CRANE_TROLLEY_X + dx, sidey, trolley_z - 1.42)),
              Vector((hx0 + dx, sidey, 8.86)), 0.055, sides=6)
    # Blockets kinder, skivor, toppbygel och svivel.
    for side in (-1, 1):
        b.box(accent, (1.02, 0.085, 0.82), (hx0, side * 0.33, hz0 + 0.03), bevel=0.035)
        b.box(dark, (0.62, 0.03, 0.16), (hx0, side * 0.385, hz0 + 0.06), bevel=0.01)
    b.box(accent, (0.96, 0.74, 0.13), (hx0, 0.0, hz0 + 0.46), bevel=0.03)
    b.box(accent, (0.82, 0.70, 0.13), (hx0, 0.0, hz0 - 0.40), bevel=0.03)
    b.box(dark, (0.36, 0.72, 0.22), (hx0, 0.0, hz0 + 0.57), bevel=0.03)
    for wx in (-0.28, 0.28):
        b.cyl(cable, 0.30, 0.32, (hx0 + wx, 0.0, hz0 + 0.06), axis='Y', sides=14)
    b.cyl(steel, 0.10, 0.22, (hx0, 0.0, hz0 - 0.48), sides=10)
    hook_pts = [
        (hx0, 0.0, 7.87), (hx0, 0.0, 7.60), (hx0 + 0.06, 0.0, 7.37),
        (hx0 + 0.22, 0.0, 7.20), (hx0 + 0.46, 0.0, 7.12), (hx0 + 0.70, 0.0, 7.17),
        (hx0 + 0.87, 0.0, 7.35), (hx0 + 0.92, 0.0, 7.59), (hx0 + 0.88, 0.0, 7.79),
    ]
    b.tube(steel, hook_pts, 0.085, sides=8, caps=True)
    b.sphere(steel, 0.092, (hx0 + 0.88, 0.0, 7.79), seg=8, rings=6)
    b.beam(dark, (hx0 + 0.31, 0.0, 7.54), (hx0 + 0.83, 0.0, 7.63), 0.035, 0.04)

    # --- 3.10 Förarhytt med varma fönster, tak och stöd ---------------------
    b.box(steel, (3.0, 2.9, 2.35), (4.95, 0.0, 18.25), bevel=0.08)
    b.box(accent, (3.38, 3.22, 0.14), (4.95, 0.0, 19.49), bevel=0.035)
    b.box(dark, (3.3, 3.1, 0.10), (4.95, 0.0, 17.02), bevel=0.02)
    # Fönsterramar (mörka) + varma rutor (3 fram, 2+2 på sidorna).
    b.box(dark, (0.07, 2.72, 1.16), (6.475, 0.0, 18.62), bevel=0.02)
    for y in (-0.86, 0.0, 0.86):
        b.box(warm, (0.055, 0.76, 0.90), (6.51, y, 18.62))
    for side in (-1, 1):
        b.box(dark, (2.44, 0.07, 1.16), (4.975, side * 1.475, 18.62), bevel=0.02)
        for x in (4.40, 5.55):
            b.box(warm, (0.95, 0.055, 0.90), (x, side * 1.51, 18.62))
    # Accentlist + rost under fönstren, dörr på sidan.
    b.box(accent, (2.84, 0.035, 0.16), (4.95, -1.47, 17.58))
    b.box(rust, (0.85, 0.03, 0.26), (3.95, -1.47, 17.28), bevel=0.01)
    b.box(rust, (0.36, 0.03, 0.55), (6.20, -1.47, 17.62), bevel=0.01)
    b.box(dark, (0.72, 0.05, 1.72), (4.05, -1.47, 17.86), bevel=0.02)
    b.box(steel, (0.06, 0.05, 0.20), (4.36, -1.51, 17.92), bevel=0.01)
    # Takprylar: AC-enhet, antenn, räcke.
    b.box(dark, (0.84, 0.64, 0.34), (4.20, 0.62, 19.74), bevel=0.04)
    for i in range(3):
        b.box(steel, (0.72, 0.05, 0.045), (4.20, 0.62, 19.66 + i * 0.09), rot=(0.3, 0, 0))
    b.cyl(dark, 0.022, 1.10, (5.70, 0.86, 20.11), sides=6)
    b.cyl(warm, 0.058, 0.08, (5.70, 0.86, 20.70), sides=8)
    for px, py in ((3.35, -1.50), (3.35, 1.50), (6.55, -1.50), (6.55, 1.50), (4.95, -1.50), (4.95, 1.50)):
        b.beam(dark, (px, py, 19.56), (px, py, 20.26), 0.045, 0.045)
    for pya, pyb in ((-1.50, -1.50), (1.50, 1.50)):
        b.beam(dark, (3.35, pya, 20.26), (6.55, pyb, 20.26), 0.048, 0.048)
    b.beam(dark, (3.35, -1.50, 20.26), (3.35, 1.50, 20.26), 0.048, 0.048)
    b.beam(dark, (6.55, -1.50, 20.26), (6.55, 1.50, 20.26), 0.048, 0.048)
    # Hytten hänger i bomroten + stag från tornet.
    for side in (-1, 1):
        b.beam(steel, (4.95, side * 0.85, 19.56), (4.95, side * 0.85, 19.86), 0.16, 0.18)
        b.beam(steel, (2.75, side * 1.45, 15.35), (4.75, side * 1.45, 17.00), 0.17, 0.20)
        b.beam(steel, (2.55, side * 0.95, 15.05), (4.55, side * 0.95, 17.00), 0.14, 0.16)
    b.beam(steel, (4.95, -0.85, 19.86), (4.95, 0.85, 19.86), 0.16, 0.16)

    # --- 3.11 Belysning under bommen + fyrar --------------------------------
    for lx in (10.5, 23.0):
        t = (lx - p0.x) / (p1.x - p0.x)
        c = boom_point(t, 0, 0)
        zc = c.z - 0.86
        b.box(dark, (0.40, 0.54, 0.20), (lx, 0.0, zc - 0.05), bevel=0.03)
        b.box(warm, (0.28, 0.42, 0.05), (lx, 0.0, zc - 0.17))
    for name, center, radius in CRANE_BEACONS:
        b.sphere(beacon, radius, center, seg=12, rings=8)
    # Fyrstänger (apex, bomspets, tornhörn) — mittbommens och svansens finns ovan.
    for sx, sy in ((1, -1), (1, 1)):
        b.cyl(dark, 0.045, 0.26, (sx * 2.15, sy * 2.05, 20.16), sides=8)
    # Apex: kungstolpen slutar i 28.43; fyrcentrum 28.7.
    b.meta['beacons'] = [(name, g3_round(c), r) for name, c, r in CRANE_BEACONS]


# ===========================================================================
# 4. DISTANT SHIP — kustlastfartyg (~58 × 9.5 × 24 m, vattenlinje z = 2.0)
# ===========================================================================
def build_distant_ship(b):
    hull = 'HarborHeroShipHull'
    hull_red = 'HarborHeroShipHullRed'
    deck = 'HarborHeroShipDeck'
    sup = 'HarborHeroShipSuper'
    trim = 'HarborHeroShipTrim'
    dark = 'HarborHeroShipDark'
    accent = 'HarborHeroShipAccent'
    win = 'HarborHeroShipWindow'
    beacon = 'HarborHeroShipBeacon'
    # Återanvänder skrovets röda och accentens ockra för containrar (−2 draw calls: 32 totalt).
    c_mats = (hull_red, 'HarborHeroShipContainerB', accent)

    # Skrovstationer längs X (-29 = akter, +29 = för).
    stations = [
        (-28.6, 2.2, 2.6, 5.2), (-25.5, 4.1, 4.4, 5.3), (-19.0, 4.65, 4.75, 5.4),
        (-8.0, 4.75, 4.75, 5.4), (6.0, 4.75, 4.75, 5.4), (16.5, 4.45, 4.6, 5.5),
        (23.0, 3.05, 3.45, 6.2), (27.2, 1.15, 1.85, 6.9), (29.0, 0.16, 0.42, 7.3),
    ]

    def hull_ring(x, w_bot, w_top, z_lo, z_hi, z_flare=0.0):
        wb = w_bot
        wt = w_top
        return [
            (x, -wb, z_lo), (x, wb, z_lo),
            (x, wt, z_hi), (x, wt * 0.94, z_hi + z_flare),
            (x, -wt * 0.94, z_hi + z_flare), (x, -wt, z_hi),
        ]

    # Rött undervattensskrov (z 0.0 -> 2.15) och mörkgrått fribord (2.15 -> top).
    lower_rings = [hull_ring(x, wb * 0.72, wb, 0.0, 2.15) for x, wb, _, _ in stations]
    b.loft(hull_red, lower_rings, smooth=True, cap=True)
    upper_rings = [hull_ring(x, wb, wt, 2.15, zt, 0.35) for x, wb, wt, zt in stations]
    b.loft(hull, upper_rings, smooth=True, cap=True)

    # Däcksplåt och relingskant.
    b.box(deck, (47.0, 8.6, 0.25), (-1.5, 0.0, 5.55), bevel=0.05)
    b.box(hull, (11.0, 6.2, 1.1), (22.0, 0.0, 6.45), bevel=0.08)
    b.box(deck, (9.6, 5.6, 0.18), (21.6, 0.0, 7.02), bevel=0.03)
    for side in (-1, 1):
        b.box(trim, (42.0, 0.16, 0.75), (-2.0, side * 4.55, 6.02))
        b.box(accent, (48.0, 0.08, 0.22), (-1.0, side * 4.72, 4.95))

    # Lastluckor och staplade containrar i tre färger.
    for cx in (-4.5, 4.8, 13.6):
        b.box(dark, (7.6, 7.6, 0.9), (cx, 0.0, 6.05), bevel=0.04)
    for row_i, cx in enumerate((-4.5, 4.8, 13.6)):
        for lane, cy in enumerate((-2.35, 0.0, 2.35)):
            tiers = 2 if (row_i != 2 or lane == 1) else 1
            for tier in range(tiers):
                cm = c_mats[(row_i + lane + tier) % 3]
                b.box(cm, (6.2, 2.2, 2.35), (cx, cy, 7.68 + tier * 2.40), bevel=0.04)

    # Akterbyggnad / brygga (superstructure).
    b.box(sup, (11.4, 8.2, 5.2), (-19.8, 0.0, 8.25), bevel=0.08)
    b.box(sup, (9.2, 7.4, 3.2), (-20.0, 0.0, 12.45), bevel=0.07)
    b.box(sup, (6.4, 8.9, 2.4), (-19.4, 0.0, 15.25), bevel=0.07)
    b.box(trim, (6.8, 9.3, 0.22), (-19.4, 0.0, 16.56), bevel=0.03)
    b.box(accent, (11.6, 8.4, 0.28), (-19.8, 0.0, 10.95), bevel=0.03)

    # Varma brygg- och hyttfönster.
    for wy in (-2.9, -1.45, 0.0, 1.45, 2.9):
        b.box(win, (0.08, 0.95, 0.72), (-16.17, wy, 15.35))
    for side in (-1, 1):
        for wx in (-22.6, -19.8, -17.0):
            b.box(win, (0.95, 0.08, 0.66), (wx, side * 4.12, 9.65))
        for wx in (-22.0, -19.0):
            b.box(win, (0.95, 0.08, 0.66), (wx, side * 3.72, 12.65))
        b.box(dark, (5.2, 0.08, 0.92), (-19.4, side * 4.46, 15.35))

    # Skorsten, radar-/ljusmast och röd lanterna.
    b.box(accent, (3.2, 2.4, 4.4), (-23.4, 0.0, 15.8), bevel=0.14)
    b.box(dark, (3.3, 2.5, 0.85), (-23.4, 0.0, 18.2), bevel=0.08)
    b.cyl(dark, 0.42, 0.75, (-23.4, 0.0, 18.85), sides=10)
    b.cyl(trim, 0.16, 7.2, (-19.2, 0.0, 20.1), sides=10)
    b.box(trim, (0.14, 3.2, 0.14), (-19.2, 0.0, 21.8))
    b.box(sup, (0.35, 1.6, 0.24), (-18.7, 0.0, 22.8))
    b.sphere(beacon, 0.34, (-19.2, 0.0, 23.75), seg=10, rings=6)
    # Förmast vid backen.
    b.cyl(trim, 0.14, 7.6, (23.8, 0.0, 10.8), sides=10)
    b.box(trim, (0.12, 2.4, 0.12), (23.8, 0.0, 12.8))
    b.sphere(beacon, 0.28, (23.8, 0.0, 14.75), seg=10, rings=6)


# ===========================================================================
# 5. BOLLARD ROPE — gjutjärnspollare med rostband & tross (~1.25×1.25×1.08 m)
# ===========================================================================
def build_bollard_rope(b):
    iron = 'HarborHeroBollardIron'
    rust = 'HarborHeroBollardRust'
    rope = 'HarborHeroBollardRope'

    # Basplatta och 8 ankarbultar.
    b.box(iron, (1.06, 1.06, 0.11), (0.0, 0.0, 0.055), bevel=0.025)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for ox, oy in ((0.40, 0.24), (0.24, 0.40)):
                b.cyl(rust, 0.042, 0.075, (sx * ox, sy * oy, 0.135), sides=6)

    # Svarvad gjutjärnsstolpe med bred svampkrona.
    profile = [
        (0.39, 0.10), (0.37, 0.18), (0.26, 0.26), (0.23, 0.68),
        (0.29, 0.78), (0.36, 0.88), (0.34, 0.99), (0.22, 1.06), (0.0, 1.08),
    ]
    b.lathe(iron, profile, sides=20, loc=(0.0, 0.0, 0.0), smooth=True)
    # Tvärpinne (horn) och rostband runt halsen.
    b.cyl(iron, 0.095, 0.82, (0.0, 0.0, 0.70), axis='X', sides=12, bevel=0.015)
    b.torus(rust, 0.275, 0.028, (0.0, 0.0, 0.27), major=18, minor=6)
    b.torus(rust, 0.242, 0.022, (0.0, 0.0, 0.74), major=18, minor=6)

    # Lindat tågvirke runt pollaren + lös ända prydligt ovanpå basplattan.
    wraps = []
    for i in range(44):
        t = i / 43.0
        ang = t * TAU * 3.1
        r = 0.285 + 0.015 * math.sin(t * math.pi)
        z = 0.31 + t * 0.29
        wraps.append((math.cos(ang) * r, math.sin(ang) * r, z))
    b.tube(rope, wraps, 0.048, sides=8, rope=True, twist=12.0, strands=3, relief=0.12)
    tail = [
        (0.28, -0.05, 0.32), (0.38, -0.14, 0.23), (0.42, -0.22, 0.16),
        (0.30, -0.34, 0.156), (0.05, -0.40, 0.156), (-0.22, -0.36, 0.156),
    ]
    b.tube(rope, tail, 0.044, sides=8, rope=True, twist=12.0, strands=3, relief=0.12)


# ===========================================================================
# 6. WORN PALLET — sliten träpall (1.20 × 1.00 × 0.16 m)
# ===========================================================================
def build_worn_pallet(b):
    wood = 'HarborHeroPalletWood'
    dark = 'HarborHeroPalletWoodDark'
    metal = 'HarborHeroPalletMetal'

    # 3 bottenmedar (along X).
    for sy in (-0.43, 0.0, 0.43):
        b.box(dark, (1.20, 0.14, 0.026), (0.0, sy, 0.013), bevel=0.004)
    # 9 klossar.
    for sx in (-0.52, 0.0, 0.52):
        for sy in (-0.43, 0.0, 0.43):
            b.box(dark, (0.14, 0.14, 0.082), (sx, sy, 0.067), bevel=0.006)
    # 3 tvärgående stringers (along Y).
    for sx in (-0.52, 0.0, 0.52):
        b.box(wood, (0.14, 1.00, 0.026), (sx, 0.0, 0.121), bevel=0.004)
    # 7 övre däckbrädor med lätt variation.
    ys = [-0.435, -0.29, -0.145, 0.0, 0.145, 0.29, 0.435]
    for i, py in enumerate(ys):
        yaw = ((i % 3) - 1) * 0.006
        mat = wood if i not in (2, 5) else dark
        w = 0.122 if i in (0, 6) else 0.105
        b.box(mat, (1.20, w, 0.026), (0.0, py, 0.147), rot=(0.0, 0.0, yaw), bevel=0.004)
    # Metallbeslag och spikskallar.
    for sx in (-0.52, 0.0, 0.52):
        for sy in (-0.435, 0.0, 0.435):
            b.box(metal, (0.04, 0.04, 0.006), (sx, sy, 0.161))


# ===========================================================================
# 7. ELECTRICAL CABINET — elskåp (0.90 × 0.42 × 1.72 m, front -Y / glTF +Z)
# ===========================================================================
def build_electrical_cabinet(b):
    steel = 'HarborHeroCabinetSteel'
    dark = 'HarborHeroCabinetDark'
    door = 'HarborHeroCabinetDoor'
    hazard = 'HarborHeroCabinetHazard'
    lamp = 'HarborHeroCabinetLamp'

    # Sockel och gummifötter.
    b.box(dark, (0.86, 0.39, 0.14), (0.0, 0.0, 0.07), bevel=0.015)
    # Huvudkropp + regnhuv.
    b.box(steel, (0.88, 0.38, 1.50), (0.0, 0.015, 0.89), bevel=0.022)
    b.box(dark, (0.92, 0.44, 0.075), (0.0, -0.005, 1.675), bevel=0.015)
    # Dörrblad på framsidan (-Y), gångjärn och handtag.
    b.box(door, (0.80, 0.04, 1.38), (0.0, -0.185, 0.90), bevel=0.014)
    b.box(dark, (0.03, 0.03, 1.34), (0.0, -0.205, 0.90))
    for side in (-1, 1):
        for hz in (0.42, 0.90, 1.38):
            b.box(dark, (0.045, 0.04, 0.095), (side * 0.405, -0.195, hz), bevel=0.006)
        b.box(dark, (0.045, 0.05, 0.18), (side * 0.085, -0.215, 0.92), bevel=0.008)
    # Ventilationsgaller.
    for row in range(4):
        b.box(dark, (0.28, 0.025, 0.028), (-0.20, -0.208, 0.38 + row * 0.055), rot=(0.45, 0.0, 0.0))
        b.box(dark, (0.28, 0.025, 0.028), (0.20, -0.208, 0.38 + row * 0.055), rot=(0.45, 0.0, 0.0))
    # Varningspanel och gul driftlampa.
    b.box(hazard, (0.24, 0.02, 0.24), (0.20, -0.208, 1.24), rot=(0.0, math.pi / 4, 0.0), bevel=0.004)
    b.box(hazard, (0.76, 0.018, 0.07), (0.0, -0.208, 0.26))
    b.cyl(dark, 0.048, 0.035, (-0.24, -0.21, 1.44), axis='Y', sides=10)
    b.sphere(lamp, 0.032, (-0.24, -0.23, 1.44), seg=8, rings=6)


# ===========================================================================
# 8. CONDUIT RUN — 4 m konduktörssträcka längs X (vägg bakom y=0, front -Y)
# ===========================================================================
def build_conduit_run(b):
    steel = 'HarborHeroConduitSteel'
    copper = 'HarborHeroConduitCopper'
    dark = 'HarborHeroConduitDark'
    box = 'HarborHeroConduitBox'

    rows = [(-0.24, 0.042, steel), (0.0, 0.036, steel), (0.24, 0.034, copper)]
    for rz, rad, mat in rows:
        b.cyl(mat, rad, 4.0, (0.0, -0.095, rz), axis='X', sides=12)
        for jx in (-1.35, 1.35):
            b.cyl(dark, rad * 1.32, 0.09, (jx, -0.095, rz), axis='X', sides=12)
    # Väggkonsoler och klämmor längs sträckan.
    for kx in (-1.85, -0.62, 0.62, 1.85):
        b.box(dark, (0.065, 0.04, 0.72), (kx, -0.02, 0.0), bevel=0.006)
        for rz, rad, _ in rows:
            b.box(dark, (0.055, 0.14, rad * 2.55), (kx, -0.08, rz), bevel=0.006)
    # Kopplingsdosa och nedstigningsrör vid vänstra delen.
    b.box(box, (0.28, 0.17, 0.32), (0.0, -0.085, 0.0), bevel=0.015)
    b.cyl(steel, 0.038, 0.36, (0.0, -0.095, -0.32), axis='Z', sides=10)
    b.cyl(dark, 0.052, 0.055, (0.0, -0.095, -0.17), axis='Z', sides=10)
    b.box(box, (0.20, 0.13, 0.16), (-1.10, -0.065, 0.42), bevel=0.012)
    b.cyl(copper, 0.026, 0.18, (-1.10, -0.095, 0.30), axis='Z', sides=10)


# ===========================================================================
# 9. Export, GLB-verifiering och CLI
# ===========================================================================
ASSETS = [
    ('gantry-crane', 'gantry-crane.glb', build_gantry_crane),
    ('distant-ship', 'distant-ship.glb', build_distant_ship),
    ('bollard-rope', 'bollard-rope.glb', build_bollard_rope),
    ('worn-pallet', 'worn-pallet.glb', build_worn_pallet),
    ('electrical-cabinet', 'electrical-cabinet.glb', build_electrical_cabinet),
    ('conduit-run', 'conduit-run.glb', build_conduit_run),
]


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def verify_glb(path):
    data = open(path, 'rb').read()
    magic, version, total = struct.unpack_from('<4sII', data, 0)
    if magic != b'glTF' or version != 2 or total != len(data):
        raise RuntimeError(f'Ogiltig GLB-header i {path}')
    json_len, json_type = struct.unpack_from('<I4s', data, 12)
    if json_type != b'JSON':
        raise RuntimeError(f'Saknar JSON-chunk i {path}')
    gltf = json.loads(data[20:20 + json_len].decode('utf-8'))
    accessors = gltf.get('accessors', [])
    meshes = gltf.get('meshes', [])
    nodes = gltf.get('nodes', [])
    mats = [m.get('name', '') for m in gltf.get('materials', [])]
    tris = 0
    verts = 0
    mn = [1e9, 1e9, 1e9]
    mx = [-1e9, -1e9, -1e9]
    for mesh in meshes:
        for prim in mesh.get('primitives', []):
            pos = accessors[prim['attributes']['POSITION']]
            verts += pos['count']
            idx = accessors[prim['indices']] if 'indices' in prim else None
            tris += (idx['count'] if idx else pos['count']) // 3
            if 'min' in pos and 'max' in pos:
                for i in range(3):
                    mn[i] = min(mn[i], pos['min'][i])
                    mx[i] = max(mx[i], pos['max'][i])
    return {
        'file': os.path.basename(path),
        'bytes': len(data),
        'sha256': hashlib.sha256(data).hexdigest()[:16],
        'nodes': len(nodes),
        'meshes': len(meshes),
        'primitives': sum(len(m.get('primitives', [])) for m in meshes),
        'materials': mats,
        'triangles': tris,
        'vertices': verts,
        'images': len(gltf.get('images', [])),
        'textures': len(gltf.get('textures', [])),
        'animations': len(gltf.get('animations', [])),
        'min': [round(v, 3) for v in mn],
        'max': [round(v, 3) for v in mx],
        'size': [round(mx[i] - mn[i], 3) for i in range(3)],
    }


def export_hero_asset(name, filename, builder_fn):
    clear_scene()
    materials = {k: make_hero_material(k, v) for k, v in MATERIAL_SPECS.items()}
    builder = HeroBuilder(materials)
    builder_fn(builder)
    ob, _ = builder.to_object(name)
    os.makedirs(OUT_DIR, exist_ok=True)
    out_path = os.path.join(OUT_DIR, filename)
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(
        filepath=out_path,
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
    info = verify_glb(out_path)
    print('HARBOR_HERO_STATS ' + json.dumps(info, ensure_ascii=False), flush=True)
    return info


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    only = None
    for arg in argv:
        if arg.startswith('--only='):
            only = {s.strip() for s in arg.split('=', 1)[1].split(',') if s.strip()}
    selected = [a for a in ASSETS if only is None or a[0] in only]
    if not selected:
        raise RuntimeError(f'Inga matchande tillgångar för --only={only}')
    results = [export_hero_asset(name, filename, fn) for name, filename, fn in selected]
    if only is None:
        os.makedirs(os.path.dirname(QA_PATH), exist_ok=True)
        with open(QA_PATH, 'w', encoding='utf-8') as f:
            json.dump({'generator': 'tools/generate_harbor_v2.py', 'assets': results}, f, indent=2)
        print(f'Wrote {QA_PATH}', flush=True)


if __name__ == '__main__':
    main()
