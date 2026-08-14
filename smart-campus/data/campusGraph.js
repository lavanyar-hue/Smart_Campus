/* ==========================================================================
   campusGraph.js
   The "hidden" graph underneath the visual campus map.
   - buildings: visual + metadata for rendering labels/hitboxes
   - nodes: graph vertices (building doors + road junctions + assembly pts)
   - edges: weighted connections (weight = walking distance, in metres-ish)
   ========================================================================== */

const CAMPUS_VIEWBOX = { w: 1000, h: 600 };

const BUILDINGS = [
  { id: "block1",   label: "Academic Block 1", type: "academic", x: 60,  y: 70,  w: 130, h: 190, door: "n_block1" },
  { id: "block2",   label: "Academic Block 2", type: "academic", x: 250, y: 55,  w: 150, h: 100, door: "n_block2" },
  { id: "block3",   label: "Academic Block 3", type: "academic", x: 460, y: 55,  w: 150, h: 100, door: "n_block3" },
  { id: "block4",   label: "Academic Block 4", type: "academic", x: 665, y: 60,  w: 135, h: 95,  door: "n_block4" },
  { id: "rnd",      label: "R&D Block",        type: "academic", x: 840, y: 55,  w: 120, h: 120, door: "n_rnd" },
  { id: "library",  label: "Library",          type: "landmark", x: 385, y: 225, w: 190, h: 130, door: "n_library" },
  { id: "complab",  label: "Computer Lab",     type: "academic", x: 630, y: 210, w: 140, h: 105, door: "n_complab" },
  { id: "auditorium", label: "Auditorium",     type: "landmark", x: 195, y: 250, w: 140, h: 115, door: "n_auditorium" },
  { id: "canteen",  label: "Canteen",          type: "service",  x: 55,  y: 405, w: 130, h: 95,  door: "n_canteen" },
  { id: "hostel",   label: "Hostel Block",     type: "residential", x: 240, y: 400, w: 170, h: 105, door: "n_hostel" },
  { id: "admin",    label: "Administration",   type: "landmark", x: 465, y: 400, w: 155, h: 105, door: "n_admin" },
];

const PARKING = { x: 780, y: 380, w: 190, h: 150 };

const GARDENS = [
  { cx: 210, cy: 165, r: 46 }, { cx: 340, cy: 175, r: 34 },
  { cx: 600, cy: 175, r: 30 }, { cx: 780, cy: 205, r: 40 },
  { cx: 95,  cy: 300, r: 32 }, { cx: 610, cy: 350, r: 34 },
  { cx: 730, cy: 470, r: 30 }, { cx: 340, cy: 335, r: 26 },
  { cx: 40,  cy: 500, r: 34 }, { cx: 900, cy: 480, r: 28 },
];

const ASSEMBLY_POINTS = [
  { id: "ap1", label: "Assembly Point A", x: 55,  y: 555, node: "n_ap1" },
  { id: "ap2", label: "Assembly Point B", x: 500, y: 565, node: "n_ap2" },
  { id: "ap3", label: "Assembly Point C", x: 900, y: 545, node: "n_ap3" },
];

/* Graph nodes: building doors, road junctions, assembly points.
   (x, y) are positions in the same 1000x600 viewBox as the artwork. */
