(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const POS = "#3b93e6", NEG = "#e46f3a", NEUTRAL = "#202327";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function el(tag, a, p) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  const sg = (v, d) => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(d);
  function mix(a, b, t) { const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const A = h(a), B = h(b); return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * t)).join(",")})`; }

  // ---------- Routes (yards: x toward the middle of the field, y downfield) ----------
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

  // ---------- Coverage ----------
  const SHELL = {
    COVER_0: { label: "Cover 0", mz: 1, note: "Pure man with no deep safety. Usually means a blitz." },
    COVER_1: { label: "Cover 1", mz: 1, note: "Man coverage with one safety deep in the middle." },
    "2_MAN": { label: "2-Man", mz: 1, note: "Man underneath with two safeties splitting the deep field." },
    COVER_2: { label: "Cover 2", mz: 2, note: "Two deep safeties split the field in half. Corners sit in the flats." },
    COVER_3: { label: "Cover 3", mz: 2, note: "Three deep zones. Each corner takes a deep outside third." },
    COVER_4: { label: "Cover 4", mz: 2, note: "Four deep quarters. Corners and safeties each take a quarter." },
    COVER_6: { label: "Cover 6", mz: 2, note: "Split field: quarters on one side, Cover 2 on the other." },
    COVER_9: { label: "Cover 9", mz: 2, note: "A rare split-field zone variation." },
  };
  const SHELL_ORDER = ["COVER_0", "COVER_1", "2_MAN", "COVER_2", "COVER_3", "COVER_4", "COVER_6", "COVER_9"];

  // ---------- Field ----------
  const Y0 = -6, Y1 = 30, WID = 53.3, MID = WID / 2;
  function makeField(box, { maxW = 620, small = false } = {}) {
    const W = Math.max(240, Math.min(maxW, box.clientWidth || 520));
    const s = W / WID, H = (Y1 - Y0) * s;
    box.innerHTML = "";
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "fsvg" + (small ? " small" : "") }, box);
    const yp = (y) => H - (y - Y0) * s;
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "#1a1d20" }, svg);
    for (let y = -5; y <= Y1; y += 5) {
      el("line", { x1: 0, x2: W, y1: yp(y), y2: yp(y), stroke: y === 0 ? "#3b93e6" : "#2d3137", "stroke-width": y === 0 ? 2 : 1 }, svg);
      if (y > 0 && !small) { const t = el("text", { x: 8, y: yp(y) - 4, class: "yd" }, svg); t.textContent = y; const t2 = el("text", { x: W - 8, y: yp(y) - 4, class: "yd", "text-anchor": "end" }, svg); t2.textContent = y; }
    }
    for (let y = Y0; y <= Y1; y++) [MID - 3.1, MID + 3.1].forEach((hx) => el("line", { x1: hx * s - 3, x2: hx * s + 3, y1: yp(y), y2: yp(y), stroke: "#2d3137" }, svg));
    const def = el("g", {}, svg), ghost = el("g", {}, svg), user = el("g", {}, svg), runG = el("g", {}, svg);
    return { svg, s, W, H, yp, def, ghost, user, runG, defs: [], px: (x, y) => [x * s, yp(y)] };
  }
  function drawRoute(Fd, route, start, inside, cls) {
    const [sx, sy] = start;
    const d = ROUTES[route].pts.map(([x, y], i) => { const p = Fd.px(sx + inside * x, sy + y); return (i ? "L" : "M") + p.join(","); }).join("");
    el("path", { d, class: cls }, Fd.ghost);
    const pts = ROUTES[route].pts, a = pts[pts.length - 1], b = pts[pts.length - 2];
    const A = Fd.px(sx + inside * a[0], sy + a[1]), B = Fd.px(sx + inside * b[0], sy + b[1]);
    const ang = Math.atan2(A[1] - B[1], A[0] - B[0]);
    el("path", { d: `M${A[0]},${A[1]} L${A[0] - 9 * Math.cos(ang - 0.5)},${A[1] - 9 * Math.sin(ang - 0.5)} M${A[0]},${A[1]} L${A[0] - 9 * Math.cos(ang + 0.5)},${A[1] - 9 * Math.sin(ang + 0.5)}`, class: cls }, Fd.ghost);
  }

  // Defense art: zones as soft boxes, defenders as letters. Each defender carries a job
  // (man, a zone, a blitz) so the play can be animated. The zone of the defender over the receiver is highlighted.
  function drawDefense(Fd, cov, wrX) {
    stopAnim(Fd);
    const g = Fd.def; g.innerHTML = ""; Fd.defs = []; Fd.runG.innerHTML = "";
    if (!cov || cov === "ALL") return "";
    const left = wrX < MID;
    const s = Fd.s;
    const zone = (x0, x1, y0, y1, hi, label) => {
      const [ax, ay] = Fd.px(Math.min(x0, x1), Math.max(y0, y1)); const w = Math.abs(x1 - x0) * s, h = Math.abs(y1 - y0) * s;
      const rect = el("rect", { x: ax + 1.5, y: ay + 1.5, width: w - 3, height: h - 3, rx: 5, class: "zone" + (hi ? " hi" : "") }, g);
      let lab = null;
      if (label && w > 34) { lab = el("text", { x: ax + w / 2, y: ay + 13, class: "zlab" + (hi ? " hi" : ""), "text-anchor": "middle" }, g); lab.textContent = label; }
      const z = [Math.min(x0, x1), Math.max(x0, x1), Math.min(y0, y1), Math.max(y0, y1)]; z.els = [rect, lab].filter(Boolean); return z;
    };
    const dman = (x, y, t, hi, role) => {
      const [px, py] = Fd.px(x, y);
      const dg = el("g", { transform: `translate(${px},${py})` }, g);
      el("circle", { cx: 0, cy: 0, r: 9, class: "dman" + (hi ? " hi" : "") }, dg);
      const tx = el("text", { x: 0, y: 3.5, class: "dlab" + (hi ? " hi" : ""), "text-anchor": "middle" }, dg); tx.textContent = t;
      Fd.defs.push({ g: dg, ax: x, ay: y, role: role || { drop: [x, y + 4] } });
    };
    const otherX = WID - wrX, inW = left ? 1 : -1;
    const MANR = { man: true }, OTHER = { drop: [otherX, 7] };
    if (cov === "MAN") { dman(wrX, 1.2, "C", true, MANR); return "Man: the corner lines up on him and follows him wherever he goes."; }
    if (cov === "ZONE") {
      const z = zone(left ? 0 : WID - 14, left ? 14 : WID, 0, 11, true, "Corner's zone");
      dman(wrX, 5, "C", true, { zone: z }); return "Zone: the corner drops into an area and passes him off when he leaves it.";
    }
    const S = SHELL[cov];
    const flat = (side, hi) => zone(side === "L" ? 0 : WID - 12, side === "L" ? 12 : WID, 0, 9, hi, "Flat");
    const hooks = (n) => { const x0 = 12, x1 = WID - 12, w = (x1 - x0) / n, out = []; for (let i = 0; i < n; i++) out.push(zone(x0 + i * w, x0 + (i + 1) * w, 3, 12, false, n === 3 ? ["Hook", "Middle", "Hook"][i] : "Hook")); return out; };
    const LBs = (zs) => zs.forEach((z) => dman((z[0] + z[1]) / 2, 5, "L", false, { zone: z }));
    switch (cov) {
      case "COVER_0":
        dman(wrX, 1.2, "C", true, MANR); dman(otherX, 1.2, "C", false, OTHER);
        [[MID - 6, 4], [MID + 6, 4]].forEach(([x, y]) => { dman(x, y, "L", false, { blitz: true }); const [a, b] = Fd.px(x, y - 0.8); const [c, d] = Fd.px(x, -0.5); el("path", { d: `M${a},${b} L${c},${d}`, class: "blitz" }, g); });
        break;
      case "COVER_1": {
        const dm = zone(MID - 14, MID + 14, 13, 30, false, "Deep middle");
        dman(wrX, 1.2, "C", true, MANR); dman(otherX, 1.2, "C", false, OTHER); dman(MID, 14, "S", false, { zone: dm }); dman(MID, 7, "R", false, { zone: [MID - 9, MID + 9, 3, 13] });
        break;
      }
      case "2_MAN": {
        const l = zone(0, MID, 13, 30, left, "Deep half"), r = zone(MID, WID, 13, 30, !left, "Deep half");
        dman(wrX, 1.2, "C", true, MANR); dman(otherX, 1.2, "C", false, OTHER); dman(MID - 10, 13, "S", false, { zone: l }); dman(MID + 10, 13, "S", false, { zone: r });
        break;
      }
      case "COVER_2": {
        const l = zone(0, MID, 12, 30, false, "Deep half"), r = zone(MID, WID, 12, 30, false, "Deep half");
        const fl = flat("L", left), fr = flat("R", !left), hk = hooks(3);
        dman(wrX, 4.5, "C", true, { zone: left ? fl : fr }); dman(otherX, 4.5, "C", false, { zone: left ? fr : fl });
        dman(MID - 11, 12.5, "S", false, { zone: l }); dman(MID + 11, 12.5, "S", false, { zone: r }); LBs(hk);
        break;
      }
      case "COVER_3": case "COVER_9": {
        const t = WID / 3;
        const z0 = zone(0, t, 11, 30, left, "Deep third"), z1 = zone(t, 2 * t, 11, 30, false, "Deep third"), z2 = zone(2 * t, WID, 11, 30, !left, "Deep third");
        const fl = flat("L", false), fr = flat("R", false), hk = hooks(2);
        dman(wrX, 7, "C", true, { zone: left ? z0 : z2 }); dman(otherX, 7, "C", false, { zone: left ? z2 : z0 }); dman(MID, 13, "S", false, { zone: z1 });
        dman(left ? 13 : WID - 13, 9, "S", false, { zone: left ? fl : fr }); dman(left ? WID - 13 : 13, 4, "L", false, { zone: left ? fr : fl }); LBs(hk);
        break;
      }
      case "COVER_4": {
        const q = WID / 4, zs = [];
        for (let i = 0; i < 4; i++) zs.push(zone(i * q, (i + 1) * q, 11, 30, (left && i === 0) || (!left && i === 3), "Deep quarter"));
        flat("L", false); flat("R", false); const hk = hooks(3);
        dman(wrX, 7.5, "C", true, { zone: left ? zs[0] : zs[3] }); dman(otherX, 7.5, "C", false, { zone: left ? zs[3] : zs[0] });
        dman(MID - 7, 10, "S", false, { zone: zs[1] }); dman(MID + 7, 10, "S", false, { zone: zs[2] }); LBs(hk);
        break;
      }
      case "COVER_6": {
        const q = WID / 4;
        // quarters on the receiver's side, Cover 2 on the far side
        let oq, iq, half, fl;
        if (left) { oq = zone(0, q, 11, 30, true, "Quarter"); iq = zone(q, MID, 11, 30, false, "Quarter"); half = zone(MID, WID, 12, 30, false, "Deep half"); fl = flat("R", false); }
        else { oq = zone(3 * q, WID, 11, 30, true, "Quarter"); iq = zone(MID, 3 * q, 11, 30, false, "Quarter"); half = zone(0, MID, 12, 30, false, "Deep half"); fl = flat("L", false); }
        const hk = hooks(3);
        dman(wrX, 7.5, "C", true, { zone: oq }); dman(otherX, 4.5, "C", false, { zone: fl });
        dman(left ? MID - 7 : MID + 7, 10, "S", false, { zone: iq }); dman(left ? MID + 11 : MID - 11, 12.5, "S", false, { zone: half }); LBs(hk);
        break;
      }
    }
    return `${S.label}: ${S.note}`;
  }

  // ---------- Animation ----------
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function stopAnim(Fd) { if (Fd.anim) cancelAnimationFrame(Fd.anim); Fd.anim = null; }
  function polyline(route, start, inside) {
    const P = ROUTES[route].pts.map(([x, y]) => [start[0] + inside * x, start[1] + y]);
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const at = (d) => {
      d = Math.max(0, Math.min(d, L[L.length - 1])); let i = 1; while (i < L.length - 1 && L[i] < d) i++;
      const f = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [P[i - 1][0] + f * (P[i][0] - P[i - 1][0]), P[i - 1][1] + f * (P[i][1] - P[i - 1][1])];
    };
    return { at, len: L[L.length - 1] };
  }
  // Pre-set choreography: one defender owns the receiver, everyone else drops to his landmark and holds.
  const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  function owner(defs, end) {
    const man = defs.find((d) => d.role.man); if (man) return man;
    const inZ = defs.filter((d) => d.role.zone && end[0] >= d.role.zone[0] - 0.5 && end[0] <= d.role.zone[1] + 0.5 && end[1] >= d.role.zone[2] - 0.5 && end[1] <= d.role.zone[3] + 0.5);
    const pool = inZ.length ? inZ : defs.filter((d) => d.role.zone);
    if (!pool.length) return null;
    const home = (d) => zoneHome(d.role.zone);
    return pool.sort((p, q) => Math.hypot(home(p)[0] - end[0], home(p)[1] - end[1]) - Math.hypot(home(q)[0] - end[0], home(q)[1] - end[1]))[0];
  }
  const zoneHome = ([x0, x1, y0, y1]) => [(x0 + x1) / 2, y0 + Math.min(6, (y1 - y0) * 0.45)];
  function highlight(Fd, own) {
    Fd.def.querySelectorAll(".hi").forEach((n) => n.classList.remove("hi"));
    if (!own) return;
    own.g.querySelectorAll("circle, text").forEach((n) => n.classList.add("hi"));
    if (own.role.zone && own.role.zone.els) own.role.zone.els.forEach((n) => n.classList.add("hi"));
  }
  function animatePlay(Fd, route, start, inside, loop) {
    stopAnim(Fd);
    Fd.runG.innerHTML = "";
    const pl = polyline(route, start, inside), SPD = 8.5, PRE = 0.5, RUN = Math.max(0.9, pl.len / SPD), HOLD = loop ? 1.4 : 0;
    const end = pl.at(pl.len), defs = Fd.defs, own = owner(defs, end);
    highlight(Fd, own);
    if (REDUCED) return;
    const wrAt = (t) => pl.at(Math.max(0, t - PRE) * SPD);
    // where the owner finishes: just off the catch point, on the defense's side of it
    const finish = (d) => {
      const h = d.role.zone ? zoneHome(d.role.zone) : [d.ax, d.ay];
      const dx = h[0] - end[0], dy = h[1] - end[1], m = Math.hypot(dx, dy) || 1;
      return [end[0] + (dx / m) * 1.3, end[1] + (dy / m) * 1.3];
    };
    const posAt = (d, t) => {
      const ts = t - PRE, r = d.role;
      if (ts <= 0) return [d.ax, d.ay];
      if (r.man && d === own) { const w = wrAt(t - 0.16); return [w[0] - inside * 0.9 * ease(ts / 0.4), w[1] + 0.5 * ease(ts / 0.4)]; }
      if (r.blitz) return lerp([d.ax, d.ay], [d.ax, -1.8], ease(ts / 0.9));
      const home = r.zone ? zoneHome(r.zone) : r.drop || [d.ax, d.ay];
      const drop = lerp([d.ax, d.ay], home, ease(ts / 0.8));
      if (d !== own) return drop;
      const k0 = RUN * 0.5, k1 = RUN + 0.1; // break on the throw for the back half of the route
      return lerp(drop, finish(d), ease((ts - k0) / (k1 - k0)));
    };
    const trail = el("path", { d: "", class: "trail" }, Fd.runG);
    const [sx, sy] = Fd.px(start[0], start[1]);
    const dot = el("circle", { cx: sx, cy: sy, r: 6.5, class: "runner" }, Fd.runG);
    let t0 = null;
    const frame = (now) => {
      if (t0 == null) t0 = now;
      let t = (now - t0) / 1000;
      if (t > PRE + RUN + 0.25 + HOLD) { if (!loop) { Fd.anim = null; return; } t0 = now; t = 0; }
      const tr = Math.min(t, PRE + RUN), pts = [];
      for (let u = PRE; u <= tr; u += 0.04) pts.push(Fd.px(...wrAt(u)));
      if (tr > PRE) pts.push(Fd.px(...wrAt(tr)));
      trail.setAttribute("d", pts.length > 1 ? "M" + pts.map((q) => q.join(",")).join("L") : "");
      const [wx, wy] = Fd.px(...wrAt(t)); dot.setAttribute("cx", wx); dot.setAttribute("cy", wy);
      const tt = Math.min(t, PRE + RUN + 0.25);
      defs.forEach((d) => { const [px, py] = Fd.px(...posAt(d, tt)); d.g.setAttribute("transform", `translate(${px},${py})`); });
      Fd.anim = requestAnimationFrame(frame);
    };
    Fd.anim = requestAnimationFrame(frame);
  }

  // ---------- Main field and drawing ----------
  let F = null, wrX = WID * 0.2, lastStart = [WID * 0.2, 0], lastInside = 1;
  function buildField() {
    F = makeField($("#field"));
    F.hint = el("text", { x: F.W / 2, y: F.yp(22), class: "hint-t", "text-anchor": "middle" }, F.svg); F.hint.textContent = "Press near the blue line and draw";
    const lt = el("text", { x: F.W / 2, y: F.yp(0) + 16, class: "yd los", "text-anchor": "middle" }, F.svg); lt.textContent = "Line of scrimmage";
    attachDraw(); redrawStatic();
  }
  function redrawStatic(keepUser) {
    const note = drawDefense(F, coverage(), wrX);
    if (coverage() !== "ALL" && F.hint) F.hint.style.display = "none";
    $("#cov-note").textContent = note || "Pick a coverage to see it on the field.";
    if (!keepUser) { F.ghost.innerHTML = ""; drawRoute(F, route, lastStart, lastInside, "gpath"); const [cx, cy] = F.px(lastStart[0], lastStart[1]); F.user.innerHTML = ""; el("circle", { cx, cy, r: 6, class: "wr" }, F.user); }
  }
  function play() { animatePlay(F, route, lastStart, lastInside, false); }
  let drawing = false, path = [], live = null;
  function attachDraw() {
    const svg = F.svg;
    const pt = (e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * (F.W / r.width), (e.clientY - r.top) * (F.H / r.height)]; };
    svg.addEventListener("pointerdown", (e) => {
      e.preventDefault(); svg.setPointerCapture(e.pointerId); drawing = true; path = [pt(e)];
      F.user.innerHTML = ""; F.ghost.innerHTML = ""; F.hint.style.display = "none";
      wrX = path[0][0] / F.s; drawDefense(F, coverage(), wrX);
      live = el("path", { d: "", class: "upath" }, F.user);
      el("circle", { cx: path[0][0], cy: path[0][1], r: 6, class: "wr" }, F.user);
    });
    svg.addEventListener("pointermove", (e) => { if (!drawing) return; const p = pt(e), l = path[path.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 2) return; path.push(p); live.setAttribute("d", "M" + path.map((q) => q.join(",")).join("L")); });
    const end = () => {
      if (!drawing) return; drawing = false;
      if (path.length < 4) { F.user.innerHTML = ""; return; }
      const yd = path.map(([x, y]) => [x / F.s, Y0 + (F.H - y) / F.s]);
      const res = classify(yd);
      if (!res) { $("#match-note").textContent = "Too short to read. Try a longer route."; return; }
      const a = path[path.length - 1], b = path[Math.max(0, path.length - 4)], ang = Math.atan2(a[1] - b[1], a[0] - b[0]);
      el("path", { d: `M${a[0]},${a[1]} L${a[0] - 11 * Math.cos(ang - 0.45)},${a[1] - 11 * Math.sin(ang - 0.45)} M${a[0]},${a[1]} L${a[0] - 11 * Math.cos(ang + 0.45)},${a[1] - 11 * Math.sin(ang + 0.45)}`, class: "upath" }, F.user);
      lastStart = yd[0]; lastInside = res.inside;
      F.ghost.innerHTML = ""; drawRoute(F, res.route, yd[0], res.inside, "gpath");
      $("#match-note").textContent = res.close ? `Closest match. It also looked a bit like ${ROUTES[res.close].label.toLowerCase()}.` : "Your route matched";
      setRoute(res.route, true); play();
    };
    svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
  }

  // ---------- Classifier ----------
  function resample(p, n) {
    const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const tot = L[L.length - 1]; if (tot < 1e-6) return null; const out = []; let j = 0;
    for (let k = 0; k < n; k++) { const t = (tot * k) / (n - 1); while (j < L.length - 2 && L[j + 1] < t) j++; const f = (t - L[j]) / (L[j + 1] - L[j] || 1); out.push([p[j][0] + f * (p[j + 1][0] - p[j][0]), p[j][1] + f * (p[j + 1][1] - p[j][1])]); }
    return { pts: out, len: tot };
  }
  const heading = (p) => { const n = p.length, a = p[Math.floor(n * 0.7)], b = p[n - 1]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
  const angDiff = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
  const shapeDist = (a, b) => a.reduce((s, p, i) => s + Math.hypot(p[0] - b[i][0], p[1] - b[i][1]), 0) / a.length;
  function classify(raw) {
    const r = resample(raw, 40); if (!r || r.len < 2.5) return null;
    const st = r.pts[0], inside = st[0] < MID ? 1 : -1;
    const P = r.pts.map(([x, y]) => [(x - st[0]) * inside, y - st[1]]);
    const sc = ORDER.map((k) => { const T = resample(ROUTES[k].pts, 40), k2 = r.len / T.len, ts = T.pts.map(([x, y]) => [x * k2, y * k2]); return [0.55 * shapeDist(P, T.pts) + 0.63 * shapeDist(P, ts) + 2.2 * angDiff(heading(P), heading(T.pts)), k]; }).sort((a, b) => a[0] - b[0]);
    return { route: sc[0][1], inside, close: sc[1][0] - sc[0][0] < 0.6 ? sc[1][1] : null };
  }

  // ---------- Data and filters ----------
  let D = null, route = "SLANT", season = "ALL", pos = "WR", mz = "ALL", shell = "ALL", minT = null, sortKey = "tepa", sortDir = -1;
  const coverage = () => (shell !== "ALL" ? shell : mz === "ALL" ? "ALL" : mz);
  const C = {}; // column index lookup
  function passes(r, opts = {}) {
    if (season !== "ALL" && r[C.season] !== D.meta.seasons.indexOf(+season)) return false;
    const sh = D.meta.shells[r[C.shell]];
    if (shell !== "ALL" && sh !== shell) return false;
    if (mz === "MAN" && r[C.mz] !== 1) return false;
    if (mz === "ZONE" && r[C.mz] !== 2) return false;
    return true;
  }
  function seasonIndex() { return season === "ALL" ? null : D.meta.seasons.indexOf(+season); }
  function sumRows(rows) {
    const a = { tgt: 0, rec: 0, yds: 0, td: 0, epa: 0, air: 0, croe: 0, cn: 0, yacoe: 0, yn: 0, fd: 0 };
    rows.forEach((r) => { a.tgt += r[C.tgt]; a.rec += r[C.rec]; a.yds += r[C.yds]; a.td += r[C.td]; a.epa += r[C.epa]; a.air += r[C.air]; a.croe += r[C.croe]; a.cn += r[C.croe_n]; a.yacoe += r[C.yacoe]; a.yn += r[C.yacoe_n]; a.fd += r[C.fd]; });
    return { tepa: a.epa, tgt: a.tgt, rec: a.rec, yds: a.yds, td: a.td, epa: a.tgt ? a.epa / a.tgt : 0, adot: a.tgt ? a.air / a.tgt : 0, croe: a.cn ? a.croe / a.cn : 0, yacoe: a.yn ? a.yacoe / a.yn : null, fd: a.tgt ? a.fd / a.tgt : 0, ypt: a.tgt ? a.yds / a.tgt : 0, catch: a.tgt ? a.rec / a.tgt : 0 };
  }

  const COLS = [
    { k: "tgt", l: "Targets", f: (v) => v },
    { k: "catch", l: "Catch %", f: (v) => Math.round(v * 100) + "%", heat: true },
    { k: "croe", l: "CROE", f: (v) => sg(v * 100, 1) + "%", heat: true, tip: "Catch rate over expected" },
    { k: "adot", l: "Air yds / tgt", f: (v) => v.toFixed(1) },
    { k: "yacoe", l: "YAC over exp", f: (v) => (v == null ? "\u2013" : sg(v, 1)), heat: true },
    { k: "ypt", l: "Yds / tgt", f: (v) => v.toFixed(1), heat: true },
    { k: "fd", l: "1st down %", f: (v) => Math.round(v * 100) + "%", heat: true },
    { k: "td", l: "TD", f: (v) => v },
    { k: "epa", l: "EPA / tgt", f: (v) => sg(v, 2), heat: true },
    { k: "tepa", l: "Total EPA", f: (v) => sg(v, 1), heat: true, main: true, tip: "EPA added on all his targets on this route" },
  ];

  function buildControls() {
    const tg = (id, items, cur) => { $(id).innerHTML = items.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join(""); };
    tg("#season", [["ALL", "2023 to 2025"], ["2025", "2025"], ["2024", "2024"], ["2023", "2023"]], season);
    tg("#pos", [["WR", "WR"], ["TE", "TE"], ["RB", "RB"], ["ALL", "All"]], pos);
    tg("#mz", [["ALL", "All coverage"], ["MAN", "Man"], ["ZONE", "Zone"]], mz);
    buildShellChips();
    const on = (id, fn) => $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; document.querySelectorAll(id + " button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); fn(b.dataset.v); });
    on("#season", (v) => { season = v; minT = null; renderAll(); });
    on("#pos", (v) => { pos = v; minT = null; renderAll(); });
    on("#mz", (v) => { mz = v; if (shell !== "ALL" && (v === "ALL" || SHELL[shell].mz !== (v === "MAN" ? 1 : 2))) shell = "ALL"; buildShellChips(); minT = null; renderAll(); redrawStatic(true); play(); });
    $("#mint").addEventListener("change", (e) => { minT = +e.target.value; renderTable(); });
    $("#chips").innerHTML = ORDER.map((k) => `<button type="button" data-r="${k}">${ROUTES[k].label}</button>`).join("");
    $("#chips").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      F.hint.style.display = "none"; lastStart = [wrX, 0]; lastInside = wrX < MID ? 1 : -1;
      $("#match-note").textContent = "Picked from the list"; setRoute(b.dataset.r); redrawStatic(); play();
    });
  }
  function buildShellChips() {
    const list = SHELL_ORDER.filter((k) => mz === "ALL" || SHELL[k].mz === (mz === "MAN" ? 1 : 2));
    $("#shells").innerHTML = `<button type="button" data-v="ALL" aria-pressed="${shell === "ALL"}">Any shell</button>` + list.map((k) => `<button type="button" data-v="${k}" aria-pressed="${shell === k}">${SHELL[k].label}</button>`).join("");
    $("#shells").onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return; shell = b.dataset.v;
      if (shell !== "ALL") { mz = SHELL[shell].mz === 1 ? "MAN" : "ZONE"; document.querySelectorAll("#mz button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.v === mz))); }
      buildShellChips(); minT = null; renderAll(); redrawStatic(true); play();
    };
  }
  function setRoute(r) {
    route = r; minT = null;
    $("#route-name").textContent = ROUTES[r].label;
    document.querySelectorAll("#chips button").forEach((b) => b.classList.toggle("on", b.dataset.r === r));
    renderTable(); renderGrid();
  }
  function covLabel() { const c = coverage(); return c === "ALL" ? "all coverage" : c === "MAN" ? "man" : c === "ZONE" ? "zone" : SHELL[c].label; }

  function renderTable() {
    const ri = D.meta.routes.indexOf(route);
    const rows = D.rows.filter((r) => r[C.route] === ri && passes(r));
    const L = sumRows(rows);
    $("#league").innerHTML = [["Targets", L.tgt.toLocaleString()], ["Catch %", Math.round(L.catch * 100) + "%"], ["Air yds / tgt", L.adot.toFixed(1)], ["Yds / tgt", L.ypt.toFixed(1)], ["EPA / tgt", sg(L.epa, 2)]]
      .map(([l, v]) => `<div><b>${v}</b><span>${l}</span></div>`).join("") + `<p class="lg-note">Everyone running this route against ${covLabel()}</p>`;
    // per player
    const by = new Map(); rows.forEach((r) => { const k = r[C.p]; if (!by.has(k)) by.set(k, []); by.get(k).push(r); });
    const si = seasonIndex();
    let list = [...by.entries()].map(([p, rs]) => {
      const P = D.players[p]; const a = sumRows(rs);
      const team = si == null ? (P[2].filter(Boolean).slice(-1)[0] || "") : P[2][si];
      return { name: P[0], pos: P[1], team, ...a };
    }).filter((r) => pos === "ALL" || r.pos === pos);
    const base = season === "ALL" ? 8 : 4;
    const opts = [Math.max(2, Math.round(base / 2)), base, base * 2, base * 3, base * 5];
    const count = (m) => list.filter((r) => r.tgt >= m).length;
    if (minT == null || !opts.includes(minT)) minT = opts.slice().reverse().find((m) => count(m) >= 20) || opts.slice().reverse().find((m) => count(m) >= 8) || opts[0];
    $("#mint").innerHTML = opts.map((v) => `<option value="${v}"${v === minT ? " selected" : ""}>${v}+</option>`).join("");
    list = list.filter((r) => r.tgt >= minT);
    const stats = {};
    COLS.filter((c) => c.heat).forEach((c) => { const v = list.map((r) => r[c.k]).filter((x) => x != null); const m = v.reduce((a, b) => a + b, 0) / (v.length || 1); const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length || 1)) || 1; stats[c.k] = { m, sd }; });
    const val = (r) => (r[sortKey] == null ? -1e9 : r[sortKey]);
    list.sort((a, b) => sortDir * (val(a) - val(b)) || b.tgt - a.tgt);
    const rk = new Map(list.slice().sort((a, b) => b.tepa - a.tepa).map((r, i) => [r.name + r.team, i + 1]));
    $("#rtab thead").innerHTML = `<tr><th class="l">Rk</th><th class="l">Receiver</th>` + COLS.map((c) => `<th${c.main ? ' class="main"' : ""}><button type="button" class="sortb${sortKey === c.k ? " on" : ""}" data-k="${c.k}"${c.tip ? ` title="${c.tip}"` : ""}>${c.l}${sortKey === c.k ? (sortDir < 0 ? " \u2193" : " \u2191") : ""}</button></th>`).join("") + `</tr>`;
    $("#rtab tbody").innerHTML = list.length ? list.map((r) => `<tr><td class="l rk">${rk.get(r.name + r.team)}</td><td class="l nm">${esc(r.name)} <span>${esc(r.team)}${pos === "ALL" ? " " + esc(r.pos) : ""}</span></td>` + COLS.map((c) => {
      const v = r[c.k]; if (!c.heat || v == null) return `<td>${c.f(v)}</td>`;
      const z = (v - stats[c.k].m) / stats[c.k].sd, t = Math.min(Math.abs(z) / 2.2, 1) ** 1.15 * (c.main ? 0.85 : 0.6);
      return `<td class="h${c.main ? " main" : ""}"><span style="background:${mix(NEUTRAL, z >= 0 ? POS : NEG, t)}">${c.f(v)}</span></td>`;
    }).join("") + `</tr>`).join("") : `<tr><td class="l" colspan="12">Nobody with ${minT}+ targets here. Try a lower minimum, all three seasons, or a broader coverage.</td></tr>`;
    $("#rtab thead").querySelectorAll(".sortb").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.k; if (sortKey === k) sortDir = -sortDir; else { sortKey = k; sortDir = -1; } renderTable(); }));
    $("#rnote").textContent = `${list.length} ${pos === "ALL" ? "players" : pos + "s"} with ${minT}+ targets on ${ROUTES[route].label.toLowerCase()} routes against ${covLabel()}. Rank is by total EPA on these targets.`;
  }

  // ---------- Route by coverage grid ----------
  const GCOLS = [["MAN", "Man"], ["ZONE", "Zone"], ...SHELL_ORDER.map((k) => [k, SHELL[k].label])];
  let gsel = null;
  function cellRows(ri, ck) {
    const si = seasonIndex();
    return D.rows.filter((r) => r[C.route] === ri && (si == null || r[C.season] === si) &&
      (ck === "MAN" ? r[C.mz] === 1 : ck === "ZONE" ? r[C.mz] === 2 : D.meta.shells[r[C.shell]] === ck) &&
      (pos === "ALL" || D.players[r[C.p]][1] === pos));
  }
  function renderGrid() {
    const cells = ORDER.map((rk) => GCOLS.map(([ck]) => sumRows(cellRows(D.meta.routes.indexOf(rk), ck))));
    const all = cells.flat().filter((c) => c.tgt >= 30).map((c) => c.epa);
    const m = all.reduce((a, b) => a + b, 0) / all.length, sd = Math.sqrt(all.reduce((a, b) => a + (b - m) ** 2, 0) / all.length) || 1;
    $("#grid").innerHTML = `<table class="cgrid2"><thead><tr><th class="l">Route</th>${GCOLS.map(([, l], j) => `<th${j === 2 ? ' class="gap"' : ""}>${l}</th>`).join("")}</tr></thead><tbody>` +
      ORDER.map((rk, i) => `<tr${rk === route ? ' class="cur"' : ""}><td class="l">${ROUTES[rk].label}</td>` + GCOLS.map(([ck], j) => {
        const c = cells[i][j];
        if (c.tgt < 15) return `<td class="na${j === 2 ? " gap" : ""}" data-r="${rk}" data-c="${ck}"><span>\u2013</span></td>`;
        const z = (c.epa - m) / sd, t = Math.min(Math.abs(z) / 2.2, 1) ** 1.1 * 0.8;
        const on = gsel && gsel[0] === rk && gsel[1] === ck;
        return `<td class="${j === 2 ? "gap" : ""}${on ? " on" : ""}" data-r="${rk}" data-c="${ck}"><span style="background:${mix(NEUTRAL, z >= 0 ? POS : NEG, t)}">${sg(c.epa, 2)}<small>${c.tgt}</small></span></td>`;
      }).join("") + `</tr>`).join("") + `</tbody></table>`;
    $("#grid").querySelectorAll("td[data-r]").forEach((td) => td.addEventListener("click", () => { gsel = [td.dataset.r, td.dataset.c]; renderGrid(); renderArt(); }));
    if (!gsel) { gsel = [route, "COVER_3"]; renderArt(); }
  }
  let A = null;
  function renderArt() {
    const [rk, ck] = gsel;
    A = makeField($("#art"), { maxW: 380, small: true });
    const x = WID * 0.18;
    const note = drawDefense(A, ck, x);
    drawRoute(A, rk, [x, 0], 1, "gpath solid");
    animatePlay(A, rk, [x, 0], 1, true);
    const c = sumRows(cellRows(D.meta.routes.indexOf(rk), ck)), base = sumRows(cellRows(D.meta.routes.indexOf(rk), "MAN").concat(cellRows(D.meta.routes.indexOf(rk), "ZONE")));
    const lab = ck === "MAN" ? "man" : ck === "ZONE" ? "zone" : SHELL[ck].label;
    $("#art-title").textContent = `${ROUTES[rk].label} against ${lab}`;
    $("#art-stats").innerHTML = c.tgt < 15 ? `<p>Too few targets to say much (${c.tgt}).</p>` :
      `<div><b>${sg(c.epa, 2)}</b><span>EPA per target (${sg(c.epa - base.epa, 2)} vs this route overall)</span></div>` +
      `<div><b>${Math.round(c.catch * 100)}%</b><span>catch rate (${Math.round(base.catch * 100)}% overall)</span></div>` +
      `<div><b>${c.ypt.toFixed(1)}</b><span>yards per target (${base.ypt.toFixed(1)} overall)</span></div>` +
      `<div><b>${c.tgt.toLocaleString()}</b><span>targets</span></div>`;
    $("#art-note").textContent = ck === "MAN" ? "Man: a corner follows the receiver." : ck === "ZONE" ? "Zone: defenders cover areas and pass receivers off." : note;
    $("#art-go").onclick = () => {
      shell = ck === "MAN" || ck === "ZONE" ? "ALL" : ck; mz = ck === "MAN" || (SHELL[ck] && SHELL[ck].mz === 1) ? "MAN" : "ZONE";
      document.querySelectorAll("#mz button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === mz)));
      buildShellChips(); lastStart = [wrX, 0]; lastInside = wrX < MID ? 1 : -1; setRoute(rk); redrawStatic(); play();
      $("#field").scrollIntoView({ behavior: "smooth", block: "start" });
    };
  }

  function renderAll() { renderTable(); renderGrid(); }

  fetch("/data/routes2.json").then((r) => r.json()).then((d) => {
    D = d; d.meta.cols.forEach((c, i) => (C[c === "p" ? "p" : c] = i)); C.croe_n = d.meta.cols.indexOf("croe_n"); C.yacoe_n = d.meta.cols.indexOf("yacoe_n");
    $("#m-tgt").textContent = d.rows.reduce((s, r) => s + r[C.tgt], 0).toLocaleString();
    buildControls(); buildField(); setRoute("SLANT");
    $("#replay").addEventListener("click", play);
    let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { buildField(); renderArt(); }, 200); });
  });
})();
