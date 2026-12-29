// Landing page background: a slow rotation of classic pass concepts, each against the coverage it was built to beat.
// Coordinates are yards: x = downfield from the line of scrimmage, y = across from one sideline.
(function () {
  "use strict";
  const cv = document.getElementById("play");
  if (!cv) return;
  const ctx = cv.getContext("2d");
  const cap = document.getElementById("hero-cap");
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const BLUE = "59,147,230", ORANGE = "228,111,58", INK = "236,234,228";
  const WID = 53.3, MID = WID / 2, SLOW = 1.35;
  const SNAP = 1.3, YAC_T = 1.05, HOLD = 2.4, FADE = 1.0;

  // ---------- The plays ----------
  // off: offense skill players (first one is the target). def: defenders; `cover: i` follows offense player i in man.
  const QB = { p: [-5, MID], wp: [[-7.5, MID]], v: 3.2, qb: true };
  const PLAYS = [
    {
      name: "Levels against Cover 2",
      throwAfter: 1.75, flight: 0.72, xcatch: 0.71, yac: [6.5, 2.2],
      off: [
        { p: [0, 5], wp: [[12, 5], [12, 30]], v: 8.2 },
        { p: [0, 13], wp: [[5, 13], [5.5, 40]], v: 7.6 },
        { p: [0, 40], wp: [[24, 36.5]], v: 8 },
        { p: [0, 48.3], wp: [[30, 48.3]], v: 8.6 },
        { p: [-5.5, 29.4], wp: [[-4.5, 34], [0.5, 41]], v: 6.2 },
      ],
      def: [
        { p: [4.5, 4.2], wp: [[6, 7.5], [6.5, 9]], v: 4 },
        { p: [4.5, 49], wp: [[6, 46], [11, 46.5]], v: 4.5 },
        { p: [12.5, 15], wp: [[19, 13]], v: 5.5, chase: 1 },
        { p: [12.5, 38.5], wp: [[20.5, 38.5], [23, 37.5]], v: 6 },
        { p: [5, 18.5], wp: [[9.5, 15.5]], v: 4.5, chase: 0.8 },
        { p: [5.5, MID], wp: [[10.5, MID - 1]], v: 4.6, chase: 0.6 },
        { p: [5, 35], wp: [[8.5, 37]], v: 4.4 },
      ],
      zones: [[11, 34, 0, MID], [11, 34, MID, WID], [0, 9.5, 0, 12], [0, 9.5, WID - 12, WID], [3, 12, 12, 21.5], [3, 12, 21.5, 31.8], [3, 12, 31.8, 41.3]],
    },
    {
      name: "Mesh against Cover 1",
      throwAfter: 1.75, flight: 0.5, xcatch: 0.78, yac: [4.5, 7],
      off: [
        { p: [0, 13], wp: [[1.5, 15], [8, 25], [8.3, 47]], v: 8 },     // high crosser, the target
        { p: [0, 40], wp: [[1.5, 38.5], [5, 28], [5, 6]], v: 7.8 },     // shallow cross the other way
        { p: [0, 5], wp: [[27, 5]], v: 8.6 },
        { p: [0, 48.3], wp: [[11, 48], [21, 42]], v: 8.2 },
        { p: [-5.5, 29.4], wp: [[-3.5, 31], [3, 27.5]], v: 6 },
      ],
      def: [
        { p: [1.2, 13], cover: 0, lag: 0.48, off: [0.3, 0], chase: 1 },    // gets caught in the mesh
        { p: [1.5, 40.5], cover: 1, lag: 0.22, off: [0.5, 0] },
        { p: [1, 5], cover: 2, lag: 0.15, off: [0.6, -0.4] },
        { p: [1, 48.3], cover: 3, lag: 0.18, off: [0.5, 0.5] },
        { p: [5, 31], cover: 4, lag: 0.3, off: [0.8, 0] },
        { p: [14, MID], wp: [[16, MID]], v: 3, chase: 0.9 },              // deep middle
        { p: [8, MID - 3], wp: [[8.5, MID + 1]], v: 3, chase: 0.7 },      // robber
      ],
      zones: [[12, 34, MID - 14, MID + 14], [3, 13, MID - 9, MID + 9]],
    },
    {
      name: "Four verticals against Cover 3",
      throwAfter: 1.95, flight: 0.8, xcatch: 0.58, yac: [2.5, 0.5],
      off: [
        { p: [0, 14], wp: [[3, 15], [27, 16]], v: 8.4 },               // seam, the target
        { p: [0, 40], wp: [[3, 39], [27, 38]], v: 8.4 },
        { p: [0, 5], wp: [[28, 5.5]], v: 8.6 },
        { p: [0, 48.3], wp: [[28, 47.8]], v: 8.6 },
        { p: [-5.5, 29.4], wp: [[-3.5, 24], [2, 21]], v: 5.8 },
      ],
      def: [
        { p: [7, 5], wp: [[19, 7.5]], v: 5.6, chase: 0.7 },
        { p: [7, 48.3], wp: [[19, 46]], v: 5.6 },
        { p: [13, MID], wp: [[18, MID], [22, 33]], v: 5.2 },            // pulled by the other seam
        { p: [8, 40], wp: [[10, 44]], v: 4 },
        { p: [4.5, 11], wp: [[9, 9]], v: 4 },
        { p: [5, 20], wp: [[10, 18.5]], v: 4.4, chase: 0.8 },
        { p: [5, 33], wp: [[10, 34.5]], v: 4.4 },
      ],
      zones: [[11, 34, 0, WID / 3], [11, 34, WID / 3, (2 * WID) / 3], [11, 34, (2 * WID) / 3, WID], [0, 10, 0, 12], [3, 12, 12, MID], [3, 12, MID, WID - 12], [0, 10, WID - 12, WID]],
    },
    {
      name: "Mills against Cover 4",
      throwAfter: 1.8, flight: 0.75, xcatch: 0.54, yac: [3.5, 2.5],
      off: [
        { p: [0, 5], wp: [[12, 5], [25, 15]], v: 8.5 },                // post, the target
        { p: [0, 13], wp: [[12, 13], [12.5, 32]], v: 8 },               // dig pulls the safety down
        { p: [0, 40], wp: [[6, 40], [5, 39.4]], v: 7 },
        { p: [0, 48.3], wp: [[29, 48.3]], v: 8.6 },
        { p: [-5.5, 29.4], wp: [[-4.5, 25]], v: 2 },
      ],
      def: [
        { p: [7, 5], wp: [[13, 5.6], [20, 9.5]], v: 6.4, chase: 1 },
        { p: [7, 48.3], wp: [[17, 47]], v: 5 },
        { p: [10, 17], wp: [[11, 17.5], [12.5, 24]], v: 5 },            // bites on the dig
        { p: [10, 36.5], wp: [[16, 37.5]], v: 4.5 },
        { p: [5, 18], wp: [[9, 16.5]], v: 4.2 },
        { p: [5, MID], wp: [[9, MID]], v: 4.2 },
        { p: [5, 35], wp: [[8, 38.5]], v: 4.2 },
      ],
      zones: [[11, 34, 0, WID / 4], [11, 34, WID / 4, MID], [11, 34, MID, (3 * WID) / 4], [11, 34, (3 * WID) / 4, WID], [3, 11, 10, 21.5], [3, 11, 21.5, 31.8], [3, 11, 31.8, 43.3]],
    },
  ];
  const OL = [-4.4, -2.2, 0, 2.2, 4.4].map((d) => ({ p: [-1, MID + d], wp: [[-2.4, MID + d]], v: 1.6 }));
  const DL = [-4.6, -1.6, 1.6, 4.6].map((d) => ({ p: [1, MID + d], wp: [[-1.6, MID + d * 0.8]], v: 2.2 }));

  // ---------- Motion ----------
  function along(m, t) {
    if (t <= 0) return m.p.slice();
    const ACC = 0.32, d = t < ACC ? (m.v * t * t) / (2 * ACC) : m.v * (t - ACC / 2);
    const pts = [m.p, ...m.wp]; let left = d;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (left <= L) return [a[0] + ((b[0] - a[0]) * left) / L, a[1] + ((b[1] - a[1]) * left) / L];
      left -= L;
    }
    return pts[pts.length - 1].slice();
  }
  const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

  let P, THROW, CATCH, TACKLE, CYCLE, catchPt, yacEnd, throwFrom, leadPt;
  function setPlay(i) {
    P = PLAYS[i];
    THROW = SNAP + P.throwAfter; CATCH = THROW + P.flight; TACKLE = CATCH + YAC_T; CYCLE = TACKLE + HOLD + FADE;
    catchPt = along(P.off[0], CATCH - SNAP);
    yacEnd = [catchPt[0] + P.yac[0], catchPt[1] + P.yac[1]];
    throwFrom = along(QB, THROW - SNAP);
    const nx = along(P.off[0], CATCH - SNAP + 0.08);
    leadPt = [catchPt[0] + (nx[0] - catchPt[0]) * 2, catchPt[1] + (nx[1] - catchPt[1]) * 2];
    if (cap) { cap.classList.add("swap"); setTimeout(() => { cap.textContent = P.name; cap.classList.remove("swap"); }, 250); }
  }
  const eff = (t) => (t < TACKLE ? t : TACKLE + 0.35 * (1 - Math.exp(-(t - TACKLE) / 0.35)));
  function xPos(t) {
    const te = eff(t);
    if (te < CATCH) return along(P.off[0], te - SNAP);
    const u = Math.min(1, (te - CATCH) / (TACKLE - CATCH + 0.35)), k = 1 - (1 - u) * (1 - u);
    return [catchPt[0] + (yacEnd[0] - catchPt[0]) * k, catchPt[1] + (yacEnd[1] - catchPt[1]) * k];
  }
  const offAt = (i, t) => (i === 0 ? xPos(t) : along(P.off[i], eff(t) - SNAP));
  function scripted(d, t) {
    const te = eff(t);
    if (d.cover == null) return along(d, te - SNAP);
    const ts = te - SNAP; if (ts <= 0) return d.p.slice();
    const f = offAt(d.cover, Math.max(SNAP, t - d.lag)), k = ease(ts / 0.5);
    const tgt = [f[0] + d.off[0], f[1] + d.off[1]];
    return [d.p[0] + (tgt[0] - d.p[0]) * k, d.p[1] + (tgt[1] - d.p[1]) * k];
  }
  function ballAt(t) {
    const u = Math.max(0, Math.min(1, (t - THROW) / (CATCH - THROW))), k = u * (2 - u) * 0.3 + u * 0.7;
    return [throwFrom[0] + (leadPt[0] - throwFrom[0]) * k, throwFrom[1] + (leadPt[1] - throwFrom[1]) * k];
  }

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

  // ---------- Simulation ----------
  let sim;
  function reset() { sim = { def: P.def.map((d) => ({ ...d, q: d.p.slice() })), trails: new Map() }; }
  function trail(key, pt) {
    let a = sim.trails.get(key); if (!a) { a = []; sim.trails.set(key, a); }
    const l = a[a.length - 1]; if (!l || Math.hypot(l[0] - pt[0], l[1] - pt[1]) > 0.18) a.push(pt.slice());
  }
  function step(t, dt) {
    const te = eff(t);
    sim.def.forEach((d, i) => {
      if (d.chase && te > CATCH - 0.15) {
        const xp = xPos(t), dx = xp[0] - d.q[0], dy = xp[1] - d.q[1], m = Math.hypot(dx, dy);
        const stop = 0.9 + i * 0.12, sp = 8 * d.chase * (t < TACKLE ? 1 : Math.exp(-(t - TACKLE) / 0.3));
        if (m > stop) { const st = Math.min(m - stop, sp * dt); d.q[0] += (dx / m) * st; d.q[1] += (dy / m) * st; }
      } else d.q = scripted(d, t);
      if (t > SNAP) trail("d" + i, d.q);
    });
    if (t > SNAP) {
      P.off.forEach((o, i) => trail("o" + i, offAt(i, t)));
      if (te > THROW && te <= CATCH + 0.02) trail("ball", ballAt(te));
    }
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
  function field() {
    for (let x = -15; x <= 70; x += 5) if (x) line([[x, 0], [x, WID]], rgba(INK, 0.045), 1);
    line([[-15, 0], [70, 0]], rgba(INK, 0.06), 1); line([[-15, WID], [70, WID]], rgba(INK, 0.06), 1);
    for (let x = -14; x <= 70; x++) [23.6, 29.7].forEach((y) => line([[x, y - 0.35], [x, y + 0.35]], rgba(INK, 0.05), 1));
    line([[0, 0], [0, WID]], rgba(BLUE, 0.45), 1.5);
  }
  function zones(t, alpha) {
    const za = Math.min(1, t / 0.9) * 0.13 * alpha;
    P.zones.forEach(([x0, x1, y0, y1]) => {
      const a = map(x0, y0), b = map(x1, y1), x = Math.min(a[0], b[0]) + 2, y = Math.min(a[1], b[1]) + 2, w = Math.abs(b[0] - a[0]) - 4, h = Math.abs(b[1] - a[1]) - 4;
      ctx.setLineDash([3, 4]); ctx.strokeStyle = rgba(INK, za); ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
    });
  }
  function readout(t, alpha) {
    if (t < THROW) return;
    const [cx, cy] = map(catchPt[0], catchPt[1]);
    const fill = Math.min(1, (t - THROW) / (CATCH - THROW)) * P.xcatch;
    const R = Math.max(15, S * 1.5), caught = t >= CATCH;
    const pulse = caught ? Math.max(0, 1 - (t - CATCH) / 0.6) : 0;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.strokeStyle = rgba(INK, 0.12 * alpha); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fill); ctx.strokeStyle = rgba(BLUE, 0.95 * alpha); ctx.lineWidth = 2.5; ctx.lineCap = "round"; ctx.stroke();
    if (pulse > 0) { ctx.beginPath(); ctx.arc(cx, cy, R + (1 - pulse) * 16, 0, Math.PI * 2); ctx.strokeStyle = rgba(BLUE, 0.5 * pulse * alpha); ctx.lineWidth = 1.5; ctx.stroke(); }
    const flip = cx > W * 0.72;
    ctx.textAlign = flip ? "right" : "left";
    const low = catchPt[0] < 10;
    const tx = flip ? cx - R - 12 : cx + R + 12, ly = low ? cy - R - 38 : cy + 2;
    ctx.fillStyle = rgba(INK, 0.55 * alpha); ctx.font = "400 12px Archivo, system-ui, sans-serif";
    ctx.fillText(caught ? "Caught" : "Catch probability", tx, ly - 18);
    ctx.fillStyle = rgba(INK, 0.95 * alpha); ctx.font = "300 26px Archivo, system-ui, sans-serif";
    ctx.fillText(Math.round((caught ? P.xcatch : fill) * 100) + "%", tx, ly + 10);
    if (t > TACKLE) {
      const a2 = Math.min(1, (t - TACKLE) / 0.5) * alpha;
      ctx.fillStyle = rgba(INK, 0.55 * a2); ctx.font = "400 12px Archivo, system-ui, sans-serif";
      ctx.fillText(`Gain of ${Math.round(xPos(t)[0])}`, tx, ly + 30);
    }
  }
  function render(t) {
    ctx.clearRect(0, 0, W, H);
    const alpha = t > TACKLE + HOLD ? Math.max(0, 1 - (t - TACKLE - HOLD) / FADE) : Math.min(1, t / 0.5);
    field();
    zones(t, alpha);
    const te = eff(t);
    sim.trails.forEach((pts, k) => {
      if (k === "o0") line(pts, rgba(BLUE, 0.9 * alpha), 2.2);
      else if (k === "ball") line(pts, rgba(INK, 0.6 * alpha), 1.2, [2, 5]);
      else if (k[0] === "o") line(pts, rgba(INK, 0.34 * alpha), 1.2);
      else line(pts, rgba(ORANGE, 0.22 * alpha), 1);
    });
    if (t < SNAP) P.off.forEach((o, i) => line([o.p, ...o.wp], rgba(i === 0 ? BLUE : INK, 0.12 * alpha * Math.min(1, t / 0.8)), 1, [2, 5]));
    OL.forEach((o) => dot(along(o, te - SNAP), 3.6, rgba(INK, 0.28 * alpha)));
    DL.forEach((o) => dot(along(o, te - SNAP), 3.6, null, rgba(ORANGE, 0.35 * alpha), 1.2));
    sim.def.forEach((d) => dot(d.q, 5, "#16181b", rgba(ORANGE, 0.85 * alpha), 1.6));
    dot(along(QB, te - SNAP), 4.2, rgba(INK, 0.7 * alpha));
    P.off.forEach((o, i) => { if (i) dot(offAt(i, t), 4.6, rgba(INK, 0.8 * alpha)); });
    readout(t, alpha);
    dot(xPos(t), 6, rgba(BLUE, alpha), rgba(INK, alpha), 1.8);
    if (te > THROW && te < CATCH) dot(ballAt(te), 3.2, rgba(INK, alpha));
  }

  // ---------- Loop ----------
  let idx = 0, t0 = null, last = null, visible = true;
  function frame(now) {
    if (t0 == null) { t0 = now; last = now; reset(); }
    let t = (now - t0) / 1000 / SLOW;
    const dt = Math.min(0.05, (now - last) / 1000) / SLOW; last = now;
    if (t > CYCLE) { idx = (idx + 1) % PLAYS.length; setPlay(idx); reset(); t0 = now; t = 0; }
    step(t, dt); render(t);
    if (visible) requestAnimationFrame(frame);
  }
  function staticFrame() {
    reset();
    for (let t = 0; t <= TACKLE + 0.6; t += 1 / 60) step(t, 1 / 60);
    render(TACKLE + 0.6);
  }
  idx = Math.max(0, Math.min(PLAYS.length - 1, +(new URLSearchParams(location.search).get("play") || 0)));
  layout(); setPlay(idx); reset();
  addEventListener("resize", () => { layout(); if (REDUCED) staticFrame(); });
  if (REDUCED) { (document.fonts ? document.fonts.ready : Promise.resolve()).then(staticFrame); return; }
  document.addEventListener("visibilitychange", () => {
    const v = !document.hidden;
    if (v && !visible) { visible = true; t0 = null; requestAnimationFrame(frame); } else visible = v;
  });
  requestAnimationFrame(frame);
})();

// Headline: "Between" and "Inside" each get struck through on a slow loop; "behind the numbers" is the answer.
(function () {
  const box = document.getElementById("swap"), w = document.getElementById("swap-w");
  if (!box || !w || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const WORDS = ["Between", "Outside"];
  let i = 0;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function loop() {
    for (;;) {
      await wait(2600);
      box.classList.add("struck");
      await wait(1900);
      w.classList.add("gone");
      await wait(650);
      i = (i + 1) % WORDS.length;
      box.classList.add("reset"); box.classList.remove("struck");
      w.classList.remove("gone"); w.classList.add("enter");
      w.textContent = WORDS[i];
      void w.offsetWidth;
      box.classList.remove("reset");
      w.classList.remove("enter");
    }
  }
  loop();
})();
