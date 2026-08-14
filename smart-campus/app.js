/* ==========================================================================
   app.js — Smart Campus Evacuation Simulator controller
   Wires together: campusGraph data, the four algorithms, the SVG map,
   the hidden graph overlay, fire/smoke spread, and the animated evacuee.
   ========================================================================== */

(function () {
  const G = window.CAMPUS_GRAPH;
  const adj = G.buildAdjacency(G.edges);
  const targets = G.assemblyPoints.map(a => a.node);
  const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  // ---------------- state ----------------
  const state = {
    algo: "dijkstra",
    startBuilding: G.buildings[0].id,
    graphVisible: false,
    soundOn: false,
    onFireBuildings: new Set(),
    blockedNodes: new Set(),
    blockedEdges: new Set(),
    fireTimer: null,
    animId: null,
  };

  // ---------------- DOM refs ----------------
  const $ = (sel) => document.querySelector(sel);
  const mapBase = $("#map-base");
  const graphOverlay = $("#graph-overlay");
  const fxOverlay = $("#fx-overlay");
  const hitboxOverlay = $("#hitbox-overlay");
  const tooltip = $("#hover-tooltip");
  const startSelect = $("#start-select");
  const statusPill = $("#status-pill");
  const algoBadge = $("#algo-badge");
  const eventLog = $("#event-log");

  const statDistance = $("#stat-distance");
  const statExplored = $("#stat-explored");
  const statTarget = $("#stat-target");
  const statBlocked = $("#stat-blocked");

  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs = {}) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };

  // ---------------- log helper ----------------
  function log(msg, warn = false) {
    const line = document.createElement("div");
    line.className = "log-line" + (warn ? " warn" : "");
    const time = new Date().toLocaleTimeString([], { hour12: false });
    line.innerHTML = `<span class="t">${time}</span><span>${msg}</span>`;
    eventLog.prepend(line);
    while (eventLog.children.length > 40) eventLog.removeChild(eventLog.lastChild);
  }

  // ---------------- load base artwork ----------------
  async function loadMap() {
    const res = await fetch("assets/campus-map.svg");
    const svgText = await res.text();
    mapBase.innerHTML = svgText;
    const svg = mapBase.querySelector("svg");
    svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    svg.style.width = "100%";
    svg.style.height = "100%";
  }

  // ---------------- populate start dropdown ----------------
  function populateSelect() {
    startSelect.innerHTML = "";
    for (const b of G.buildings) {
      const opt = document.createElement("option");
      opt.value = b.id;
      opt.textContent = b.label;
      startSelect.appendChild(opt);
    }
    startSelect.value = state.startBuilding;
  }

  // ---------------- building hitboxes + labels ----------------
  function renderHitboxes() {
    hitboxOverlay.innerHTML = "";
    for (const b of G.buildings) {
      const rect = el("rect", {
        x: b.x, y: b.y, width: b.w, height: b.h, rx: 8,
        class: "building-hitbox", "data-id": b.id,
      });
      rect.addEventListener("click", () => selectBuilding(b.id));
      rect.addEventListener("mousemove", (ev) => showTooltip(ev, b.label));
      rect.addEventListener("mouseleave", hideTooltip);
      hitboxOverlay.appendChild(rect);

      const label = el("text", {
        x: b.x + b.w / 2, y: b.y - 6, class: "building-label",
      });
      label.textContent = b.label;
      hitboxOverlay.appendChild(label);
    }
    for (const ap of G.assemblyPoints) {
      const circle = el("circle", {
        cx: ap.x, cy: ap.y - 20, r: 26, class: "building-hitbox", "data-id": ap.id,
      });
      circle.addEventListener("mousemove", (ev) => showTooltip(ev, ap.label));
      circle.addEventListener("mouseleave", hideTooltip);
      hitboxOverlay.appendChild(circle);
    }
  }

  function showTooltip(ev, text) {
    const rect = $("#map-container").getBoundingClientRect();
    tooltip.textContent = text;
    tooltip.style.left = (ev.clientX - rect.left) + "px";
    tooltip.style.top = (ev.clientY - rect.top) + "px";
    tooltip.classList.add("visible");
  }
  function hideTooltip() { tooltip.classList.remove("visible"); }

  function selectBuilding(id) {
    if (state.onFireBuildings.has(id)) { log(`⚠️ ${labelOf(id)} is on fire — pick another start point.`, true); return; }
    state.startBuilding = id;
    startSelect.value = id;
    document.querySelectorAll(".building-hitbox").forEach(h => h.classList.remove("selected"));
    const h = hitboxOverlay.querySelector(`[data-id="${id}"]`);
    if (h) h.classList.add("selected");
    runSimulation();
  }

  function labelOf(id) {
    const b = G.buildings.find(x => x.id === id);
    return b ? b.label : id;
  }

  // ---------------- graph overlay (hidden network) ----------------
  function renderGraphOverlay() {
    graphOverlay.innerHTML = "";
    for (const e of G.edges) {
      const a = G.nodeMap[e.from], b = G.nodeMap[e.to];
      const line = el("line", {
        x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: "edge",
        "data-key": edgeKey(e.from, e.to),
      });
      graphOverlay.appendChild(line);
    }
    for (const n of G.nodes) {
      const dot = el("circle", { cx: n.x, cy: n.y, r: n.kind === "junction" ? 3.5 : 5, class: "node-dot " + n.kind });
      graphOverlay.appendChild(dot);
    }
  }

  function refreshBlockedVisuals() {
    graphOverlay.querySelectorAll(".edge").forEach(line => {
      const key = line.getAttribute("data-key");
      line.classList.toggle("blocked", state.blockedEdges.has(key));
    });
  }

  // ---------------- fire / smoke ----------------
  function startFireDrill() {
    resetFx();
    state.blockedNodes.clear();
    state.blockedEdges.clear();
    state.onFireBuildings.clear();

    // pick a random building that isn't the current start point
    const candidates = G.buildings.filter(b => b.id !== state.startBuilding);
    const origin = candidates[Math.floor(Math.random() * candidates.length)];
    state.onFireBuildings.add(origin.id);
    state.blockedNodes.add(origin.door);

    statusPill.classList.add("danger");
    statusPill.innerHTML = `<span class="dot"></span> Fire drill: ${origin.label}`;
    log(`🔥 Fire reported at <strong>${origin.label}</strong>. Corridors nearby are becoming unsafe.`, true);
    if (state.soundOn) playAlarm();

    const originHitbox = hitboxOverlay.querySelector(`[data-id="${origin.id}"]`);
    if (originHitbox) originHitbox.classList.add("on-fire");
    spawnSmoke(G.nodeMap[origin.door]);

    let ring = 0;
    const maxRings = 3;
    state.fireTimer = setInterval(() => {
      ring++;
      spreadFire(origin.door, ring);
      refreshBlockedVisuals();
      statBlocked.textContent = state.blockedEdges.size;
      runSimulation(true);
      if (ring >= maxRings) {
        clearInterval(state.fireTimer);
        log("Fire has stabilized at maximum spread for this drill.");
      }
    }, 1600);

    runSimulation(true);
  }

  // Breadth-expand from the fire origin, blocking nodes/edges 'ring' hops away
  function spreadFire(originNode, ring) {
    const seen = new Set([originNode]);
    let frontier = [originNode];
    for (let step = 0; step < ring; step++) {
      const next = [];
      for (const u of frontier) {
        for (const { to: v } of (adj[u] || [])) {
          if (seen.has(v)) continue;
          seen.add(v);
          next.push(v);
        }
      }
      frontier = next;
    }
    // block the frontier nodes + edges leading to them
    for (const u of frontier) {
      if (u.startsWith("n_ap")) continue; // never block assembly points themselves
      state.blockedNodes.add(u);
      spawnSmoke(G.nodeMap[u], 0.5);
      for (const { to: v } of (adj[u] || [])) {
        state.blockedEdges.add(edgeKey(u, v));
      }
    }
    log(`Smoke reaches ${frontier.length} more junction${frontier.length === 1 ? "" : "s"}. Rerouting…`, true);
  }

  function spawnSmoke(node, scale = 1) {
    const group = el("g", { transform: `translate(${node.x},${node.y})` });
    for (let i = 0; i < 5; i++) {
      const c = el("circle", {
        class: "smoke-particle", r: (6 + Math.random() * 6) * scale,
        cx: (Math.random() - 0.5) * 20, cy: (Math.random() - 0.5) * 20,
        fill: "#8a8478",
      });
      group.appendChild(c);
      const anim = c.animate(
        [
          { opacity: 0, transform: "translateY(0px) scale(0.6)" },
          { opacity: 0.55, transform: "translateY(-14px) scale(1)", offset: 0.3 },
          { opacity: 0, transform: "translateY(-46px) scale(1.6)" },
        ],
        { duration: 2600 + Math.random() * 900, delay: i * 220, iterations: Infinity }
      );
    }
    const flame = el("circle", { r: 5 * scale, fill: "#d9622c", opacity: 0.85 });
    flame.animate(
      [{ r: 4 * scale }, { r: 7 * scale }, { r: 4 * scale }],
      { duration: 700, iterations: Infinity }
    );
    group.appendChild(flame);
    fxOverlay.appendChild(group);
  }

  function resetFx() {
    fxOverlay.innerHTML = "";
    document.querySelectorAll(".building-hitbox.on-fire").forEach(h => h.classList.remove("on-fire"));
  }

  function playAlarm() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "square";
      o.frequency.setValueAtTime(880, ctx.currentTime);
      o.frequency.linearRampToValueAtTime(660, ctx.currentTime + 0.25);
      g.gain.setValueAtTime(0.06, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.5);
    } catch (e) { /* audio not available */ }
  }

  // ---------------- algorithms dispatch ----------------
  function runAlgo(name, start) {
    switch (name) {
      case "dijkstra": return dijkstra(adj, start, targets, state.blockedNodes, state.blockedEdges);
      case "bfs": return bfs(adj, start, targets, state.blockedNodes, state.blockedEdges);
      case "dfs": return dfs(adj, start, targets, state.blockedNodes, state.blockedEdges);
      case "backtracking": return backtrackingSearch(adj, start, targets, state.blockedNodes, state.blockedEdges);
    }
  }

  // ---------------- simulation ----------------
  function runSimulation(silent = false) {
    const building = G.buildings.find(b => b.id === state.startBuilding);
    if (!building) return;
    const startNode = building.door;

    const result = runAlgo(state.algo, startNode);
    updateStats(result);
    drawPathAndVisited(result, startNode);

    if (!silent) log(`Ran <strong>${algoLabel(state.algo)}</strong> from ${building.label}.`);
    if (!result.path.length) {
      log(`No safe path found from ${building.label} — all routes blocked!`, true);
    }
  }

  function algoLabel(a) {
    return { dijkstra: "Dijkstra", bfs: "BFS", dfs: "DFS", backtracking: "Backtracking" }[a] || a;
  }

  function updateStats(result) {
    statDistance.textContent = isFinite(result.distance) ? `${result.distance} m` : "—";
    statExplored.textContent = (result.visitedOrder || []).length;
    const ap = G.assemblyPoints.find(a => a.node === result.target);
    statTarget.textContent = ap ? ap.label : "Unreachable";
  }

  function pathToPoints(path) {
    return path.map(id => G.nodeMap[id]);
  }

  function drawPathAndVisited(result, startNode) {
    fxOverlay.querySelectorAll(".path-line, .visited-dot, .person").forEach(n => n.remove());

    // visited exploration dots (skip start)
    (result.visitedOrder || []).forEach((id, i) => {
      if (id === startNode) return;
      const n = G.nodeMap[id];
      if (!n) return;
      const dot = el("circle", { cx: n.x, cy: n.y, r: 4.5, class: "visited-dot" });
      dot.style.animationDelay = `${Math.min(i * 18, 900)}ms`;
      fxOverlay.appendChild(dot);
    });

    if (!result.path || result.path.length < 2) return;

    const pts = pathToPoints(result.path);
    const d = "M " + pts.map(p => `${p.x},${p.y}`).join(" L ");
    const path = el("path", { d, class: "path-line drawing" });
    fxOverlay.appendChild(path);
    requestAnimationFrame(() => {
      const len = path.getTotalLength();
      path.style.setProperty("--path-len", len);
    });

    animatePerson(pts);
  }

  function animatePerson(points) {
    if (state.animId) cancelAnimationFrame(state.animId);
    const person = el("g", { class: "person evacuee" });
    person.innerHTML = `
      <circle class="body" r="7" cy="3"></circle>
      <circle class="head" r="4.2" cy="-6"></circle>
    `;
    fxOverlay.appendChild(person);

    // build cumulative distances for constant-speed travel
    const segLens = [];
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const l = Math.hypot(points[i+1].x - points[i].x, points[i+1].y - points[i].y);
      segLens.push(l); total += l;
    }
    const speed = 220; // px per second
    const duration = Math.max(600, (total / speed) * 1000);
    const startTime = performance.now();

    function frame(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const targetDist = t * total;
      let acc = 0, seg = 0;
      for (; seg < segLens.length; seg++) {
        if (acc + segLens[seg] >= targetDist) break;
        acc += segLens[seg];
      }
      seg = Math.min(seg, segLens.length - 1);
      const segT = segLens[seg] > 0 ? (targetDist - acc) / segLens[seg] : 0;
      const p0 = points[seg], p1 = points[seg + 1] || p0;
      const x = p0.x + (p1.x - p0.x) * segT;
      const y = p0.y + (p1.y - p0.y) * segT;
      person.setAttribute("transform", `translate(${x},${y})`);
      if (t < 1) {
        state.animId = requestAnimationFrame(frame);
      } else {
        person.animate([{ transform: "scale(1)" }, { transform: "scale(1.4)" }, { transform: "scale(0)" }], { duration: 420 })
          .onfinish = () => person.remove();
      }
    }
    state.animId = requestAnimationFrame(frame);
  }

  // ---------------- compare algorithms ----------------
  function compareAlgorithms() {
    const building = G.buildings.find(b => b.id === state.startBuilding);
    const startNode = building.door;
    const names = ["dijkstra", "bfs", "dfs", "backtracking"];
    const rows = names.map(n => {
      const t0 = performance.now();
      const r = runAlgo(n, startNode);
      const t1 = performance.now();
      return { name: n, distance: r.distance, explored: (r.visitedOrder || []).length, time: (t1 - t0).toFixed(2) };
    });
    const best = Math.min(...rows.filter(r => isFinite(r.distance)).map(r => r.distance));

    const tbody = document.querySelector("#compare-table tbody");
    tbody.innerHTML = "";
    rows.forEach(r => {
      const tr = document.createElement("tr");
      const isBest = r.distance === best;
      tr.innerHTML = `
        <td class="algo-name">${algoLabel(r.name)}</td>
        <td class="${isBest ? "best" : ""}">${isFinite(r.distance) ? r.distance + " m" : "—"}</td>
        <td>${r.explored}</td>
      `;
      tbody.appendChild(tr);
    });
    $("#compare-wrap").style.display = "block";
    log("Compared all four algorithms from the same starting point.");
  }

  // ---------------- reset ----------------
  function resetAll() {
    if (state.fireTimer) clearInterval(state.fireTimer);
    state.blockedNodes.clear();
    state.blockedEdges.clear();
    state.onFireBuildings.clear();
    resetFx();
    refreshBlockedVisuals();
    statusPill.classList.remove("danger");
    statusPill.innerHTML = `<span class="dot"></span> Campus clear`;
    statBlocked.textContent = "0";
    log("Simulation reset. Campus is clear.");
    runSimulation(true);
  }

  // ---------------- event bindings ----------------
  function bindEvents() {
    startSelect.addEventListener("change", () => selectBuilding(startSelect.value));

    document.querySelectorAll(".algo-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        document.querySelectorAll(".algo-chip").forEach(c => c.classList.remove("active"));
        chip.classList.add("active");
        state.algo = chip.dataset.algo;
        algoBadge.innerHTML = `<div class="row"><strong style="color:var(--ink)">Active:</strong>&nbsp;${algoLabel(state.algo)}</div>`;
        runSimulation();
      });
    });

    $("#toggle-graph").addEventListener("change", (e) => {
      state.graphVisible = e.target.checked;
      graphOverlay.classList.toggle("visible", state.graphVisible);
      log(state.graphVisible ? "Graph overlay revealed — that's the network under the map." : "Graph overlay hidden.");
    });

    $("#toggle-sound").addEventListener("change", (e) => { state.soundOn = e.target.checked; });

    $("#btn-find-path").addEventListener("click", () => runSimulation());
    $("#btn-fire").addEventListener("click", startFireDrill);
    $("#btn-compare").addEventListener("click", compareAlgorithms);
    $("#btn-reset").addEventListener("click", resetAll);
  }

  // ---------------- init ----------------
  async function init() {
    await loadMap();
    populateSelect();
    renderHitboxes();
    renderGraphOverlay();
    bindEvents();
    selectBuilding(state.startBuilding);
    log("Simulator ready. Click a building or start a fire drill.");
  }

  init();
})();
