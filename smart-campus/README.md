# Smart Campus — Evacuation Route Simulator

An interactive 2D campus map that finds the safest evacuation route in
real time. Click a building, start a fire drill, and watch the route
reroute itself live as corridors become unsafe — powered by a hidden
weighted graph and four classic algorithms (Dijkstra, BFS, DFS,
Backtracking) implemented from scratch in vanilla JavaScript.

No frameworks, no build step, no server required — just static
HTML/CSS/JS, so anyone who opens the link can run it instantly.

## Folder structure

```
smart-campus/
├── index.html              # page shell + dashboard layout
├── style.css                # parchment / sand-green theme
├── app.js                   # map rendering, fire spread, animation, wiring
├── assets/
│   └── campus-map.svg       # static top-down campus artwork (no baked-in labels)
├── algorithms/
│   ├── dijkstra.js          # shortest-distance routing (uses heap.js)
│   ├── bfs.js                # fewest-hops routing
│   ├── dfs.js                 # naive depth-first exploration
│   ├── heap.js                # binary min-heap priority queue
│   └── backtracking.js       # trial-and-retreat constrained search
└── data/
    └── campusGraph.js       # node/edge graph + building/garden layout data
```

## Run it locally

You only need a static file server (opening `index.html` directly via
`file://` will fail because the browser blocks `fetch()` of the SVG
under that protocol).

**Option A — Python (already on most machines)**
```bash
cd smart-campus
python3 -m http.server 8080
```
Then open **http://localhost:8080**

**Option B — Node**
```bash
cd smart-campus
npx serve .
```

**Option C — VS Code**
Install the "Live Server" extension, right-click `index.html` →
"Open with Live Server".

## How to use it

1. **Pick a building** — either from the "Evacuate from" dropdown or by
   clicking directly on a building in the map.
2. **Choose a routing algorithm** — Dijkstra (shortest real-world
   distance), BFS (fewest junctions crossed), DFS (naive dive-in, shown
   for contrast), or Backtracking (tries a route, retreats on dead ends).
3. **Start fire drill** — a random building catches fire and smoke
   spreads outward through the graph in timed rings, blocking nodes and
   corridors. The safest route recomputes automatically after every
   ring, and the little evacuee figure redraws its path live.
4. **Show graph** — flips on the dashed node/edge network that's
   normally hidden beneath the illustrated map, so you can see exactly
   what the algorithms are reasoning over.
5. **Compare algorithms** — runs all four algorithms from the same
   start point under the same conditions and prints distance / nodes
   explored side by side.
6. **Reset** — clears the fire, unblocks all corridors, returns to a
   clear campus.

## Deploy to Vercel

No build step is needed since this is a static site.

```bash
npm install -g vercel   # one-time
cd smart-campus
vercel
```
Accept the defaults (framework: "Other", no build command, output
directory: `.`). Vercel will give you a live URL you can drop straight
into a LinkedIn post or resume.

Alternatively, drag-and-drop the `smart-campus` folder onto
[vercel.com/new](https://vercel.com/new), or connect a GitHub repo
containing this folder for automatic deploys on every push.

## Extending the graph

All map geometry, buildings, roads and the graph itself live in
`data/campusGraph.js`. To add a new building:

1. Add an entry to `BUILDINGS` with its `x, y, w, h` and a `door` node id.
2. Add that door node to `NODES` with the same coordinates.
3. Connect it to the nearest road junction in `EDGE_PAIRS` — the edge
   weight (walking distance) is computed automatically from coordinates.
4. Optionally draw the matching building shape in
   `assets/campus-map.svg` at the same coordinates so the artwork and
   the graph line up.

## Tech notes

- **Dijkstra** uses a binary min-heap (`heap.js`) for O((V+E) log V)
  performance and is the algorithm actually used to pick the *safest*
  (shortest-distance) route by default.
- **BFS/DFS** are included as an educational contrast — BFS finds the
  fewest-hops path (not necessarily shortest distance), DFS often finds
  a much longer path because it commits to the first corridor it sees.
- **Backtracking** explores nearest-neighbour-first and explicitly
  backs out of dead ends, which matters once fire has blocked off
  sections of the graph.
- Fire spread is a **ring-based BFS** from the origin building's door
  node, blocking nodes/edges a fixed number of hops away every 1.6s.
- All animation (path drawing, walking evacuee, smoke) is done with
  native SVG + the Web Animations API — no animation library.
