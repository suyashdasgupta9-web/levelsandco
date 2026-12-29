// Landing page background: the Levels concept against Cover 2, on a slow loop.
// Coordinates are yards: x = downfield from the line of scrimmage, y = across from the top sideline.
(function () {
  "use strict";
  const cv = document.getElementById("play");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const BLUE = "59,147,230", ORANGE = "228,111,58", INK = "236,234,228";
  const WID = 53.3, MID = WID / 2, SLOW = 1.35;

  // Timeline in play seconds
  const SNAP = 1.3, THROW = SNAP + 1.75, CATCH = THROW + 0.72, TACKLE = CATCH + 1.05, HOLD = 2.6, FADE = 1.0;
  const CYCLE = TACKLE + HOLD + FADE;
  const XCATCH = 0.71;

  // Offense: [label, start, waypoints, speed, role]
  const OFF = [
    { id: "X", p: [0, 5], wp: [[12, 5], [12, 30]], v: 8.2, target: true },
    { id: "H", p: [0, 13], wp: [[5, 13], [5.5, 40]], v: 7.6 },
    { id: "Y", p: [0, 40], wp: [[24, 36.5]], v: 8 },
    { id: "Z", p: [0, 48.3], wp: [[30, 48.3]], v: 8.6 },
    { id: "RB", p: [-5.5, 29.4], wp: [[-4.5, 34], [0.5, 41]], v: 6.2 },
    { id: "QB", p: [-5, MID], wp: [[-7.5, MID]], v: 3.2, qb: true },
  ];
  const OL = [-4.4, -2.2, 0, 2.2, 4.4].map((d) => ({ p: [-1, MID + d], wp: [[-2.4, MID + d]], v: 1.6, line: true }));
  const DEF = [
    { p: [4.5, 4.2], wp: [[6, 7.5], [6.5, 9]], v: 4 },             // top corner squats in the flat
    { p: [4.5, 49], wp: [[6, 46], [11, 46.5]], v: 4.5 },          // bottom corner sinks under the go
    { p: [12.5, 15], wp: [[19, 13]], v: 5.5, chase: 1 },          // top safety, deep half
    { p: [12.5, 38.5], wp: [[20.5, 38.5], [23, 37.5]], v: 6 },    // bottom safety carries the seam
    { p: [5, 18.5], wp: [[9.5, 15.5]], v: 4.5, chase: 0.8 },      // hook
    { p: [5.5, MID], wp: [[10.5, MID - 1]], v: 4.6, chase: 0.6 },  // middle
    { p: [5, 35], wp: [[8.5, 37]], v: 4.4 },                      // hook, sinks under the shallow
  ];
  const DL = [-4.6, -1.6, 1.6, 4.6].map((d) => ({ p: [1, MID + d], wp: [[-1.6, MID + d * 0.8]], v: 2.2, line: true }));
  const ZONES = [
    [11, 34, 0, MID], [11, 34, MID, WID],   // deep halves
    [0, 9.5, 0, 12], [0, 9.5, WID - 12, WID], // flats
    [3, 12, 12, 21.5], [3, 12, 21.5, 31.8], [3, 12, 31.8, 41.3], // hooks and middle
  ];

  // Position along a waypoint path at play time t (from the snap), with a short burst to top speed
  function along(m, t) {
    if (t <= 0) return m.p.slice();
    const ACC = 0.32, d = t < ACC ? (m.v * t * t) / (2 * ACC) : m.v * (t - ACC / 2);
    let pts = [m.p, ...m.wp], left = d;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (left <= L) return [a[0] + ((b[0] - a[0]) * left) / L, a[1] + ((b[1] - a[1]) * left) / L];
      left -= L;
    }
    return pts[pts.length - 1].slice();
  }
  // After the tackle, everyone eases to a stop
  const eff = (t) => (t < TACKLE ? t : TACKLE + 0.35 * (1 - Math.exp(-(t - TACKLE) / 0.35)));

  const X = OFF[0];
  const catchPt = along(X, CATCH - SNAP);
  const yacEnd = [catchPt[0] + 6.5, catchPt[1] + 2.2];
  function xPos(t) {
    const te = eff(t);
    if (te < CATCH) return along(X, te - SNAP);
    const u = Math.min(1, (te - CATCH) / (TACKLE - CATCH + 0.35)), k = 1 - (1 - u) * (1 - u);
    return [catchPt[0] + (yacEnd[0] - catchPt[0]) * k, catchPt[1] + (yacEnd[1] - catchPt[1]) * k];
  }
  const qbAt = (t) => along(OFF[5], t - SNAP);
  const throwFrom = qbAt(THROW);
  const leadPt = [catchPt[0] + 0.4, catchPt[1] + 0.6];

  // ---------- Layout ----------
  let W = 0, H = 0, dpr = 1, S = 1, map;
  function layout() {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = Math.min((W * 0.96) / WID, H / 35);
    const los = Math.min(H - 9 * S, H * (W < 700 ? 0.5 : 0.8)), left = (W - WID * S) / 2;
    map = (x, y) => [left + (WID - y) * S, los - x * S];
  }

  // ---------- Simulation state ----------
  let sim;
  function reset() {
    sim = {
      def: DEF.map((d) => ({ ...d, q: d.p.slice() })),
      trails: new Map(),
    };
  }
  function trail(key, pt) {
    let a = sim.trails.get(key); if (!a) { a = []; sim.trails.set(key, a); }
    const l = a[a.length - 1]; if (!l || Math.hypot(l[0] - pt[0], l[1] - pt[1]) > 0.18) a.push(pt.slice());
  }
  function step(t, dt) {
    const te = eff(t);
    sim.def.forEach((d, i) => {
      const scripted = along(d, te - SNAP);
      if (d.chase && te > CATCH - 0.15) {
        const xp = xPos(t), dx = xp[0] - d.q[0], dy = xp[1] - d.q[1], m = Math.hypot(dx, dy);
        const stop = 0.9 + i * 0.25, sp = 8 * d.chase * (t < TACKLE ? 1 : Math.exp(-(t - TACKLE) / 0.3));
        if (m > stop) { const st = Math.min(m - stop, sp * dt); d.q[0] += (dx / m) * st; d.q[1] += (dy / m) * st; }
      } else d.q = scripted;
      if (t > SNAP) trail("d" + i, d.q);
    });
    if (t > SNAP) {
      OFF.forEach((o, i) => { if (!o.qb) trail("o" + i, i === 0 ? xPos(t) : along(o, te - SNAP)); });
      if (te > THROW && te <= CATCH + 0.02) trail("ball", ballAt(te));
    }
  }
  function ballAt(t) {
    const u = Math.max(0, Math.min(1, (t - THROW) / (CATCH - THROW))), k = u * (2 - u) * 0.3 + u * 0.7;
    return [throwFrom[0] + (leadPt[0] - throwFrom[0]) * k, throwFrom[1] + (leadPt[1] - throwFrom[1]) * k];
  }

  // ---------- Drawing ----------
  const rgba = (c, a) => `rgba(${c},${a})`;
  function line(pts, color, w, dash) {
    if (pts.length < 2) return;
    ctx.beginPath(); pts.forEach((p, i) => { const [a, b] = map(p[0], p[1]); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); });
    ctx.setLineDash(dash || []); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke(); ctx.setLineDash([]);
  }
  function dot(p, r, fill, stroke, sw) {
    const [a, b] = map(p[0], p[1]);
    ctx.beginPath(); ctx.arc(a, b, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw || 1.5; ctx.stroke(); }
  }
  function field(alpha) {
    for (let x = -15; x <= 70; x += 5) line([[x, 0], [x, WID]], rgba(INK, (x === 0 ? 0 : 0.045) * alpha), 1);
    line([[-15, 0], [70, 0]], rgba(INK, 0.06 * alpha), 1); line([[-15, WID], [70, WID]], rgba(INK, 0.06 * alpha), 1);
    for (let x = -14; x <= 70; x++) [23.6, 29.7].forEach((y) => line([[x, y - 0.35], [x, y + 0.35]], rgba(INK, 0.05 * alpha), 1));
    line([[0, 0], [0, WID]], rgba(BLUE, 0.45 * alpha), 1.5);
  }
  function zones(t, alpha) {
    const za = Math.min(1, t / 0.9) * 0.08 * alpha;
    ZONES.forEach(([x0, x1, y0, y1]) => {
      const a = map(x0, y0), b = map(x1, y1), x = Math.min(a[0], b[0]) + 2, y = Math.min(a[1], b[1]) + 2, w = Math.abs(b[0] - a[0]) - 4, h = Math.abs(b[1] - a[1]) - 4;
      ctx.setLineDash([3, 4]); ctx.strokeStyle = rgba(INK, za * 1.6); ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
    });
  }
  function readout(t, alpha) {
    if (t < THROW) return;
    const [cx, cy] = map(catchPt[0], catchPt[1]);
    const fill = Math.min(1, (t - THROW) / (CATCH - THROW)) * XCATCH;
    const R = Math.max(15, S * 1.5);
    const caught = t >= CATCH;
    const pulse = caught ? Math.max(0, 1 - (t - CATCH) / 0.6) : 0;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.strokeStyle = rgba(INK, 0.12 * alpha); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fill); ctx.strokeStyle = rgba(BLUE, 0.95 * alpha); ctx.lineWidth = 2.5; ctx.lineCap = "round"; ctx.stroke();
    if (pulse > 0) { ctx.beginPath(); ctx.arc(cx, cy, R + (1 - pulse) * 16, 0, Math.PI * 2); ctx.strokeStyle = rgba(BLUE, 0.5 * pulse * alpha); ctx.lineWidth = 1.5; ctx.stroke(); }
    const flip = cx > W * 0.72;
    ctx.textAlign = flip ? "right" : "left";
    const tx = flip ? cx - R - 12 : cx + R + 12, ly = cy + 2;
    ctx.fillStyle = rgba(INK, 0.55 * alpha); ctx.font = "400 12px Archivo, system-ui, sans-serif";
    ctx.fillText(caught ? "Caught" : "Catch probability", tx, ly - 18);
    ctx.fillStyle = rgba(INK, 0.95 * alpha); ctx.font = "300 26px Archivo, system-ui, sans-serif";
    const shown = caught ? XCATCH : fill;
    ctx.fillText(Math.round(shown * 100) + "%", tx, ly + 10);
    if (t > TACKLE) {
      const a2 = Math.min(1, (t - TACKLE) / 0.5) * alpha, yds = Math.round(xPos(t)[0]);
      ctx.fillStyle = rgba(INK, 0.55 * a2); ctx.font = "400 12px Archivo, system-ui, sans-serif";
      ctx.fillText(`Gain of ${yds}`, tx, ly + 30);
    }
  }
  function render(t) {
    ctx.clearRect(0, 0, W, H);
    const alpha = t > TACKLE + HOLD ? Math.max(0, 1 - (t - TACKLE - HOLD) / FADE) : Math.min(1, t / 0.5);
    field(1);
    zones(t, alpha);
    const te = eff(t);
    // trails
    sim.trails.forEach((pts, k) => {
      if (k === "o0") line(pts, rgba(BLUE, 0.9 * alpha), 2.2);
      else if (k === "ball") line(pts, rgba(INK, 0.6 * alpha), 1.2, [2, 5]);
      else if (k[0] === "o") line(pts, rgba(INK, 0.34 * alpha), 1.2);
      else line(pts, rgba(ORANGE, 0.22 * alpha), 1);
    });
    // pre-snap route preview, very faint
    if (t < SNAP) OFF.forEach((o, i) => { if (!o.qb) line([o.p, ...o.wp], rgba(i === 0 ? BLUE : INK, 0.12 * alpha * Math.min(1, t / 0.8)), 1, [2, 5]); });
    // lines
    OL.forEach((o) => dot(along(o, te - SNAP), 3.6, rgba(INK, 0.28 * alpha)));
    DL.forEach((o) => dot(along(o, te - SNAP), 3.6, null, rgba(ORANGE, 0.35 * alpha), 1.2));
    // skill players
    sim.def.forEach((d) => dot(d.q, 5, "#16181b", rgba(ORANGE, 0.85 * alpha), 1.6));
    OFF.forEach((o, i) => {
      if (i === 0) return;
      dot(along(o, te - SNAP), o.qb ? 4.2 : 4.6, rgba(INK, (o.qb ? 0.7 : 0.8) * alpha));
    });
    readout(t, alpha);
    dot(xPos(t), 6, rgba(BLUE, alpha), rgba(INK, alpha), 1.8);
    // ball
    if (te > THROW && te < CATCH) { dot(ballAt(te), 3.2, rgba(INK, alpha)); }
  }

  // ---------- Loop ----------
  let t0 = null, last = null, visible = true;
  function frame(now) {
    if (t0 == null) { t0 = now; last = now; reset(); }
    let t = ((now - t0) / 1000) / SLOW;
    const dt = Math.min(0.05, (now - last) / 1000) / SLOW; last = now;
    if (t > CYCLE) { t0 = now; t = 0; reset(); }
    step(t, dt); render(t);
    if (visible) requestAnimationFrame(frame);
  }
  function staticFrame() {
    reset();
    for (let t = 0; t <= TACKLE + 0.6; t += 1 / 60) step(t, 1 / 60);
    render(TACKLE + 0.6);
  }
  layout();
  addEventListener("resize", () => { layout(); if (REDUCED) staticFrame(); });
  if (REDUCED) { (document.fonts ? document.fonts.ready : Promise.resolve()).then(staticFrame); return; }
  document.addEventListener("visibilitychange", () => {
    const v = !document.hidden;
    if (v && !visible) { visible = true; t0 = null; requestAnimationFrame(frame); } else visible = v;
  });
  requestAnimationFrame(frame);
})();
