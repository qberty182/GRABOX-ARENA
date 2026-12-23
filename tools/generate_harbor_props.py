"""GRÅBOX — genererar fyra originella, prestandasnåla hamnprops i Blender (CC0).

Körning (headless):
    "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background \
        --python tools/generate_harbor_props.py

Skriptet bygger all geometri procedurellt med bmesh (inga externa modeller eller
texturer), bevelar kanter, namnger materialen och exporterar:
    public/models/props/harbor/corrugated-barrier.glb   (korrugerad barriär)
    public/models/props/harbor/supply-crate.glb         (detaljerad trälåda)
    public/models/props/harbor/cable-drum.glb           (kabeltrumma)
    public/models/props/harbor/scrap-pile.glb           (skrot-/bråtehög)

Alla mått är i meter. Ursprung: foten på y=0 (Blender z=0), centrerad i x/z.
Triangelantal, mått, materialnamn och filstorlek skrivs som JSON-rader
("HARBOR_PROP_STATS ...") och som en sammanfattande tabell i loggen.
Originalverk för GRÅBOX — CC0 1.0 (se public/CREDITS.md).
"""
import json
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_harbor_common import (  # noqa: E402
    Builder, export_prop, make_material,
)

OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'models', 'props', 'harbor')

# --- Materialpalett: matchar den varma, slitna hamnstilen i GRÅBOX ----------
MATERIALS = {
    # Korrugerad barriär
    'HarborBarrierSteel': ('#5d7477', 0.38, 0.56),
    'HarborBarrierRust': ('#8c4b2c', 0.14, 0.86),
    'HarborBarrierFrame': ('#2f3436', 0.64, 0.46),
    'HarborBarrierHazard': ('#d9a441', 0.16, 0.60),
    # Trälåda
    'HarborCrateWood': ('#9a7449', 0.00, 0.84),
    'HarborCrateWoodDark': ('#5f462c', 0.00, 0.88),
    'HarborCrateMetal': ('#596165', 0.68, 0.46),
    'HarborCrateMark': ('#e7ddc4', 0.00, 0.80),
    # Kabeltrumma
    'HarborDrumWood': ('#a17b4e', 0.00, 0.86),
    'HarborDrumWoodDark': ('#64492d', 0.00, 0.90),
    'HarborDrumSteel': ('#4b5255', 0.70, 0.44),
    'HarborDrumCable': ('#232526', 0.05, 0.60),
    # Skrot-/bråtehög
    'HarborScrapRust': ('#7f472a', 0.20, 0.88),
    'HarborScrapSheet': ('#647b78', 0.36, 0.64),
    'HarborScrapIron': ('#3c4245', 0.66, 0.50),
    'HarborScrapWood': ('#7f5f3a', 0.00, 0.88),
}


def lcg(seed):
    state = {'s': seed & 0xFFFFFFFF}

    def rnd():
        state['s'] = (state['s'] * 1664525 + 1013904223) & 0xFFFFFFFF
        return state['s'] / 4294967296.0
    return rnd


def corrugation(width, periods, amp):
    """Trapetskorrugering längs X med toppar mot -Y (framsidan)."""
    prof = []
    p = width / periods
    for i in range(periods):
        base = -width / 2.0 + i * p
        for frac, lift in ((0.0, 0.0), (0.20, 0.0), (0.34, 1.0), (0.66, 1.0), (0.80, 0.0)):
            prof.append((base + frac * p, -lift * amp))
    prof.append((width / 2.0, 0.0))
    return prof


