/* ==========================================================================
   dfs.js — Depth-First Search
   Dives down one corridor as far as it can before backing out. Rarely gives
   the shortest route, but it's included so the dashboard can visibly show
   *why* naive exploration is worse than Dijkstra during an evacuation.
   ========================================================================== */

function dfs(adj, start, targets, blockedNodes = new Set(), blockedEdges = new Set()) {
  const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const targetSet = new Set(targets);
  const visited = new Set();
  const visitedOrder = [];
  const prev = {};
  let found = null;

  function walk(u) {
    visited.add(u);
    visitedOrder.push(u);
    if (targetSet.has(u)) { found = u; return true; }
    for (const { to: v } of (adj[u] || [])) {
      if (visited.has(v) || blockedNodes.has(v)) continue;
      if (blockedEdges.has(edgeKey(u, v))) continue;
      prev[v] = u;
      if (walk(v)) return true;
    }
    return false;
  }

  walk(start);

  const path = [];
  if (found) {
    let cur = found;
    while (cur !== undefined) {
      path.unshift(cur);
      if (cur === start) break;
      cur = prev[cur];
    }
  }

  let distance = 0;
  if (path.length > 1) {
    for (let i = 0; i < path.length - 1; i++) {
      const edge = (adj[path[i]] || []).find(e => e.to === path[i + 1]);
      distance += edge ? edge.weight : 0;
    }
  } else {
    distance = Infinity;
  }

  return { path, distance, target: found, visitedOrder };
}

window.dfs = dfs;
