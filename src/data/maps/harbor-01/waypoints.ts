import type { MapWaypoint, Vec3Tuple } from '../../types';

/**
 * Handplacerad marknavigering. Noderna ligger i gator, gränder, torg och
 * byggnaders markplan; inga noder ligger i trappor eller på övervåningen
 * (botarna håller sig på marken). Kantlistan görs symmetrisk automatiskt.
 */
const POSITIONS: Record<string, readonly [number, number]> = {
  // Södra torget och centrala innergården
  's-start': [0, 37],
  's-mid': [0, 30],
  'sp-nw': [-9, 34.5],
  'sp-ne': [9, 34.5],
  'p-sw': [-9, 22],
  'p-se': [9, 22],
  'p-sww': [-10.4, 20.8],
  'p-see': [10.4, 20.8],
  'plaza-s': [0, 18.3],
  'p-west': [-9, 9],
  'p-east': [9, 9],
  'p-west2': [-9.8, 2.2],
  'p-east2': [9.8, 2.2],
  'p-inner-w': [-4.4, -2.6],
  'p-inner-e': [4.4, -2.6],
  'p-mid-w': [-4.4, -8.8],
  'p-mid-e': [4.4, -8.8],
  'p-north': [0, -12],
  'gate': [0, -19],
  'p-spawn-nw': [-10.6, -14.6],
  'p-spawn-ne': [10.6, -14.6],
  'n-west-bypass': [-8, -19.4],
  'east-bypass': [8, -19.4],
  'n-mid': [0, -27],
  'n-outer': [0, -36.2],
  'far-north': [0, -42.8],
  // Hotellets södra entré, östra dörr och lobby
  'h-pier': [-14.5, -27],
  'h-se-corner': [-17.5, -21.8],
  'h-d1-out': [-34.7, -21.6],
  'h-d2-out': [-25.7, -21.6],
  'h-d1-in': [-34.7, -25.6],
  'h-d2-in': [-25.7, -25.0],
  'h-lobby': [-27.4, -24.8],
  'h-north': [-30, -36.2],
  'h-east-in': [-22, -30.6],
  'h-east-out': [-17.6, -30.6],
  // Västgatan
  'w-street1': [-43.8, 13],
  'w-street2': [-43.8, -10],
  'w-sw': [-42.2, -20.4],
  'w-street-s': [-43.8, 31.5],
  'c-sw-out': [-40, 39.2],
  // Paviljongen
  'c-ne-out': [-20.4, 21.4],
  'c-n2-out': [-27.5, 21.3],
  'c-n1-out': [-33.5, 21.3],
  'c-n1-in': [-33.5, 25.0],
  'c-n2-in': [-27.5, 25.0],
  'c-mid': [-29.5, 28.6],
  'c-east-in': [-24.2, 30.6],
  'c-east-out': [-20.4, 30.6],
  'c-se-out': [-20.4, 38.8],
  // Sydgatan
  's-west': [-27, 39.2],
  's-east': [27, 39.8],
  // Verkstaden
  'w-s1-out': [25.5, -20.4],
  'w-s2-out': [34.5, -20.4],
  'w-s1-in': [25.5, -24.2],
  'w-s2-in': [34.5, -24.2],
  'w-w-out': [17.8, -30.4],
  'w-w-in': [22.2, -30.4],
  'w-center': [28.8, -29.2],
  'w-e-in': [38.8, -29.0],
  'w-e-out': [42.8, -29.0],
  'w-se-out': [43.2, -20.2],
  // Lotsutkiken och östsidan
  'east-mid': [17.8, 22.0],
  't-n1-out': [29.1, 22.2],
  't-n2-out': [34.3, 22.2],
  't-n1-in': [29.1, 26.4],
  't-n2-in': [34.3, 26.4],
  't-w-out': [22.2, 30.6],
  't-w-in': [26.4, 30.6],
  't-center': [31.0, 32.0],
  't-sw-out': [22.2, 39.0],
  'e-south': [41.8, 39.2],
  'e2': [44.2, 16.5],
  'e1': [44.4, -10],
};