# ---------------------------------------------------------------------------
# 1. Korrugerad barriär — byggplatsräcke med vågig plåt, fötter, varningstejp.
# ---------------------------------------------------------------------------
def build_corrugated_barrier(b):
    W, H, amp = 2.56, 0.94, 0.036
    # Korrugerad plåt som lutar lätt bakåt (toppen mot +Y).
    b.sheet('HarborBarrierSteel', corrugation(W, 11, amp), 0.30, H, 0.028, rows=2, lean=0.035)

    # Ram: stolpar, över- och underbalk.
    for sx in (-1, 1):
        b.box('HarborBarrierFrame', (0.078, 0.12, 1.34), (sx * 1.255, 0.02, 0.67), bevel=0.018)
    b.box('HarborBarrierFrame', (2.74, 0.11, 0.085), (0, 0.02, 1.255), bevel=0.016)
    b.box('HarborBarrierFrame', (2.72, 0.09, 0.07), (0, 0.02, 0.30), bevel=0.012)

    # Viktade skidfötter med gummiklossar + A-formade stag fram och bak.
    for sx in (-0.98, 0.98):
        b.box('HarborBarrierFrame', (0.24, 0.94, 0.075), (sx, 0.02, 0.038), bevel=0.02)
        for sy in (-0.38, 0.43):
            b.box('HarborBarrierFrame', (0.28, 0.13, 0.10), (sx, sy, 0.085), bevel=0.018)
        b.box('HarborBarrierFrame', (0.06, 0.06, 0.65), (sx, -0.12, 0.38), rot=(-0.51, 0, 0))
        b.box('HarborBarrierFrame', (0.06, 0.06, 0.65), (sx, 0.20, 0.38), rot=(0.52, 0, 0))

    # Varningsrand: snedställda ockragula reflexbitar på överbalken.
    for i in range(8):
        b.box('HarborBarrierHazard', (0.185, 0.012, 0.058), (-1.05 + i * 0.30, -0.041, 1.256), rot=(0, 0.58, 0))

    # Rostiga reparationsplåtar + bultad förstärkningslist.
    b.box('HarborBarrierRust', (0.66, 0.022, 0.30), (0.62, -0.058, 0.80), rot=(0, -0.04, 0), bevel=0.012)
    b.box('HarborBarrierRust', (1.26, 0.020, 0.13), (-0.60, -0.054, 0.42), rot=(0, 0.02, 0), bevel=0.008)
    b.box('HarborBarrierRust', (0.46, 0.020, 0.10), (-0.78, -0.056, 1.07), rot=(0, -0.10, 0), bevel=0.008)

    # Varningsdiamant med utropstecken.
    b.box('HarborBarrierHazard', (0.24, 0.014, 0.24), (-0.62, -0.062, 0.83), rot=(0, math.pi / 4, 0), bevel=0.012)
    b.box('HarborBarrierFrame', (0.048, 0.012, 0.12), (-0.62, -0.074, 0.853))
    b.box('HarborBarrierFrame', (0.048, 0.012, 0.045), (-0.62, -0.074, 0.752))

    # Sexkantiga bultar på plåtarna.
    for bx, bz in ((0.37, 0.70), (0.87, 0.70), (0.37, 0.90), (0.87, 0.90), (-1.08, 0.42), (-0.12, 0.42)):
        b.cyl('HarborBarrierFrame', 0.027, 0.022, (bx, -0.07, bz), axis='Y', sides=6)


