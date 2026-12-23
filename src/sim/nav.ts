/**
 * Liten, deklarativ navigationsgraf för botarnas markrörelse. Kartdata anger
 * noder och länkar; här finns bara uppslag, närmaste nod och BFS-väg.
 */
export interface NavPoint {
  readonly id: string;
  readonly position: readonly [x: number, y: number, z: number];
  readonly links: readonly string[];
}

export interface NavGraph {
  readonly points: readonly NavPoint[];
  readonly adjacency: readonly (readonly number[])[];
  /** Index för närmaste nod (horisontellt avstånd). */
  nearest(x: number, z: number): number;
  /** Nodindex för ett id, eller -1. */
  indexOf(id: string): number;
  /** Kortaste vägen som nodindex inkl. start och mål, eller null. */
  path(from: number, to: number): number[] | null;
}

export function buildNavGraph(points: readonly NavPoint[]): NavGraph {
  const index = new Map<string, number>();
  points.forEach((p, i) => index.set(p.id, i));
  const adjacency: number[][] = points.map(() => []);
  for (let i = 0; i < points.length; i++) {
    for (const link of points[i]!.links) {
      const j = index.get(link);
      if (j === undefined || j === i) continue;
      if (!adjacency[i]!.includes(j)) adjacency[i]!.push(j);
      if (!adjacency[j]!.includes(i)) adjacency[j]!.push(i);
    }
  }
  const nearest = (x: number, z: number): number => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < points.length; i++) {
      const p = points[i]!.position;
      const d = (p[0] - x) ** 2 + (p[2] - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };
  const path = (from: number, to: number): number[] | null => {
    if (from < 0 || to < 0 || from >= points.length || to >= points.length) return null;
    if (from === to) return [from];
    const parent = new Int32Array(points.length).fill(-1);
    const seen = new Uint8Array(points.length);
    const queue: number[] = [from];
    seen[from] = 1;
    for (let head = 0; head < queue.length; head++) {
      const node = queue[head]!;
      if (node === to) break;
      for (const next of adjacency[node]!) {
        if (seen[next]) continue;
        seen[next] = 1;
        parent[next] = node;
        queue.push(next);
      }
    }
    if (!seen[to]) return null;
    const out: number[] = [];
    for (let at = to; at !== -1; at = parent[at]!) {
      out.push(at);
      if (at === from) break;
    }
    if (out[out.length - 1] !== from) return null;
    return out.reverse();
  };
  return {
    points,
    adjacency,
    nearest,
    path,
    indexOf: (id: string): number => index.get(id) ?? -1,
  };
}
