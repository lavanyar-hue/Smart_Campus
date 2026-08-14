/* ==========================================================================
   dijkstra.js — Dijkstra's shortest-path algorithm
   Finds the minimum-weight (shortest walking distance) path from a start
   node to a target, respecting a live set of "blocked" nodes/edges
   (used for fire / smoke that has made a corridor impassable).
   ========================================================================== */

/**
 * @param {object} adj        adjacency list { nodeId: [{to, weight}, ...] }
 * @param {string} start      start node id
 * @param {string[]} targets  candidate destination node ids (e.g. all assembly points)
 * @param {Set<string>} blockedNodes  nodes to treat as impassable
 * @param {Set<string>} blockedEdges  edge keys "a|b" (either order) to treat as impassable
 * @returns {object} { path, distance, target, visitedOrder, dist, prev }
 */
function dijkstra(adj, start, targets, blockedNodes = new Set(), blockedEdges = new Set()) {
  const dist = {};
  const prev = {};
  const visited = new Set();
  const visitedOrder = [];
  const heap = new MinHeap();

  for (const id in adj) dist[id] = Infinity;
  dist[start] = 0;
  heap.push(start, 0);

  const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  while (!heap.isEmpty()) {
    const { id: u, priority: d } = heap.pop();
    if (visited.has(u)) continue;
    if (blockedNodes.has(u) && u !== start) continue;
    visited.add(u);
    visitedOrder.push(u);

    for (const { to: v, weight } of (adj[u] || [])) {
      if (blockedNodes.has(v)) continue;
      if (blockedEdges.has(edgeKey(u, v))) continue;
      const nd = d + weight;
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = u;
        heap.push(v, nd);
      }
    }
  }

  // pick the closest reachable target
  let best = null, bestDist = Infinity;
  for (const t of targets) {
    if (dist[t] < bestDist) { bestDist = dist[t]; best = t; }
  }

  const path = [];
  if (best !== null && dist[best] < Infinity) {
    let cur = best;
    while (cur !== undefined) {
      path.unshift(cur);
      if (cur === start) break;
      cur = prev[cur];
    }
  }

  return { path, distance: bestDist, target: best, visitedOrder, dist, prev };
}

window.dijkstra = dijkstra;
