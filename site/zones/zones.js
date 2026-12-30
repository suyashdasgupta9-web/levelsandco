(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const POS = "#3b93e6", NEG = "#e46f3a", TEXT = "#eceae4", T3 = "#70757d", BG = "#16181b";
  const DEF = (window.ZONES_CFG || {}).mode === "def"; // defense page: lower allowed is better
  const GOOD = DEF ? -1 : 1;
  const K = 15; // shrink each zone toward the league by K throws before colouring

  // Field geometry: 540 x 600 viewBox. Width = 53.3 yards; depth shown from -9 to 45 yards.
  const W = 540, H = 600, YMIN = -9, YMAX = 45;
  function yToPx(y) { return H - ((y - YMIN) / (YMAX - YMIN)) * H; }
  const LOS = yToPx(0);
  const BANDS = [[0, 10], [10, 20], [20, YMAX]];
  const BEHIND = 9, NZ = 10;
  const ZONE_RECT = (z) => {
    if (z === BEHIND) return { x: 0, y: LOS, w: W, h: H - LOS, lx: W * 0.2 };
    const d = Math.floor(z / 3), l = z % 3;
    return { x: (l * W) / 3, y: yToPx(BANDS[d][1]), w: W / 3, h: yToPx(BANDS[d][0]) - yToPx(BANDS[d][1]) };
  };
  const QB = { x: W / 2, y: yToPx(-6.5) };

  let D, rows, lg, cur, nfl, LALL, metric = "epa", showThrows = true;
  const isLg = () => !!(cur && cur.league);
  let sel = [4], lastZ = 4, combine = false; // selected zones, in click order
  const PRESETS = [
    { id: "deep", lab: "Deep", z: [6, 7, 8], name: "deep throws" },
    { id: "int", lab: "Intermediate", z: [3, 4, 5], name: "intermediate throws" },
    { id: "short", lab: "Short", z: [0, 1, 2], name: "short throws" },
    { id: "behind", lab: "Behind the line", z: [9], name: "the area behind the line" },
    { id: "past", lab: "Past the line", z: [0, 1, 2, 3, 4, 5, 6, 7, 8], name: "everything past the line" },
    { id: "left", lab: "Left side", z: [0, 3, 6], name: "the left side" },
    { id: "mid", lab: "Middle", z: [1, 4, 7], name: "the middle" },
    { id: "right", lab: "Right side", z: [2, 5, 8], name: "the right side" },
    { id: "ten", lab: "10+ yards", z: [3, 4, 5, 6, 7, 8], name: "throws 10+ yards downfield" },
  ];
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  // Combine several zones into one line of stats (counts add, rates weight by throws)
  function pickQ(zs) {
    if (sel.length === 1) return zs[sel[0]];
    const o = { att: 0, cmp: 0, yds: 0, td: 0, int: 0, drops: 0, charted: 0, air: 0, share: 0 };
    let e = 0, c = 0, cn = 0;
    sel.forEach((z) => {
      const q = zs[z];
      for (const k in o) o[k] += q[k] || 0;
      if (q.att) { e += q.epa * q.att; if (q.cpoe != null) { c += q.cpoe * q.att; cn += q.att; } }
    });
    o.epa = o.att ? e / o.att : null; o.cpoe = cn ? c / cn : null;
    return o;
  }
  const selQ = (r) => pickQ(r.zones), selL = () => pickQ(lg);
  function selName(lower) {
    const p = PRESETS.find((p) => sameSet(p.z, sel));
    if (sel.length === 1) return lower ? "the " + D.meta.zones[sel[0]].toLowerCase() : D.meta.zones[sel[0]];
    if (p) return lower ? p.name : p.lab;
    const names = [...sel].sort((a, b) => b - a).map((z) => D.meta.zones[z]);
    const s = names.length <= 3 ? names.join(" + ") : `${names.length} zones combined`;
    return lower ? "the " + s.toLowerCase() : s;
  }
  let anim = null;

  const ordinal = (n) => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
  // Where a QB ranks in a zone among QBs with 10+ throws there (share: all QBs)
  function rankOf(r, m) {
    const pool = rows.filter((x) => m === "share" || selQ(x).att >= 10);
    if (!pool.includes(r)) return null;
    const v = (x) => (m === "share" ? selQ(x).share : selQ(x)[m]);
    const better = (a, b) => (m === "share" ? a > b : GOOD * (a - b) > 0);
    const k = 1 + pool.filter((x) => better(v(x), v(r))).length;
    return { k, of: pool.length };
  }
  const sign = (v, dp) => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(dp);
  const pct = (v) => Math.round(v * 100) + "%";
  const zname = (z) => D.meta.zones[z].toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- grading ----------
  // Zones are graded against the league in that zone; the whole-NFL view is graded against the average throw
  const grade = (zs, z, m) => (isLg() ? gradeQ(zs[z], LALL, m, "average throw") : gradeQ(zs[z], lg[z], m));
  function gradeQ(q, L, m, lab = "league") {
    if (m === "share") return { diff: isLg() ? q.share - 0.1 : q.share - L.share, shown: pct(q.share), sub: isLg() ? "of all throws" : `league ${pct(L.share)}`, n: q.att, val: q.share };
    if (!q.att || q[m] == null) return { diff: 0, shown: "\u2013", sub: "", n: 0, val: null };
    const raw = GOOD * (q[m] - L[m]);
    const diff = (q.att * raw) / (q.att + K);
    return m === "epa"
      ? { diff, shown: sign(q.epa, 2), sub: `${lab} ${sign(L.epa, 2)}`, n: q.att, val: q.epa }
      : { diff, shown: sign(q.cpoe, 1) + "%", sub: `${lab} ${sign(L.cpoe, 1)}%`, n: q.att, val: q.cpoe };
  }
  const SCALE = { epa: 0.3, cpoe: 9, share: 0.08 };
  function heat(diff, m) {
    const t = Math.max(-1, Math.min(1, diff / SCALE[m]));
    const c = t >= 0 ? POS : m === "share" ? T3 : NEG; // throwing somewhere less often isn't bad, so no orange for share
    return { c, a: 0.05 + Math.abs(t) * 0.4 };
  }

  // ---------- SVG field ----------
  const NS = "http://www.w3.org/2000/svg";
  const svg = $("#zn-svg");
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); return e; };
  let zoneEls = [];

  function drawField() {
    svg.innerHTML = "";
    el("rect", { x: 0, y: 0, width: W, height: H, class: "zn-turf" });
    // yard lines every 5 yards
    for (let y = -5; y <= 45; y += 5) {
      el("line", { x1: 0, x2: W, y1: yToPx(y), y2: yToPx(y), class: y % 10 === 0 ? "zn-yard ten" : "zn-yard" });
    }
    // hash marks
    for (let y = -9; y <= 45; y++) {
      [W * 0.38, W * 0.62].forEach((x) => el("line", { x1: x - 4, x2: x + 4, y1: yToPx(y), y2: yToPx(y), class: "zn-hash" }));
    }
    const zl = el("g", { class: "zn-zones" });
    zoneEls = [];
    for (let z = 0; z < NZ; z++) {
      const r = ZONE_RECT(z), cx = r.lx || r.x + r.w / 2;
      const g = el("g", { class: "zn-zone", tabindex: 0, role: "button", "data-z": z }, zl);
      const rect = el("rect", { x: r.x + 3, y: r.y + 3, width: r.w - 6, height: r.h - 6, rx: 6, class: "zn-cell" }, g);
      const top = z === BEHIND ? r.y + 30 : r.y + r.h / 2 - 4;
      const big = el("text", { x: cx, y: top, class: "zn-big", "text-anchor": "middle" }, g);
      const sub = el("text", { x: cx, y: top + 18, class: "zn-sub", "text-anchor": "middle" }, g);
      const n = el("text", { x: cx, y: top + 34, class: "zn-n", "text-anchor": "middle" }, g);
      const rkBg = el("rect", { x: cx - 52, y: z === BEHIND ? top + 41 : r.y + 10, width: 104, height: 20, rx: 10, class: "zn-rkbg" }, g);
      const rk = el("text", { x: cx, y: (z === BEHIND ? top + 41 : r.y + 10) + 14, class: "zn-rk", "text-anchor": "middle" }, g);
      g.addEventListener("click", (e) => pickZone(z, e.shiftKey || e.metaKey || e.ctrlKey));
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickZone(z); } });
      zoneEls.push({ g, rect, big, sub, n, rk, rkBg });
    }
    // depth dividers and labels
    [10, 20].forEach((y) => el("line", { x1: 0, x2: W, y1: yToPx(y), y2: yToPx(y), class: "zn-cut" }));
    [W / 3, (2 * W) / 3].forEach((x) => el("line", { x1: x, x2: x, y1: yToPx(YMAX), y2: LOS, class: "zn-cut" }));
    el("g", { id: "zn-merge", class: "zn-merge" });
    el("line", { x1: 0, x2: W, y1: LOS, y2: LOS, class: "zn-los" });
    [["10", 10], ["20", 20]].forEach(([t, y]) => { const e = el("text", { x: 8, y: yToPx(y) - 6, class: "zn-ylab" }); e.textContent = t + " yds"; });
    const l = el("text", { x: 8, y: LOS - 6, class: "zn-ylab" }); l.textContent = "Line of scrimmage";
    el("circle", { cx: QB.x, cy: QB.y, r: 9, class: "zn-qb" });
    const qbt = el("text", { x: QB.x, y: QB.y + 4, class: "zn-qbt", "text-anchor": "middle" }); qbt.textContent = "QB";
  }

  function paintZones(countUp) {
    const zs = cur.zones;
    zoneEls.forEach((z, i) => {
      const g = grade(zs, i, metric);
      const h = heat(g.diff, metric);
      z.rect.style.fill = h.c;
      z.rect.style.fillOpacity = h.a;
      z.g.classList.toggle("small", metric !== "share" && g.n < 10);
      z.g.classList.toggle("sel", sel.includes(i));
      z.g.classList.toggle("pill", i === lastZ && sel.includes(i) && !isLg() && !merged());
      if (i === lastZ) {
        const r = rankOf(cur, metric);
        z.rk.textContent = r ? (metric === "share" ? `${ordinal(r.k)} most${DEF ? " thrown at" : ""} of ${r.of}` : `${ordinal(r.k)} of ${r.of} ${DEF ? "defenses" : "QBs"}`) : "Under 10 throws";
      }
      z.sub.textContent = g.sub;
      z.n.textContent = metric === "share" ? `${g.n.toLocaleString()} of ${cur.att.toLocaleString()} throws` : `${g.n.toLocaleString()} throw${g.n === 1 ? "" : "s"}`;
      z.g.classList.toggle("merged", merged() && sel.includes(i));
      z.g.setAttribute("aria-label", `${D.meta.zones[i]}: ${g.shown}, ${g.sub}, ${g.n} throws`);
      if (countUp && !REDUCE && g.val != null) tween(z.big, g, metric);
      else z.big.textContent = g.shown;
    });
    paintMerge();
  }

  // ---------- merged selection: adjacent zones become one block with one number ----------
  const merged = () => combine && sel.length > 1;
  // grid cells: row 0 deep, 1 intermediate, 2 short, 3 behind the line; columns left/middle/right
  const cellsOf = (z) => (z === BEHIND ? [[3, 0], [3, 1], [3, 2]] : [[2 - Math.floor(z / 3), z % 3]]);
  const ROWY = [[yToPx(YMAX), yToPx(20)], [yToPx(20), yToPx(10)], [yToPx(10), LOS], [LOS, H]];
  function paintMerge() {
    const g = $("#zn-merge");
    if (!g) return;
    g.innerHTML = "";
    if (!merged()) return;
    const cells = sel.flatMap(cellsOf);
    const has = (rr, cc) => cells.some(([a, b]) => a === rr && b === cc);
    const q = selQ(cur), L = isLg() ? LALL : selL();
    const gr = gradeQ(q, L, metric, isLg() ? "average throw" : "league");
    const h = heat(gr.diff, metric);
    const add = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); (p || g).appendChild(e); return e; };
    const fill = add("g", { class: "zm-fill" });
    cells.forEach(([rr, cc]) => {
      const x = (cc * W) / 3, y = ROWY[rr][0], w = W / 3, hh = ROWY[rr][1] - ROWY[rr][0];
      add("rect", { x, y, width: w + 0.5, height: hh + 0.5, class: "zm-base" }, fill);
      add("rect", { x, y, width: w + 0.5, height: hh + 0.5, fill: h.c, "fill-opacity": Math.min(0.85, h.a + 0.12) }, fill);
    });
    let d = "";
    cells.forEach(([rr, cc]) => {
      const x0 = (cc * W) / 3, x1 = ((cc + 1) * W) / 3, y0 = ROWY[rr][0], y1 = ROWY[rr][1];
      if (!has(rr - 1, cc)) d += `M${x0} ${y0}H${x1}`;
      if (!has(rr + 1, cc)) d += `M${x0} ${y1}H${x1}`;
      if (!has(rr, cc - 1)) d += `M${x0} ${y0}V${y1}`;
      if (!has(rr, cc + 1)) d += `M${x1} ${y0}V${y1}`;
    });
    add("path", { d, class: "zm-edge" });
    const ctr = cells.map(([rr, cc]) => [((cc + 0.5) * W) / 3, (ROWY[rr][0] + ROWY[rr][1]) / 2]);
    const mx = ctr.reduce((s, c) => s + c[0], 0) / ctr.length, my = ctr.reduce((s, c) => s + c[1], 0) / ctr.length;
    let best = ctr[0], bd = 1e9;
    ctr.forEach((c) => { const dd = (c[0] - mx) ** 2 + (c[1] - my) ** 2; if (dd < bd) { bd = dd; best = c; } });
    const [lx, ly] = best;
    const rk = isLg() ? null : rankOf(cur, metric);
    if (rk) {
      const t = metric === "share" ? `${ordinal(rk.k)} most of ${rk.of}` : `${ordinal(rk.k)} of ${rk.of} ${DEF ? "defenses" : "QBs"}`;
      add("rect", { x: lx - 56, y: ly - 54, width: 112, height: 20, rx: 10, class: "zn-rkbg zm-pill" });
      add("text", { x: lx, y: ly - 40, class: "zn-rk zm-pill", "text-anchor": "middle" }).textContent = t;
    }
    add("text", { x: lx, y: ly - 4, class: "zn-big zm-big", "text-anchor": "middle" }).textContent = gr.shown;
    add("text", { x: lx, y: ly + 15, class: "zn-sub", "text-anchor": "middle" }).textContent = gr.sub;
    add("text", { x: lx, y: ly + 31, class: "zn-n", "text-anchor": "middle" }).textContent = `${sel.length} zones, ${q.att.toLocaleString()} throws`;
    if (!REDUCE) g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
  }

  function tween(node, g, m) {
    const t0 = performance.now(), dur = 700, target = g.val;
    const fmt = m === "epa" ? (v) => sign(v, 2) : m === "cpoe" ? (v) => sign(v, 1) + "%" : (v) => pct(v);
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      node.textContent = fmt(target * e);
      if (k < 1) requestAnimationFrame(step); else node.textContent = g.shown;
    };
    requestAnimationFrame(step);
  }

  // ---------- canvas throws ----------
  const cv = $("#zn-canvas"), ctx = cv.getContext("2d");
  let scale = 1, dpr = 1;
  function sizeCanvas() {
    const box = $("#field").getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    scale = box.width / W;
    cv.width = Math.round(box.width * dpr); cv.height = Math.round(box.width * (H / W) * dpr);
    cv.style.width = box.width + "px"; cv.style.height = box.width * (H / W) + "px";
  }
  // Stable pseudo-random landing spot for each throw (seeded by QB + index)
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function landings(r) {
    let h = 0; for (const c of r.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const R = rng(h);
    return r.throws.map(([z, ay, o, epa, wk, l]) => {
      const lo = l === 0 ? 0.04 : l === 1 ? 0.36 : 0.67, hi = l === 0 ? 0.33 : l === 1 ? 0.64 : 0.96;
      const x = (lo + R() * (hi - lo)) * W;
      const yy = Math.max(YMIN + 1, Math.min(YMAX - 1.2, ay + (R() - 0.5) * 0.9));
      return { x, y: yToPx(yy), o, z, epa };
    });
  }
  function dot(p, alpha, s = 1) {
    const x = p.x * scale * dpr, y = p.y * scale * dpr, r = 3.1 * scale * dpr * s;
    ctx.globalAlpha = alpha;
    if (p.o === 2) { // interception: orange x
      ctx.strokeStyle = NEG; ctx.lineWidth = 2 * scale * dpr; const k = r * 1.2;
      ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke();
    } else if (p.o === 3) { // touchdown
      ctx.fillStyle = POS; ctx.beginPath(); ctx.arc(x, y, r * 1.25, 0, 7); ctx.fill();
    } else if (p.o === 1) {
      ctx.fillStyle = TEXT; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    } else {
      ctx.strokeStyle = T3; ctx.lineWidth = 1.3 * scale * dpr; ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function bez(p, t) { // ball flight from QB, bowed slightly so it reads as an arc
    const cx = (QB.x + p.x) / 2 + (p.x - QB.x) * -0.15, cy = Math.min(QB.y, p.y) - Math.abs(QB.y - p.y) * 0.25 - 20;
    const u = 1 - t;
    return { x: u * u * QB.x + 2 * u * t * cx + t * t * p.x, y: u * u * QB.y + 2 * u * t * cy + t * t * p.y };
  }
  const DIM = 0.38;
  function drawStatic(pts, alpha) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!showThrows) return;
    pts.forEach((p) => dot(p, alpha));
  }
  function play(pts) {
    if (anim) cancelAnimationFrame(anim.raf);
    zoneEls.forEach((z) => z.g.classList.add("hush"));
    if (REDUCE || !showThrows) { drawStatic(pts, DIM); settle(false); return; }
    const total = Math.min(2600, 900 + pts.length * 3.4), flight = 520;
    const gap = (total - flight) / Math.max(1, pts.length - 1);
    const t0 = performance.now();
    anim = { pts, raf: 0 };
    const frame = (t) => {
      const el = t - t0;
      ctx.clearRect(0, 0, cv.width, cv.height);
      let landed = 0;
      for (let i = 0; i < pts.length; i++) {
        const s = i * gap, k = (el - s) / flight;
        if (k < 0) break;
        const p = pts[i];
        if (k >= 1) { dot(p, 0.95); landed++; continue; }
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        // trail
        ctx.strokeStyle = p.o === 2 ? NEG : p.o === 3 ? POS : "rgba(236,234,228,0.55)";
        ctx.lineWidth = 1.2 * scale * dpr; ctx.globalAlpha = 0.5; ctx.beginPath();
        for (let j = 0; j <= 8; j++) { const q = bez(p, Math.max(0, e - 0.25) + (j / 8) * Math.min(e, 0.25)); j ? ctx.lineTo(q.x * scale * dpr, q.y * scale * dpr) : ctx.moveTo(q.x * scale * dpr, q.y * scale * dpr); }
        ctx.stroke(); ctx.globalAlpha = 1;
        const q = bez(p, e);
        ctx.fillStyle = "#c98a5a"; ctx.beginPath(); ctx.ellipse(q.x * scale * dpr, q.y * scale * dpr, 3.6 * scale * dpr, 2.4 * scale * dpr, Math.atan2(p.y - QB.y, p.x - QB.x), 0, 7); ctx.fill();
      }
      if (landed < pts.length) anim.raf = requestAnimationFrame(frame);
      else fadeDown(pts);
    };
    anim.raf = requestAnimationFrame(frame);
  }
  function fadeDown(pts) {
    const t0 = performance.now(), dur = 500;
    const f = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      drawStatic(pts, 0.95 - (0.95 - DIM) * k);
      if (k < 1) anim.raf = requestAnimationFrame(f); else settle(true);
    };
    settle(true);
    anim.raf = requestAnimationFrame(f);
  }
  function settle(count) {
    zoneEls.forEach((z, i) => setTimeout(() => z.g.classList.remove("hush"), REDUCE ? 0 : [6, 7, 8, 3, 4, 5, 0, 1, 2, 9].indexOf(i) * 45));
    paintZones(count);
  }

  // ---------- side panel ----------
  function side() {
    $("#qb-name").textContent = cur.name;
    $("#qb-team").textContent = isLg() ? `All 32 teams  |  ${cur.att.toLocaleString()} throws${cur.sample ? `, ${cur.throws.length.toLocaleString()} shown on the field` : ""}` : DEF ? `${cur.att} throws faced` : `${cur.team}  |  ${cur.att} attempts`;
    const t = cur.throws.length, cmp = cur.throws.filter((x) => x[2] === 1 || x[2] === 3).length;
    const deep = (cur.zones[6].att + cur.zones[7].att + cur.zones[8].att) / cur.att;
    const lgDeep = lg[6].share + lg[7].share + lg[8].share;
    $("#qb-stats").innerHTML = [
      [isLg() ? "EPA per throw" : DEF ? "EPA allowed per throw" : "EPA per throw", sign(cur.epa, 2), isLg() ? "" : `league ${sign(D.meta.league_epa, 2)}`],
      [DEF ? "Completion over expected allowed" : "Completion over expected", sign(cur.cpoe, 1) + "%", ""],
      [DEF ? "Average depth thrown at them" : "Average depth", cur.adot.toFixed(1) + " yds", ""],
      ["Thrown 20+ yards", pct(deep), isLg() ? "" : `league ${pct(lgDeep)}`],
    ].map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}${c ? `<span>${c}</span>` : ""}</dd></div>`).join("");
    // where he throws: direction and depth bars vs league
    const dir = cur.dir, ldir = D.meta.league_dir;
    const dep = [cur.zones[BEHIND].share].concat([0, 1, 2].map((d) => [0, 1, 2].reduce((s, l) => s + cur.zones[d * 3 + l].share, 0)));
    const ldep = [lg[BEHIND].share].concat([0, 1, 2].map((d) => [0, 1, 2].reduce((s, l) => s + lg[d * 3 + l].share, 0)));
    const bar = (lab, v, L) => `<div class="zs-row"><span class="zs-l">${lab}</span><span class="zs-bar"><i style="--w:${(v * 100).toFixed(1)}%"></i><b style="left:${(L * 100).toFixed(1)}%" title="League"></b></span><span class="zs-v">${pct(v)}</span></div>`;
    $("#qb-shape").innerHTML = (isLg() ? `<h3>Where NFL throws go</h3><p class="zs-key">Share of all throws.</p>` : DEF ? `<h3>Where teams throw on them</h3><p class="zs-key">Bar: share of throws against them. Tick: league.</p>` : `<h3>Where his throws go</h3><p class="zs-key">Bar: his share. Tick: league.</p>`) +
      bar("Left", dir[0], ldir[0]) + bar("Middle", dir[1], ldir[1]) + bar("Right", dir[2], ldir[2]) +
      `<div class="zs-gap"></div>` + bar("Behind line", dep[0], ldep[0]) + bar("Short", dep[1], ldep[1]) + bar("Intermediate", dep[2], ldep[2]) + bar("Deep", dep[3], ldep[3]);
    requestAnimationFrame(() => $("#qb-shape").classList.add("grow"));
    // best and worst zones
    const m = metric === "share" ? "epa" : metric;
    const gs = [...Array(NZ).keys()].filter((z) => cur.zones[z].att >= 10).map((z) => ({ z, ...grade(cur.zones, z, m) }));
    gs.sort((a, b) => b.diff - a.diff);
    const best = gs[0], worst = gs[gs.length - 1];
    const unit = (m === "epa" ? "EPA per throw" : "completion over expected") + (DEF ? " allowed" : "");
    const line = (g, hi) => {
      const above = g.diff > 0;
      const what = DEF
        ? (m === "epa"
          ? (hi ? (above ? "Throws here gain the least against them compared with what offenses get in this zone league-wide." : "Their best zone, though offenses still gain more here than the league average.")
                : (above ? "Their weakest zone, though they still allow less here than the league average." : "Offenses gain the most here against them compared with the league in this zone."))
          : (hi ? (above ? "Passes here are completed least often against them, relative to how hard the catches are." : "Their best zone, though passes are still completed here a little above expectation.")
                : (above ? "Their weakest zone, though completions are still held below expectation." : "Passes here are completed more often than the catch difficulty predicts.")))
        : m === "epa"
        ? (hi ? (above ? "His throws here gain the most against what the league gets from the same zone." : "His best zone, though still below what the league gets here.")
              : (above ? "His least productive zone, though still above what the league gets here." : "His throws here lose the most against what the league gets from the same zone."))
        : (hi ? (above ? "He completes passes here well above what the catch difficulty predicts." : "His best zone, though still below what the catch difficulty predicts.")
              : (above ? "His lowest zone, though still above what the catch difficulty predicts." : "He completes passes here below what the catch difficulty predicts."));
      return `<li class="${hi ? "hi" : "lo"}"><span class="who">${hi ? "Best" : "Weakest"}: ${esc(zname(g.z))} <b>${g.shown}</b></span><span class="what">${what} ${g.n} throws, ${g.sub}.</span></li>`;
    };
    if (isLg()) {
      const v = [...Array(NZ).keys()].map((z) => ({ z, v: cur.zones[z][m] })).sort((a, b) => b.v - a.v);
      const f = (x) => (m === "epa" ? sign(x.v, 2) : sign(x.v, 1) + "%");
      const top = v[0], bot = v[v.length - 1];
      $("#qb-ends").innerHTML = `<p class="ends-h">By ${m === "epa" ? "EPA per throw" : "completion over expected"}, all NFL throws</p><ul>` +
        `<li class="hi"><span class="who">Most valuable: ${esc(zname(top.z))} <b>${f(top)}</b></span><span class="what">${m === "epa" ? "The throw that gains offenses the most on average." : "Where passes are completed furthest above what the catch difficulty predicts."} ${cur.zones[top.z].att.toLocaleString()} throws.</span></li>` +
        `<li class="lo"><span class="who">Least valuable: ${esc(zname(bot.z))} <b>${f(bot)}</b></span><span class="what">${m === "epa" ? "The throw that gains offenses the least on average." : "Where passes are completed furthest below expectation."} ${cur.zones[bot.z].att.toLocaleString()} throws.</span></li></ul>`;
      return;
    }
    $("#qb-ends").innerHTML = best && worst && best.z !== worst.z ? `<p class="ends-h">By ${unit}</p><ul>${line(best, true)}${line(worst, false)}</ul>` : "";
    $("#zn-fine").textContent = "Colours are pulled toward the league average in zones with few throws, so a hot 6-for-6 doesn't outshine a full season. Zones with fewer than 10 throws are faded.";
  }


  // ---------- zone card: the selected zone's box score ----------
  const ZSTATS = [
    { k: "cmp", lab: DEF ? "Completions allowed" : "Completions", f: (q) => q.cmp / q.att, fmt: (v) => pct(v), hi: true, show: (q) => `${q.cmp} of ${q.att}` },
    { k: "yds", lab: DEF ? "Yards allowed" : "Yards", f: (q) => q.yds / q.att, fmt: (v) => v.toFixed(1) + " per throw", hi: true, show: (q) => q.yds.toLocaleString() },
    { k: "td", lab: DEF ? "Touchdowns allowed" : "Touchdowns", f: (q) => q.td / q.att, fmt: (v) => (v * 100).toFixed(1) + "% of throws", hi: true, show: (q) => q.td },
    { k: "int", lab: DEF ? "Interceptions made" : "Interceptions", f: (q) => q.int / q.att, fmt: (v) => (v * 100).toFixed(1) + "% of throws", hi: false, show: (q) => q.int },
    { k: "aya", lab: DEF ? "AY/A allowed" : "AY/A", f: (q) => (q.yds + 20 * q.td - 45 * q.int) / q.att, fmt: (v) => v.toFixed(1), hi: true, show: (q) => ((q.yds + 20 * q.td - 45 * q.int) / q.att).toFixed(1), big: true },
    { k: "epa", lab: DEF ? "EPA allowed per throw" : "EPA per throw", f: (q) => q.epa, fmt: (v) => sign(v, 2), hi: true, show: (q) => sign(q.epa, 2), big: true },
    { k: "cpoe", lab: DEF ? "Completion over expected allowed" : "Completion over expected", f: (q) => q.cpoe, fmt: (v) => sign(v, 1) + "%", hi: true, show: (q) => sign(q.cpoe, 1) + "%", big: true },
    { k: "drops", lab: DEF ? "Drops by receivers they faced" : "Drops by receivers", f: (q) => (q.charted ? q.drops / q.charted : 0), fmt: (v) => (v * 100).toFixed(1) + "% of charted throws", hi: null, show: (q) => q.drops },
  ];
  function statRank(st) {
    if (st.hi == null) return null;
    const pool = rows.filter((x) => selQ(x).att >= 10);
    if (!pool.includes(cur)) return null;
    const v = (x) => st.f(selQ(x));
    const me = v(cur);
    const hi = DEF ? !st.hi : st.hi;
    const k = 1 + pool.filter((x) => (hi ? v(x) > me : v(x) < me)).length;
    const tie = pool.filter((x) => x !== cur && v(x) === me).length ? "T-" : "";
    return `${tie}${ordinal(k)} of ${pool.length}`;
  }
  function zoneCard(animate) {
    const q = selQ(cur), L = isLg() ? LALL : selL();
    const box = $("#zone-card");
    if (!q.att) { box.innerHTML = `<h3>${selName()}</h3><p class="zc-none">No throws here this season.</p>`; return; }
    const r = rankOf(cur, metric);
    const mLab = metric === "epa" ? (DEF ? "EPA allowed" : "EPA per throw") : metric === "cpoe" ? (DEF ? "completion over expected allowed" : "completion over expected") : "share of throws";
    const cells = ZSTATS.map((st) => {
      const rk = q.att >= 10 && !isLg() ? statRank(st) : null;
      return `<div class="zc-cell${st.big ? " big" : ""}"><dt>${st.lab}</dt><dd><b>${st.show(q)}</b>` +
        (st.big ? "" : `<span>${st.fmt(st.f(q))}</span>`) + `<span>${isLg() ? "all throws" : "league"} ${st.fmt(st.f(L))}</span>` +
        (rk ? `<em>${rk}</em>` : "") + `</dd></div>`;
    }).join("");
    box.innerHTML = `<div class="zc-head"><h3>${selName()}${sel.length > 1 ? ` <small>${sel.length} zones</small>` : ""}</h3><span class="zc-rank">${isLg() ? "Whole league" : r ? `${ordinal(r.k)} of ${r.of} by ${mLab}` : "Under 10 throws, not ranked"}</span></div>` +
      (isLg() ? `<p class="zc-sub">${q.att.toLocaleString()} throws, ${pct(q.share)} of every throw this season. Each number is compared with the average NFL throw anywhere on the field.</p>` :
      (DEF ? `<p class="zc-sub">${q.att} throws, ${pct(q.share)} of all throws against them. Ranks are among defenses with 10+ throws faced here; 1st is the stingiest.</p>` : `<p class="zc-sub">${q.att} throws, ${pct(q.share)} of his attempts. Ranks are among quarterbacks with 10+ throws here.</p>`)) +
      `<dl class="zc-grid">${cells}</dl>` +
      `<p class="zc-fine">AY/A is adjusted yards per attempt: yards plus 20 per touchdown, minus 45 per interception. It stands in for ANY/A because sacks happen before a throw has a zone. Time to throw isn't published play by play, so it can't be split by zone. Drops are from FTN charting through Week ${D.meta.ftn_through}.</p>`;
    if (animate && !REDUCE) box.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "ease-out" });
  }

  // ---------- zone ranking ----------
  const mini = $("#mini");
  function buildMini() {
    mini.innerHTML = [6, 7, 8, 3, 4, 5, 0, 1, 2, 9].map((z) => `<button type="button" data-z="${z}" class="${z === BEHIND ? "wide" : ""}" aria-label="${D.meta.zones[z]}" aria-pressed="${sel.includes(z)}"></button>`).join("");
    mini.querySelectorAll("button").forEach((b) => b.addEventListener("click", (e) => pickZone(+b.dataset.z, e.shiftKey || e.metaKey || e.ctrlKey)));
  }
  const rankBox = $("#rank");
  const rowEls = new Map();
  function rank(animate) {
    const m = metric;
    $("#rank-zone").textContent = selName(true);
    $("#rank-verb").textContent = DEF ? "shuts down" : "owns";
    mini.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(sel.includes(+b.dataset.z))));
    const L = selL();
    const list = rows.map((r) => ({ r, g: gradeQ(selQ(r), L, m) })).filter((x) => m === "share" || x.g.n >= 10);
    list.sort((a, b) => (m === "share" ? b.g.val - a.g.val : GOOD * (b.g.val - a.g.val)));
    $("#rank-note").textContent = m === "share"
      ? (DEF ? `Share of the throws each defense faced that went here. League: ${pct(L.share)}.` : `Share of each quarterback's throws that go here. League: ${pct(L.share)}.`)
      : `${m === "epa" ? "EPA per throw" : "Completion over expected"}${DEF ? " allowed" : ""} ${sel.length > 1 ? " across these zones" : " in this zone"}, minimum 10 throws. League: ${m === "epa" ? sign(L.epa, 2) : sign(L.cpoe, 1) + "%"} on ${L.att.toLocaleString()} throws. ${rows.length - list.length ? `${rows.length - list.length} with fewer throws left off.` : ""}`;
    const vals = list.map((x) => x.g.val);
    const ref = m === "share" ? 0 : L[m];
    const span = Math.max(...vals.map((v) => Math.abs(v - ref)), m === "epa" ? 0.2 : m === "cpoe" ? 5 : 0.05);
    const first = new Map();
    rowEls.forEach((e, id) => first.set(id, e.getBoundingClientRect().top));
    const seen = new Set();
    list.forEach((x, i) => {
      const id = x.r.id; seen.add(id);
      let e = rowEls.get(id);
      if (!e) {
        e = document.createElement("button");
        e.type = "button"; e.className = "zr"; e.setAttribute("role", "listitem");
        e.innerHTML = `<span class="zr-rk"></span><span class="zr-nm"></span><span class="zr-track"><span class="zr-mid"></span><span class="zr-bar"></span></span><span class="zr-v"></span><span class="zr-n"></span>`;
        e.addEventListener("click", () => selectQB(id, true));
        rowEls.set(id, e);
      }
      rankBox.appendChild(e);
      e.hidden = false;
      e.classList.toggle("me", id === cur.id);
      $(".zr-rk", e).textContent = i + 1;
      $(".zr-nm", e).innerHTML = DEF ? esc(x.r.name) : `${esc(x.r.name)} <small>${esc(x.r.team)}</small>`;
      $(".zr-v", e).textContent = x.g.shown;
      $(".zr-n", e).textContent = m === "share" ? `${x.g.n}` : `${x.g.n} att`;
      const bar = $(".zr-bar", e), mid = $(".zr-mid", e);
      if (m === "share") {
        mid.style.left = "0%";
        bar.style.left = "0%"; bar.style.width = (x.g.val / Math.max(...vals)) * 100 + "%"; bar.style.background = POS; bar.style.opacity = 0.75;
      } else {
        const d = (GOOD * (x.g.val - ref)) / span; // -1..1, right is better
        mid.style.left = "50%";
        bar.style.left = d >= 0 ? "50%" : 50 + d * 50 + "%"; bar.style.width = Math.abs(d) * 50 + "%";
        bar.style.background = d >= 0 ? POS : NEG; bar.style.opacity = 0.85;
      }
    });
    rowEls.forEach((e, id) => { if (!seen.has(id)) e.hidden = true; });
    if (animate && !REDUCE) {
      list.forEach((x) => {
        const e = rowEls.get(x.r.id), f = first.get(x.r.id);
        if (f == null) { e.animate([{ opacity: 0, transform: "translateX(-12px)" }, { opacity: 1, transform: "none" }], { duration: 400, easing: "ease-out" }); return; }
        const dy = f - e.getBoundingClientRect().top;
        if (dy) e.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 550, easing: "cubic-bezier(.3,.8,.3,1)" });
      });
    }
  }

  // ---------- wiring ----------
  function pickZone(z, add) {
    if (combine || add) {
      if (sel.includes(z)) { if (sel.length > 1) sel = sel.filter((x) => x !== z); }
      else sel = sel.concat(z);
      if (add && !combine) setCombine(true);
    } else sel = [z];
    lastZ = sel.includes(z) ? z : sel[sel.length - 1];
    refreshSel();
  }
  function refreshSel() {
    document.querySelectorAll(".zn-presets [data-p]").forEach((b) => {
      const p = PRESETS.find((x) => x.id === b.dataset.p);
      b.setAttribute("aria-pressed", String(sameSet(p.z, sel)));
    });
    paintZones(false);
    zoneCard(true);
    rank(true);
  }
  function setCombine(on) {
    combine = on;
    const b = $("#combine");
    b.setAttribute("aria-pressed", String(on));
    $("#presets").hidden = !on;
    $("#field").classList.toggle("combining", on);
    if (!on && sel.length > 1) { sel = [lastZ]; refreshSel(); }
  }
  let pts = [];
  function selectQB(id, scrollUp) {
    cur = id === "NFL" ? nfl : rows.find((r) => r.id === id) || nfl;
    $("#qb").value = cur.id;
    pts = landings(cur);
    $("#qb-shape").classList.remove("grow");
    side();
    zoneCard(false);
    paintZones(false);
    play(pts);
    rank(true);
    if (scrollUp) $("#field").scrollIntoView({ behavior: REDUCE ? "auto" : "smooth", block: "center" });
    try { history.replaceState(null, "", isLg() ? location.pathname : DEF ? "?team=" + cur.id : "?qb=" + encodeURIComponent(cur.name.replace(/ /g, "-"))); } catch (e) {}
  }
  function setMetric(m) {
    metric = m;
    document.querySelectorAll("[data-metric]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.metric === m)));
    paintZones(true);
    side();
    zoneCard(false);
    rank(true);
  }

  fetch(DEF ? "/data/defzones_2026.json?v=2" : "/data/zones_2026.json?v=4").then((r) => r.json()).then((d) => {
    D = d; rows = d.rows; lg = d.meta.league; nfl = d.nfl;
    { const keep = sel; sel = [...Array(NZ).keys()]; LALL = pickQ(lg); sel = keep; }
    $("#meta-through").textContent = "Week " + d.meta.through;
    $("#meta-n").textContent = DEF ? `All ${rows.length}` : `${rows.length}, with ${d.meta.min_att}+ attempts`;
    const qbSel = $("#qb");
    { const o = document.createElement("option"); o.value = "NFL"; o.textContent = "Whole NFL"; qbSel.appendChild(o); }
    [...rows].sort((a, b) => (DEF ? a.name.localeCompare(b.name) : a.name.split(" ").slice(-1)[0].localeCompare(b.name.split(" ").slice(-1)[0]))).forEach((r) => {
      const o = document.createElement("option"); o.value = r.id; o.textContent = DEF ? r.name : `${r.name} (${r.team})`; qbSel.appendChild(o);
    });
    qbSel.addEventListener("change", () => selectQB(qbSel.value));
    document.querySelectorAll("[data-metric]").forEach((b) => b.addEventListener("click", () => setMetric(b.dataset.metric)));
    $("#replay").addEventListener("click", () => play(pts));
    $("#combine").addEventListener("click", () => setCombine(!combine));
    $("#presets").innerHTML = PRESETS.map((p) => `<button type="button" data-p="${p.id}" aria-pressed="false">${p.lab}</button>`).join("");
    document.querySelectorAll(".zn-presets [data-p]").forEach((b) => b.addEventListener("click", () => {
      const p = PRESETS.find((x) => x.id === b.dataset.p);
      if (!combine) setCombine(true);
      sel = p.z.slice(); lastZ = p.z[0];
      if (!REDUCE) zoneEls.forEach((ze, i) => { if (sel.includes(i)) { ze.g.classList.remove("flash"); void ze.g.getBBox(); ze.g.classList.add("flash"); } });
      refreshSel();
    }));
    $("#show-throws").addEventListener("change", (e) => { showThrows = e.target.checked; drawStatic(pts, DIM); if (showThrows) play(pts); });
    drawField(); sizeCanvas(); buildMini();
    const want = new URLSearchParams(location.search).get(DEF ? "team" : "qb");
    const start = want && rows.find((r) => (DEF ? r.id.toLowerCase() === want.toLowerCase() : r.name.replace(/ /g, "-").toLowerCase() === want.toLowerCase()));
    const love = nfl; // land on the whole league
    // start the animation when the field scrolls into view
    const go = () => selectQB((start || love || rows[0]).id);
    if ("IntersectionObserver" in window && !REDUCE) {
      cur = start || love || rows[0]; side(); zoneCard(false); paintZones(false); rank(false); $("#qb").value = cur.id;
      zoneEls.forEach((z) => z.g.classList.add("hush"));
      const io = new IntersectionObserver((en) => { if (en[0].isIntersecting) { io.disconnect(); go(); } }, { threshold: 0.35 });
      io.observe($("#field"));
    } else go();
    let rt;
    addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { sizeCanvas(); drawStatic(pts, DIM); }, 120); });
  });
})();
