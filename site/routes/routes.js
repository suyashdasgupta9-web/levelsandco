(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const POS = "#3b93e6", NEG = "#e46f3a", NEUTRAL = "#202327";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function el(tag, a, p) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }

  // Route templates in yards: x positive = toward the middle of the field, y positive = downfield.
  const ROUTES = {
    "GO": { label: "Go", pts: [[0, 0], [0, 25]] },
    "SLANT": { label: "Slant", pts: [[0, 0], [0, 2], [7, 8]] },
    "HITCH/CURL": { label: "Hitch / curl", pts: [[0, 0], [0, 8], [1, 6]] },
    "QUICK OUT": { label: "Quick out", pts: [[0, 0], [0, 4], [-6, 4]] },
    "DEEP OUT": { label: "Deep out", pts: [[0, 0], [0, 12], [-7, 12]] },
    "IN/DIG": { label: "In / dig", pts: [[0, 0], [0, 12], [11, 12]] },
    "POST": { label: "Post", pts: [[0, 0], [0, 12], [8, 24]] },
    "CORNER": { label: "Corner", pts: [[0, 0], [0, 12], [-8, 22]] },
    "SHALLOW CROSS/DRAG": { label: "Shallow cross / drag", pts: [[0, 0], [2, 2], [18, 4]] },
    "SCREEN": { label: "Screen", pts: [[0, 0], [2, -2]] },
    "SWING": { label: "Swing", pts: [[0, 0], [-4, -2], [-9, 1]] },
    "WHEEL": { label: "Wheel", pts: [[0, 0], [-5, 1], [-8, 5], [-8, 20]] },
    "TEXAS/ANGLE": { label: "Texas / angle", pts: [[0, 0], [-3, 2], [4, 7]] },
  };
  const ORDER = ["GO", "POST", "CORNER", "IN/DIG", "DEEP OUT", "SLANT", "HITCH/CURL", "QUICK OUT", "SHALLOW CROSS/DRAG", "TEXAS/ANGLE", "WHEEL", "SWING", "SCREEN"];

  // ---------- Field ----------
  const Y0 = -6, Y1 = 30, WID = 53.3;
  let F = null; // { svg, s (px per yard), W, H, userLayer, ghost }
  function buildField() {
    const box = $("#field");
    const W = Math.max(300, Math.min(620, box.clientWidth || 560));
    const s = W / WID, H = (Y1 - Y0) * s;
    box.innerHTML = "";
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "fsvg" }, box);
    const yp = (y) => H - (y - Y0) * s;
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "#1a1d20" }, svg);
    for (let y = -5; y <= Y1; y += 5) {
      el("line", { x1: 0, x2: W, y1: yp(y), y2: yp(y), stroke: y === 0 ? "#3b93e6" : "#2d3137", "stroke-width": y === 0 ? 2 : 1 }, svg);
      if (y > 0) { const t = el("text", { x: 8, y: yp(y) - 4, class: "yd" }, svg); t.textContent = y; const t2 = el("text", { x: W - 8, y: yp(y) - 4, class: "yd", "text-anchor": "end" }, svg); t2.textContent = y; }
    }
    for (let y = Y0; y <= Y1; y++) {
      [WID / 2 - 3.1, WID / 2 + 3.1].forEach((hx) => el("line", { x1: hx * s - 3, x2: hx * s + 3, y1: yp(y), y2: yp(y), stroke: "#2d3137" }, svg));
      [0.6, WID - 0.6].forEach((hx) => el("line", { x1: hx * s - 3, x2: hx * s + 3, y1: yp(y), y2: yp(y), stroke: "#262a2f" }, svg));
    }
    const lt = el("text", { x: W / 2, y: yp(0) + 16, class: "yd los", "text-anchor": "middle" }, svg); lt.textContent = "Line of scrimmage";
    const ghost = el("g", {}, svg); const user = el("g", {}, svg);
    const hint = el("text", { x: W / 2, y: yp(14), class: "hint-t", "text-anchor": "middle" }, svg); hint.textContent = "Press near the blue line and draw";
    F = { svg, s, W, H, yp, user, ghost, hint };
    attachDraw();
  }
  const toYd = (px, py) => [px / F.s, Y0 + (F.H - py) / F.s];
  const toPx = (x, y) => [x * F.s, F.yp(y)];

  // ---------- Drawing ----------
  let drawing = false, path = [], live = null;
  function attachDraw() {
    const svg = F.svg;
    const pt = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * (F.W / r.width), (e.clientY - r.top) * (F.H / r.height)]; };
    svg.addEventListener("pointerdown", (e) => {
      e.preventDefault(); svg.setPointerCapture(e.pointerId); drawing = true; path = [pt(e)];
      F.user.innerHTML = ""; F.ghost.innerHTML = ""; F.hint.style.display = "none";
      live = el("path", { d: "", class: "upath" }, F.user);
      el("circle", { cx: path[0][0], cy: path[0][1], r: 6, class: "wr" }, F.user);
    });
    svg.addEventListener("pointermove", (e) => {
      if (!drawing) return; const p = pt(e); const l = path[path.length - 1];
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 2) return;
      path.push(p); live.setAttribute("d", "M" + path.map((q) => q.join(",")).join("L"));
    });
    const end = () => {
      if (!drawing) return; drawing = false;
      if (path.length < 4) { F.user.innerHTML = ""; return; }
      const yd = path.map((p) => toYd(p[0], p[1]));
      const res = classify(yd);
      if (!res) { $("#match-note").textContent = "Too short to read. Try a longer route."; return; }
      // arrowhead
      const a = path[path.length - 1], b = path[Math.max(0, path.length - 4)];
      const ang = Math.atan2(a[1] - b[1], a[0] - b[0]);
      el("path", { d: `M${a[0]},${a[1]} L${a[0] - 11 * Math.cos(ang - 0.45)},${a[1] - 11 * Math.sin(ang - 0.45)} M${a[0]},${a[1]} L${a[0] - 11 * Math.cos(ang + 0.45)},${a[1] - 11 * Math.sin(ang + 0.45)}`, class: "upath" }, F.user);
      showGhost(res.route, yd[0], res.inside);
      $("#match-note").textContent = res.close ? `Closest match. It also looked a bit like ${ROUTES[res.close].label.toLowerCase()}.` : "Your route matched";
      select(res.route, false);
    };
    svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
  }
  function showGhost(route, start, inside) {
    F.ghost.innerHTML = "";
    const [sx, sy] = start; const dir = inside;
    const d = ROUTES[route].pts.map(([x, y], i) => { const p = toPx(sx + dir * x, sy + y); return (i ? "L" : "M") + p.join(","); }).join("");
    el("path", { d, class: "gpath" }, F.ghost);
  }

  // ---------- Classifier ----------
  function resample(p, n) {
    const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const tot = L[L.length - 1]; if (tot < 1e-6) return null; const out = []; let j = 0;
    for (let k = 0; k < n; k++) { const t = (tot * k) / (n - 1); while (j < L.length - 2 && L[j + 1] < t) j++; const f = (t - L[j]) / (L[j + 1] - L[j] || 1); out.push([p[j][0] + f * (p[j + 1][0] - p[j][0]), p[j][1] + f * (p[j + 1][1] - p[j][1])]); }
    return { pts: out, len: tot };
  }
  function heading(p) { const n = p.length, a = p[Math.floor(n * 0.7)], b = p[n - 1]; return Math.atan2(b[0] - a[0], b[1] - a[1]); }
  function angDiff(a, b) { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; }
  function shapeDist(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]); return s / a.length; }
  function classify(raw) {
    const r = resample(raw, 40); if (!r || r.len < 2.5) return null;
    const start = r.pts[0];
    // inside is toward the middle of the field
    const inside = start[0] < WID / 2 ? 1 : -1;
    const P = r.pts.map(([x, y]) => [(x - start[0]) * inside, y - start[1]]);
    const scores = [];
    for (const k of ORDER) {
      const t = resample(ROUTES[k].pts, 40).pts;
      // compare in real yards, and again after scaling the template to the drawn length so depth and shape both count
      const tl = resample(ROUTES[k].pts, 40).len; const sc = r.len / tl;
      const ts = t.map(([x, y]) => [x * sc, y * sc]);
      const d = 0.55 * shapeDist(P, t) + 0.45 * shapeDist(P, ts) * 1.4 + 2.2 * angDiff(heading(P), heading(t));
      scores.push([d, k]);
    }
    scores.sort((a, b) => a[0] - b[0]);
    const close = scores[1][0] - scores[0][0] < 0.6 ? scores[1][1] : null;
    return { route: scores[0][1], inside, close };
  }

  // ---------- Table ----------
  let DATA = null, route = "SLANT", season = "2023-2025", pos = "WR", minT = null, sortKey = "epa", sortDir = -1;
  const COLS = [
    { k: "tgt", l: "Targets", f: (v) => v },
    { k: "catch", l: "Catch %", f: (v) => Math.round(v * 100) + "%", heat: true },
    { k: "croe", l: "CROE", f: (v) => sg(v * 100, 1) + "%", heat: true, tip: "Catch rate over expected" },
    { k: "adot", l: "Air yds / tgt", f: (v) => v.toFixed(1) },
    { k: "yacoe", l: "YAC over exp", f: (v) => (v == null ? "\u2013" : sg(v, 1)), heat: true },
    { k: "ypt", l: "Yds / tgt", f: (v) => v.toFixed(1), heat: true },
    { k: "fd", l: "1st down %", f: (v) => Math.round(v * 100) + "%", heat: true },
    { k: "td", l: "TD", f: (v) => v },
    { k: "epa", l: "EPA / tgt", f: (v) => sg(v, 2), heat: true, main: true },
  ];
  function sg(v, d) { return (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(d); }
  function mix(a, b, t) { const A = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)], B = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)]; return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * t)).join(",")})`; }

  function buildControls() {
    const seasons = [["2023-2025", "2023 to 2025"], ["2025", "2025"], ["2024", "2024"], ["2023", "2023"]];
    $("#season").innerHTML = seasons.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === season}">${l}</button>`).join("");
    $("#pos").innerHTML = [["WR", "WR"], ["TE", "TE"], ["RB", "RB"], ["ALL", "All"]].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === pos}">${l}</button>`).join("");
    $("#season").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; season = b.dataset.v; minT = null; press("#season", b); renderTable(); });
    $("#pos").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; pos = b.dataset.v; minT = null; press("#pos", b); renderTable(); });
    $("#mint").addEventListener("change", (e) => { minT = +e.target.value; renderTable(); });
    $("#chips").innerHTML = ORDER.map((k) => `<button type="button" data-r="${k}">${ROUTES[k].label}</button>`).join("");
    $("#chips").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      F.user.innerHTML = ""; F.hint.style.display = "none";
      showGhost(b.dataset.r, [WID * 0.2, 0], 1);
      el("circle", { cx: WID * 0.2 * F.s, cy: F.yp(0), r: 6, class: "wr" }, F.user);
      $("#match-note").textContent = "Picked from the list";
      select(b.dataset.r, true);
    });
  }
  function press(sel, b) { document.querySelectorAll(sel + " button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }

  function select(r) {
    route = r; minT = null;
    $("#route-name").textContent = ROUTES[r].label;
    document.querySelectorAll("#chips button").forEach((b) => b.classList.toggle("on", b.dataset.r === r));
    renderTable();
  }

  function renderTable() {
    const R = DATA.routes[route] && DATA.routes[route][season];
    if (!R) { $("#rtab tbody").innerHTML = ""; return; }
    const base = R.min_tgt;
    const opts = [base, base * 2, base * 3, base * 5, base * 8];
    const count = (m) => R.players.filter((p) => (pos === "ALL" || p.pos === pos) && p.tgt >= m).length;
    if (minT == null || !opts.includes(minT)) {
      // pick the highest minimum that still leaves a useful list
      minT = opts.slice().reverse().find((m) => count(m) >= 20) || opts.slice().reverse().find((m) => count(m) >= 8) || base;
    }
    $("#mint").innerHTML = opts.map((v) => `<option value="${v}"${v === minT ? " selected" : ""}>${v}+</option>`).join("");
    const L = R.league;
    $("#league").innerHTML = [
      ["Targets", L.tgt.toLocaleString()], ["Catch %", Math.round(L.catch * 100) + "%"], ["Air yds / tgt", L.adot.toFixed(1)], ["Yds / tgt", L.ypt.toFixed(1)], ["EPA / tgt", sg(L.epa, 2)],
    ].map(([l, v]) => `<div><b>${v}</b><span>${l}, all players</span></div>`).join("");
    let rows = R.players.filter((p) => (pos === "ALL" || p.pos === pos) && p.tgt >= minT).map((p) => ({ ...p, catch: p.rec / p.tgt }));
    const stats = {};
    COLS.filter((c) => c.heat).forEach((c) => {
      const v = rows.map((r) => r[c.k]).filter((x) => x != null);
      const m = v.reduce((a, b) => a + b, 0) / (v.length || 1), sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length || 1)) || 1;
      stats[c.k] = { m, sd };
    });
    rows.sort((a, b) => sortDir * (((a[sortKey] ?? -1e9) > (b[sortKey] ?? -1e9)) ? 1 : ((a[sortKey] ?? -1e9) < (b[sortKey] ?? -1e9)) ? -1 : 0));
    const rankBy = rows.slice().sort((a, b) => b.epa - a.epa); const rk = new Map(rankBy.map((r, i) => [r.name + r.team, i + 1]));
    $("#rtab thead").innerHTML = `<tr><th class="l">Rk</th><th class="l">Receiver</th>` + COLS.map((c) => `<th${c.main ? ' class="main"' : ""}><button type="button" class="sortb${sortKey === c.k ? " on" : ""}" data-k="${c.k}" ${c.tip ? `title="${c.tip}"` : ""}>${c.l}${sortKey === c.k ? (sortDir < 0 ? " \u2193" : " \u2191") : ""}</button></th>`).join("") + `</tr>`;
    $("#rtab tbody").innerHTML = rows.length ? rows.map((r) => `<tr><td class="l rk">${rk.get(r.name + r.team)}</td><td class="l nm">${esc(r.name)} <span>${esc(r.team)}${pos === "ALL" ? " " + esc(r.pos) : ""}</span></td>` + COLS.map((c) => {
      const v = r[c.k]; if (!c.heat || v == null) return `<td>${c.f(v)}</td>`;
      const z = (v - stats[c.k].m) / stats[c.k].sd; const t = Math.min(Math.abs(z) / 2.2, 1) ** 1.15 * (c.main ? 0.85 : 0.6);
      return `<td class="h${c.main ? " main" : ""}"><span style="background:${mix(NEUTRAL, z >= 0 ? POS : NEG, t)}">${c.f(v)}</span></td>`;
    }).join("") + `</tr>`).join("") : `<tr><td class="l" colspan="11">No ${pos === "ALL" ? "players" : pos + "s"} with ${minT}+ targets on this route in ${season === "2023-2025" ? "2023 to 2025" : season}. Try a lower minimum, more seasons, or another position.</td></tr>`;
    $("#rtab thead").querySelectorAll(".sortb").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.k; if (sortKey === k) sortDir = -sortDir; else { sortKey = k; sortDir = -1; } renderTable(); }));
    $("#rnote").textContent = `${rows.length} ${pos === "ALL" ? "players" : pos + "s"} with ${minT}+ targets on ${ROUTES[route].label.toLowerCase()} routes. Rank is by EPA per target. Small samples swing a lot, so raise the minimum to see who holds up.`;
  }

  fetch("/data/routes.json").then((r) => r.json()).then((d) => {
    DATA = d;
    let n = 0; Object.values(d.routes).forEach((v) => (n += v["2023-2025"] ? v["2023-2025"].league.tgt : 0));
    $("#m-tgt").textContent = n.toLocaleString();
    buildField(); buildControls(); select("SLANT");
    showGhost("SLANT", [WID * 0.2, 0], 1);
    let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { const g = F && F.ghost.innerHTML; buildField(); }, 200); });
  });
})();
