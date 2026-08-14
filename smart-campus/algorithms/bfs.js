/* ==========================================================================
   bfs.js — Breadth-First Search
   Explores the campus graph level by level. On an unweighted view it finds
   the path with the fewest hops (junctions crossed) rather than the
   shortest physical distance — useful to contrast against Dijkstra.
   ========================================================================== */

function bfs(adj, start, targets, blockedNodes = new Set(), blockedEdges = new Set()) {
  const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const visited = new Set([start]);
  const visitedOrder = [start];
  const prev = {};
  const queue = [start];
  const targetSet = new Set(targets);
  let found = null;

  while (queue.length) {
    const u = queue.shift();
    if (targetSet.has(u)) { found = u; break; }
    for (const { to: v } of (adj[u] || [])) {
      if (visited.has(v) || blockedNodes.has(v)) continue;
      if (blockedEdges.has(edgeKey(u, v))) continue;
      visited.add(v);
      prev[v] = u;
      visitedOrder.push(v);
      queue.push(v);
    }
  }

  const path = [];
  if (found) {
    let cur = found;
    while (cur !== undefined) {
      path.unshift(cur);
      if (cur === start) break;
      cur = prev[cur];
    }
  }

  // compute physical distance of the resulting path for comparison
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

window.bfs = bfs;