const NODES = [
  // building doors
  { id: "n_block1",   x: 125, y: 265, kind: "door" },
  { id: "n_block2",   x: 325, y: 160, kind: "door" },
  { id: "n_block3",   x: 535, y: 160, kind: "door" },
  { id: "n_block4",   x: 732, y: 160, kind: "door" },
  { id: "n_rnd",      x: 900, y: 180, kind: "door" },
  { id: "n_library",  x: 480, y: 360, kind: "door" },
  { id: "n_complab",  x: 700, y: 320, kind: "door" },
  { id: "n_auditorium", x: 265, y: 370, kind: "door" },
  { id: "n_canteen",  x: 120, y: 405, kind: "door" },
  { id: "n_hostel",   x: 325, y: 400, kind: "door" },
  { id: "n_admin",    x: 542, y: 400, kind: "door" },
  // road junctions (the invisible skeleton)
  { id: "j1", x: 125, y: 330, kind: "junction" },
  { id: "j2", x: 325, y: 330, kind: "junction" },
  { id: "j3", x: 480, y: 330, kind: "junction" },
  { id: "j4", x: 700, y: 330, kind: "junction" },
  { id: "j5", x: 900, y: 330, kind: "junction" },
  { id: "j6", x: 125, y: 470, kind: "junction" },
  { id: "j7", x: 325, y: 470, kind: "junction" },
  { id: "j8", x: 480, y: 470, kind: "junction" },
  { id: "j9", x: 700, y: 470, kind: "junction" },
  { id: "j10", x: 900, y: 470, kind: "junction" },
  { id: "j11", x: 325, y: 250, kind: "junction" },
  { id: "j12", x: 535, y: 250, kind: "junction" },
  { id: "j13", x: 732, y: 250, kind: "junction" },
  { id: "j14", x: 900, y: 250, kind: "junction" },
  // assembly points
  { id: "n_ap1", x: 90,  y: 540, kind: "assembly" },
  { id: "n_ap2", x: 535, y: 545, kind: "assembly" },
  { id: "n_ap3", x: 935, y: 530, kind: "assembly" },
];

function dist(a, b) {
  return Math.round(Math.hypot(a.x - b.x, a.y - b.y));
}
const nodeMap = Object.fromEntries(NODES.map(n => [n.id, n]));
function W(a, b) { return dist(nodeMap[a], nodeMap[b]); }

/* Edges: [from, to] -- weight auto-computed from coordinates */
const EDGE_PAIRS = [
  // doors to nearest junction
  ["n_block1", "j1"], ["n_block2", "j11"], ["n_block3", "j12"], ["n_block4", "j13"],
  ["n_rnd", "j14"], ["n_auditorium", "j2"], ["n_library", "j3"], ["n_complab", "j4"],
  ["n_canteen", "j6"], ["n_hostel", "j7"], ["n_admin", "j8"],
  // main horizontal road (row 1 - upper ring)
  ["j11", "j12"], ["j12", "j13"], ["j13", "j14"],
  // vertical connectors row1 -> row2
  ["j1", "j2"], ["j11", "j2"], ["j3", "j12"], ["j4", "j13"], ["j5", "j14"],
  // main horizontal road (row 2 - mid ring, main street)
  ["j1", "j2"], ["j2", "j3"], ["j3", "j4"], ["j4", "j5"],
  // vertical connectors row2 -> row3 (bottom)
  ["j1", "j6"], ["j2", "j7"], ["j3", "j8"], ["j4", "j9"], ["j5", "j10"],
  // bottom road
  ["j6", "j7"], ["j7", "j8"], ["j8", "j9"], ["j9", "j10"],
  // assembly point spurs
  ["j6", "n_ap1"], ["j7", "n_ap1"], ["j7", "n_ap2"], ["j8", "n_ap2"], ["j9", "n_ap2"], ["j9", "n_ap3"], ["j10", "n_ap3"],
];

const EDGES = EDGE_PAIRS.map(([a, b]) => ({ from: a, to: b, weight: W(a, b) }));

// Build adjacency for quick lookup (bidirectional / undirected graph)
function buildAdjacency(edges) {
  const adj = {};
  for (const n of NODES) adj[n.id] = [];
  for (const e of edges) {
    adj[e.from].push({ to: e.to, weight: e.weight });
    adj[e.to].push({ to: e.from, weight: e.weight });
  }
  return adj;
}

const CAMPUS_GRAPH = {
  viewBox: CAMPUS_VIEWBOX,
  buildings: BUILDINGS,
  parking: PARKING,
  gardens: GARDENS,
  assemblyPoints: ASSEMBLY_POINTS,
  nodes: NODES,
  nodeMap,
  edges: EDGES,
  buildAdjacency,
};

window.CAMPUS_GRAPH = CAMPUS_GRAPH;