# ---------------------------------------------------------------------------
# 2. Detaljerad trälåda — ramverksbattener, slanor, lock, hörnbeslag, stencil.
# ---------------------------------------------------------------------------
def build_supply_crate(b):
    # Mörk kärna så att springorna mellan slanorna läses som skugga.
    b.box('HarborCrateWoodDark', (0.90, 0.78, 0.80), (0, 0, 0.45), bevel=0.018)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box('HarborCrateWoodDark', (0.085, 0.085, 0.90), (sx * 0.47, sy * 0.40, 0.45), bevel=0.012)

    # Front och bak: tre fasade slanor per sida.
    for sy in (-1, 1):
        for z in (0.17, 0.45, 0.73):
            b.box('HarborCrateWood', (0.86, 0.04, 0.225), (0, sy * 0.428, z), bevel=0.01)
    # Gavel: två bredare slanor per sida.
    for sx in (-1, 1):
        for z in (0.28, 0.64):
            b.box('HarborCrateWood', (0.036, 0.70, 0.30), (sx * 0.472, 0, z))

    # Övre och undre tvärbalkar (ram).
    for sy in (-1, 1):
        b.box('HarborCrateWoodDark', (0.95, 0.07, 0.076), (0, sy * 0.41, 0.835), bevel=0.012)
        b.box('HarborCrateWoodDark', (0.95, 0.07, 0.076), (0, sy * 0.41, 0.068), bevel=0.012)

    # Lock: tre plankor med lätt förskjutning + metallbeslag i hörnen.
    for i, (y, rz) in enumerate(((-0.285, 0.018), (0.0, -0.014), (0.285, 0.02))):
        b.box('HarborCrateWood', (0.93, 0.265, 0.045), (0.006 * (i - 1), y, 0.8775), rot=(0, 0, rz), bevel=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            b.box('HarborCrateMetal', (0.14, 0.14, 0.032), (sx * 0.45, sy * 0.35, 0.914))
            b.box('HarborCrateMetal', (0.148, 0.148, 0.05), (sx * 0.45, sy * 0.35, 0.03))

    # Metallband över fronten med spänne.
    b.box('HarborCrateMetal', (0.06, 0.014, 0.82), (-0.24, -0.457, 0.47))
    b.box('HarborCrateMetal', (0.088, 0.026, 0.11), (-0.24, -0.466, 0.67))

    # Målad stencil: "denna sida upp"-pil på ljus plåt + gulvitt fält ovanför.
    b.box('HarborCrateMark', (0.36, 0.008, 0.19), (0.10, -0.452, 0.45))
    b.box('HarborCrateMark', (0.36, 0.008, 0.028), (0.10, -0.452, 0.725))
    b.box('HarborCrateWoodDark', (0.046, 0.012, 0.11), (0.10, -0.457, 0.438))
    b.box('HarborCrateWoodDark', (0.046, 0.012, 0.105), (0.072, -0.457, 0.49), rot=(0, 0.58, 0))
    b.box('HarborCrateWoodDark', (0.046, 0.012, 0.105), (0.128, -0.457, 0.49), rot=(0, -0.58, 0))
    b.box('HarborCrateWoodDark', (0.17, 0.012, 0.03), (0.10, -0.457, 0.377))

    # Små träpluggar på gavlarna.
    for sx in (-1, 1):
        b.cyl('HarborCrateWoodDark', 0.022, 0.16, (sx * 0.505, 0, 0.66), axis='Y', sides=8)


# ---------------------------------------------------------------------------
# 3. Kabeltrumma — träflänsar, lindad kabel, stålhjul, bultar och lös kabelände.
# ---------------------------------------------------------------------------
def build_cable_drum(b):
    # Två flänsar (20-sidiga, fasade) och en mörk trumkärna.
    for z in (0.055, 0.865):
        b.cyl('HarborDrumWood', 0.63, 0.085, (0, 0, z), sides=20, bevel=0.018)
    b.cyl('HarborDrumWoodDark', 0.41, 0.74, (0, 0, 0.46), sides=16)

    # Lindad kabel: tjock svart mantel med sex ringar.
    b.cyl('HarborDrumCable', 0.48, 0.56, (0, 0, 0.46), sides=20)
    for z in (0.20, 0.30, 0.40, 0.50, 0.60, 0.70):
        b.cyl('HarborDrumCable', 0.502, 0.032, (0, 0, z), sides=20, cap=False)

    # Tre radiella träribbor på övre flänsen.
    for a in (0.0, math.pi / 3.0, 2.0 * math.pi / 3.0):
        b.box('HarborDrumWoodDark', (1.14, 0.07, 0.03), (0, 0, 0.923), rot=(0, 0, a), bevel=0.008)

    # Stålhjul, axelöppning och sexkantig centrumbult.
    b.cyl('HarborDrumSteel', 0.17, 0.038, (0, 0, 0.926), sides=14, bevel=0.008)
    b.cyl('HarborDrumCable', 0.075, 0.022, (0, 0, 0.948), sides=12)
    b.cyl('HarborDrumSteel', 0.046, 0.028, (0, 0, 0.962), sides=6)

    # Bultar runt flänsranden.
    for i in range(6):
        a = i * math.pi / 3.0 + 0.35
        b.cyl('HarborDrumSteel', 0.03, 0.022, (math.cos(a) * 0.56, math.sin(a) * 0.56, 0.913), sides=6)

    # Kabelände som ringlar sig ner och ut på marken (stannar inom r < 0.72).
    cable = [(0.45, 0.06, 0.26), (0.54, 0.05, 0.13), (0.63, 0.0, 0.036), (0.55, -0.13, 0.036), (0.41, -0.19, 0.036)]
    for i in range(len(cable) - 1):
        b.rod('HarborDrumCable', cable[i], cable[i + 1], 0.036, sides=8)


# ---------------------------------------------------------------------------
# 4. Skrot-/bråtehög — pall, bockad korrugerad plåt, rör, armering, hjulring.
# ---------------------------------------------------------------------------
def build_scrap_pile(b):
    rnd = lcg(4711)
    # Träpall som bas.
    for y in (-0.42, -0.21, 0.0, 0.21, 0.42):
        b.box('HarborScrapWood', (1.2, 0.155, 0.035), ((rnd() - 0.5) * 0.04, y, 0.12),
              rot=(0, 0, (rnd() - 0.5) * 0.025), bevel=0.008)
    for x in (-0.48, 0.0, 0.48):
        b.box('HarborScrapWood', (0.11, 0.98, 0.10), (x, 0, 0.05))

    # Bockad korrugerad plåt (teal) som lutar mot högen.
    b.sheet('HarborScrapSheet', corrugation(1.06, 6, 0.03), 0.16, 0.78, 0.018, rows=2,
            xoff=-0.12, ybase=-0.08, lean=-0.16, rot=(-0.52, 0.08, 0.18), pivot=(-0.12, -0.05, 0.16))

    # Krossade plåtar och en vikt plåtbit.
    b.box('HarborScrapRust', (0.78, 0.52, 0.035), (0.22, 0.12, 0.40), rot=(0.22, 0.08, -0.38), bevel=0.012)
    b.box('HarborScrapSheet', (0.52, 0.46, 0.03), (0.36, -0.10, 0.57), rot=(-0.55, 0.25, 0.55), bevel=0.01)
    b.box('HarborScrapRust', (0.36, 0.30, 0.028), (-0.42, 0.10, 0.34), rot=(0.3, -0.25, 0.7), bevel=0.01)

    # Rör och en böjd rörstump som sticker upp.
    b.rod('HarborScrapIron', (-0.92, 0.26, 0.18), (0.62, 0.46, 0.42), 0.075, sides=10)
    b.rod('HarborScrapRust', (-0.72, -0.28, 0.28), (0.58, -0.38, 0.14), 0.065, sides=10)
    b.rod('HarborScrapRust', (-0.18, -0.05, 0.72), (0.16, -0.12, 0.98), 0.038, sides=8)
    b.rod('HarborScrapRust', (0.16, -0.12, 0.98), (0.50, -0.20, 0.86), 0.038, sides=8)
    b.rod('HarborScrapIron', (-0.55, 0.38, 0.24), (0.15, 0.52, 0.18), 0.05, sides=8)

    # Armeringsjärn och krokiga pinnar.
    for pts in (
        [(-0.25, 0.05, 0.52), (-0.62, -0.10, 0.86), (-0.92, -0.22, 0.82)],
        [(0.55, 0.05, 0.50), (0.92, 0.18, 0.72), (1.04, 0.34, 0.68)],
        [(-0.10, -0.30, 0.30), (-0.50, -0.52, 0.50), (-0.74, -0.56, 0.46)],
    ):
        for i in range(len(pts) - 1):
            b.rod('HarborScrapRust', pts[i], pts[i + 1], 0.018, sides=6)

    # Rostig hjulring med nav, lutad mot högen.
    wheel_rot = (1.05, 0.18, -0.25)
    b.ring('HarborScrapRust', 0.32, 0.23, 0.10, (0.34, -0.06, 0.66), rot=wheel_rot, sides=18)
    b.cyl('HarborScrapIron', 0.095, 0.115, (0.34, -0.06, 0.66), rot=wheel_rot, sides=10)

    # Trasig lådbit och en lös planka.
    b.box('HarborScrapWood', (0.42, 0.36, 0.30), (0.48, 0.42, 0.34), rot=(0.12, 0.10, 0.55), bevel=0.012)
    b.box('HarborScrapWood', (0.92, 0.15, 0.035), (-0.48, 0.32, 0.42), rot=(-0.35, 0.1, -0.85), bevel=0.008)


PROPS = [
    ('corrugated-barrier', 'CorrugatedBarrier', 'corrugated-barrier.glb', build_corrugated_barrier),
    ('supply-crate', 'SupplyCrate', 'supply-crate.glb', build_supply_crate),
    ('cable-drum', 'CableDrum', 'cable-drum.glb', build_cable_drum),
    ('scrap-pile', 'ScrapPile', 'scrap-pile.glb', build_scrap_pile),
]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials = {name: make_material(name, *spec) for name, spec in MATERIALS.items()}
    all_stats = []
    for kind, label, glb_name, build in PROPS:
        builder = Builder(materials)
        build(builder)
        stats = export_prop(builder, kind, glb_name, OUT_DIR)
        stats['label'] = label
        all_stats.append(stats)

    total_tris = sum(s['tris'] for s in all_stats)
    total_bytes = sum(s['bytes'] for s in all_stats)
    print('\n=== GRÅBOX harbor props (CC0, original) ===', flush=True)
    print(f"{'fil':26} {'tri':>5} {'delar':>5} {'bredd':>6} {'höjd':>6} {'djup':>6} {'kB':>6}", flush=True)
    for s in all_stats:
        size = s['size']
        print(f"{s['file']:26} {s['tris']:5d} {len(s['parts']):5d} {size['width_x']:6.2f} "
              f"{size['height_z']:6.2f} {size['depth_y']:6.2f} {s['bytes'] / 1024:6.1f}", flush=True)
    print(f"TOTAL: {total_tris} trianglar, {total_bytes / 1024:.1f} kB, {len(all_stats)} GLB", flush=True)
    for s in all_stats:
        print(f"  {s['file']}: {', '.join(s['materials'])}", flush=True)
    print('HARBOR_PROP_SUMMARY ' + json.dumps({
        'totalTris': total_tris, 'totalBytes': total_bytes, 'files': all_stats,
    }, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    main()
