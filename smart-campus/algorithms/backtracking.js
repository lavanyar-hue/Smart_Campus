/* ==========================================================================
   backtracking.js — Constrained path search with backtracking
   Tries a route, and the moment it walks into a dead end or a
   fire-blocked junction, it *backtracks* to the last decision point and
   tries the next option — exactly like a student turning around in a
   smoke-filled corridor and doubling back to try another stairwell.
   ========================================================================== */

function backtrackingSearch(adj, start, targets, blockedNodes = new Set(), blockedEdges = new Set(), maxSteps = 5000) {
  const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const targetSet = new Set(targets);
  const visitedOrder = [];
  const onPath = new Set([start]);
  let steps = 0;
  let solution = null;

  function backtrack(u, path) {
    steps++;
    visitedOrder.push(u);
    if (steps > maxSteps) return false;
    if (targetSet.has(u)) { solution = [...path]; return true; }

    const neighbours = (adj[u] || [])
      .filter(e => !onPath.has(e.to) && !blockedNodes.has(e.to) && !blockedEdges.has(edgeKey(u, e.to)))
      .sort((a, b) => a.weight - b.weight); // greedy heuristic: try nearest first

    for (const { to: v } of neighbours) {
      onPath.add(v);
      path.push(v);
      if (backtrack(v, path)) return true;
      // dead end — backtrack
      path.pop();
      onPath.delete(v);
    }
    return false;
  }

  const path = [start];
  backtrack(start, path);

  let distance = 0;
  if (solution && solution.length > 1) {
    for (let i = 0; i < solution.length - 1; i++) {
      const edge = (adj[solution[i]] || []).find(e => e.to === solution[i + 1]);
      distance += edge ? edge.weight : 0;
    }
  }

  return {
    path: solution || [],
    distance: solution ? distance : Infinity,
    target: solution ? solution[solution.length - 1] : null,
    visitedOrder,
    backtrackSteps: steps,
  };
}

window.backtrackingSearch = backtrackingSearch;