const EDGES: readonly (readonly [string, string])[] = [
  // Södra torget → innergården
  ['s-start', 's-mid'], ['s-start', 'sp-nw'], ['s-start', 'sp-ne'], ['s-start', 's-west'], ['s-start', 's-east'],
  ['s-mid', 'plaza-s'], ['sp-nw', 'p-sw'], ['sp-ne', 'p-se'],
  ['p-sw', 'p-sww'], ['p-sw', 'plaza-s'], ['p-sw', 'p-west'],
  ['p-se', 'p-see'], ['p-se', 'plaza-s'], ['p-se', 'p-east'], ['p-se', 'east-mid'],
  ['plaza-s', 'p-sww'], ['plaza-s', 'p-see'], ['plaza-s', 'p-west'], ['plaza-s', 'p-east'],
  ['p-sww', 'c-ne-out'], ['p-see', 'east-mid'],
  ['p-west', 'p-west2'], ['p-west2', 'p-inner-w'], ['p-east', 'p-east2'], ['p-east2', 'p-inner-e'],
  ['p-inner-w', 'p-mid-w'], ['p-inner-w', 'p-north'], ['p-mid-w', 'p-north'], ['p-mid-w', 'p-spawn-nw'],
  ['p-inner-e', 'p-mid-e'], ['p-inner-e', 'p-north'], ['p-mid-e', 'p-north'], ['p-mid-e', 'p-spawn-ne'],
  ['p-spawn-nw', 'p-spawn-ne'], ['p-spawn-nw', 'n-west-bypass'], ['p-spawn-ne', 'east-bypass'],
  ['n-west-bypass', 'h-se-corner'], ['east-bypass', 'w-s1-out'],
  ['p-north', 'gate'], ['gate', 'n-mid'], ['n-mid', 'n-outer'], ['n-mid', 'h-pier'], ['n-mid', 'w-w-out'],
  ['n-outer', 'far-north'],
  // Hotell
  ['h-pier', 'h-se-corner'], ['h-pier', 'h-east-out'], ['h-se-corner', 'h-d2-out'],
  ['h-d2-out', 'h-d1-out'], ['h-d2-out', 'n-west-bypass'], ['h-d2-out', 'h-d2-in'],
  ['h-d1-out', 'w-sw'], ['h-d1-out', 'h-d1-in'], ['h-d1-in', 'h-lobby'], ['h-d2-in', 'h-lobby'],
  ['h-lobby', 'h-north'], ['h-lobby', 'h-east-in'], ['h-north', 'h-east-in'],
  ['h-east-in', 'h-east-out'], ['h-east-out', 'h-pier'],
  // Västgatan och sydvästra hörnet
  ['w-street1', 'w-street2'], ['w-street1', 'w-street-s'], ['w-street2', 'w-sw'],
  ['w-street-s', 'c-sw-out'], ['c-sw-out', 's-west'], ['s-west', 'c-se-out'],
  ['c-se-out', 'c-east-out'],
  // Paviljongen
  ['c-ne-out', 'c-n2-out'], ['c-ne-out', 'c-east-out'], ['c-n2-out', 'c-n1-out'], ['c-n2-out', 'c-n2-in'],
  ['c-n1-out', 'c-n1-in'], ['c-n1-in', 'c-mid'], ['c-n2-in', 'c-mid'], ['c-mid', 'c-east-in'],
  ['c-east-in', 'c-east-out'], ['c-east-out', 'p-see'],
  // Verkstaden
  ['w-s1-out', 'w-s2-out'], ['w-s1-out', 'w-s1-in'], ['w-s2-out', 'w-se-out'], ['w-s2-out', 'w-s2-in'],
  ['w-s2-in', 'w-center'], ['w-s1-in', 'w-center'], ['w-w-out', 'w-w-in'], ['w-w-in', 'w-center'],
  ['w-center', 'w-e-in'], ['w-e-in', 'w-e-out'], ['w-e-out', 'w-se-out'], ['w-se-out', 'e1'],
  // Lotsutkiken och östgatan
  ['east-mid', 't-n1-out'], ['east-mid', 't-w-out'], ['t-n1-out', 't-n2-out'], ['t-n1-out', 't-n1-in'],
  ['t-n2-out', 't-n2-in'], ['t-n2-out', 'e2'], ['t-n1-in', 't-center'], ['t-n2-in', 't-center'],
  ['t-w-out', 't-w-in'], ['t-w-out', 't-sw-out'], ['t-w-in', 't-center'], ['t-sw-out', 's-east'],
  ['s-east', 'e-south'], ['e-south', 'e2'], ['e2', 'e1'],
];

const links = new Map<string, Set<string>>();
const addLink = (a: string, b: string): void => {
  if (!links.has(a)) links.set(a, new Set());
  if (!links.has(b)) links.set(b, new Set());
  links.get(a)!.add(b);
  links.get(b)!.add(a);
};
for (const [a, b] of EDGES) {
  if (!POSITIONS[a] || !POSITIONS[b]) {
    throw new Error(`Unknown waypoint in edge: ${a} ↔ ${b}`);
  }
  addLink(a, b);
}

export const waypoints: readonly MapWaypoint[] = Object.entries(POSITIONS).map(([id, [x, z]]) => ({
  id,
  position: [x, 0, z] as Vec3Tuple,
  links: [...(links.get(id) ?? [])].sort(),
}));
