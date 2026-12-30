(function () {
  "use strict";
  const { el, $, load, reduce, POS } = window.QS;
  const F = ["first", "later", "chk", "sd", "off", "scr", "adot", "sack"];
  const FL = { first: "Trusts the first read", later: "Works the progression", chk: "Takes the checkdown", sd: "Makes plays after the play breaks", off: "Leaves the pocket", scr: "Runs when it's there", adot: "Throws deep", sack: "Holds the ball for something big" };
  const LIKE = {
    first: ["trust what you see first and throw it on time", "rarely settle for the first look"],
    later: ["work through your reads until something comes open", "decide fast and move on"],
    chk: ["take the checkdown and live for the next play", "rarely dump it off"],
    sd: ["keep plays alive after they break down", "keep it on schedule"],
    off: ["get out of the pocket to make throws", "stay in the pocket"],
    scr: ["use your legs when the defense gives you room", "keep the ball in the air"],
    adot: ["push the ball downfield", "live in the quick game"],
    sack: ["hang in for the big play even if it costs a sack", "get rid of it before the rush gets home"],
  };
  let pool = [], mu = {}, sd = {};
  function prep(all) {
    pool = [];
    all.forEach((d) => d.rows.forEach((r) => {
      const R = r.reads, S = r.script; const n = Object.values(R).reduce((a, o) => a + (o.n || 0), 0);
      const adot = Object.values(R).reduce((a, o) => a + (o.n || 0) * (o.adot || 0), 0) / n;
      const sack = ["pkt", "oop", "scr"].reduce((a, k) => a + (S[k].n || 0) * (S[k].sack || 0), 0) / r.db;
      pool.push({ name: r.name, team: r.team, season: d.meta.season, id: r.id, v: { first: R["1"].share, later: R["2"].share, chk: R.CHK.share, sd: R.SD.share, off: S.off.share, scr: S.scr.share, adot, sack } });
    }));
    F.forEach((f) => { const xs = pool.map((p) => p.v[f]); const m = xs.reduce((a, b) => a + b, 0) / xs.length; mu[f] = m; sd[f] = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); });
    pool.forEach((p) => { p.z = {}; F.forEach((f) => { p.z[f] = (p.v[f] - mu[f]) / sd[f]; }); });
  }
  // ---------------- Play engine ----------------
  // Field: x in yards across (0 = middle), y in yards downfield (0 = line of scrimmage).
  const PX = 10, CX = 270, LOSY = 455, SLOW = 1.4;
  const sx = (x) => CX + x * PX, sy = (y) => LOSY - y * PX;
  const SPEED = 7.2;
  // A route is a start point and a list of points; receivers run it at SPEED yards per second.
  function posOn(pts, d) {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; const L = Math.hypot(x1 - x0, y1 - y0);
      if (d <= L) return [x0 + ((x1 - x0) * d) / L, y0 + ((y1 - y0) * d) / L];
      d -= L;
    }
    return pts[pts.length - 1].slice();
  }
  const lerpK = (keys, t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [t0, v0] = keys[i - 1], [t1, v1] = keys[i]; return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0); } return keys[keys.length - 1][1]; };
  // gap: yards of separation over time [[t, yards]]. dir: which side the defender trails on.
  const R = (id, read, pts, gap, opts = {}) => ({ id, read, pts, gap, depth: opts.depth != null ? opts.depth : Math.max(...pts.map((p) => p[1])), yac: opts.yac || 3, delay: opts.delay || 0, dir: opts.dir || [0, 1] });
  const RUSH4 = [[-6, 1], [-2, 1], [2, 1], [6, 1]];
  const PLAYS = [
    { title: "Third and 6", sub: "They're in Cover 3. Your first read is the slant.", need: 6, coverage: "Cover 3", sack: 3.4,
      zones: [{ d: "M-26.6 14 L-9 14 L-9 40 L-26.6 40 Z", l: "Deep third" }, { d: "M-9 14 L9 14 L9 40 L-9 40 Z", l: "Deep middle" }, { d: "M9 14 L26.6 14 L26.6 40 L9 40 Z", l: "Deep third" }, { d: "M-26.6 0 L-14 0 L-14 12 L-26.6 12 Z", l: "Flat" }, { d: "M-14 0 L-1 0 L-1 12 L-14 12 Z", l: "Hook" }, { d: "M1 0 L14 0 L14 12 L1 12 Z", l: "Hook" }, { d: "M14 0 L26.6 0 L26.6 12 L14 12 Z", l: "Flat" }],
      recv: [R("X", 1, [[-20, 0], [-20, 4], [-11, 9], [-3, 12]], [[0, 4], [1.0, 3.6], [1.9, 3.0], [2.6, 1.2]], { depth: 7, yac: 5 }),
        R("H", 2, [[12, 0], [12, 9], [11, 7.5]], [[0, 3], [1.4, 1.6], [2.0, 3.4], [3.2, 3.6]], { depth: 8, yac: 2 }),
        R("Z", 3, [[21, 0], [21, 30]], [[0, 2.2], [1.5, 1.6], [3, 1.2]], { depth: 22, yac: 6 }),
        R("RB", "C", [[2, -6], [8, -3], [15, -1]], [[0, 6], [3, 5]], { depth: 0, yac: 3 })],
      zoneD: [[-17, 13], [0, 16], [17, 13]] },
    { title: "Zero blitz", sub: "Six are coming and nobody is deep. Find the hot throw, or buy time.", need: 8, sack: 1.9, rush: [[-8, 1], [-5, 1], [-2, 1], [2, 1], [5, 1], [8, 1]], escape: [{ k: "Slide left", to: [-7, -6], plus: 1.0 }],
      recv: [R("H", 1, [[10, 0], [10, 5], [15, 5]], [[0, 3.4], [1.3, 3], [1.8, 1.2]], { depth: 5, yac: 6 }),
        R("Z", 2, [[20, 0], [20, 12], [8, 12]], [[0, 1], [1.8, 2.8], [2.6, 3.2], [3.2, 1.6]], { depth: 12, yac: 4 }),
        R("X", 3, [[-20, 0], [-20, 30]], [[0, 1], [2.2, 1.4], [2.6, 3.6], [3.6, 4]], { depth: 30, yac: 10 })] },
    { title: "The edge caves", sub: "Your right tackle is about to get beaten.", need: 7, sack: 3.6, edge: 1.7, escape: [{ k: "Step up", to: [0, -2.5], plus: 0.7 }, { k: "Roll left", to: [-11, -5], plus: 1.5, lane: 7 }],
      recv: [R("X", 1, [[-20, 0], [-20, 14], [-21.5, 12]], [[0, 2], [1.8, 2.2], [2.2, 3.4], [3, 2]], { depth: 12, yac: 1 }),
        R("Z", 2, [[20, 0], [20, 12], [10, 24]], [[0, 2], [2.4, 3.2], [3.1, 1.8]], { depth: 22, yac: 8 }),
        R("TE", 3, [[4, 0], [4, 4], [-12, 5]], [[0, 2], [1.5, 3.4], [2.6, 2.6]], { depth: 5, yac: 4 }),
        R("RB", "C", [[-3, -6], [-9, -2]], [[0, 6]], { depth: -1, yac: 3 })] },
    { title: "Two-high shell", sub: "Second and 10. Both safeties are deep and the corners squat.", need: 10, sack: 3.7, escape: [{ k: "Escape right", to: [10, -5], plus: 1.2, lane: 6 }],
      recv: [R("Z", 1, [[20, 0], [20, 10], [25, 10]], [[0, 2], [1.6, 1.5], [2.4, 1.3]], { depth: 10, yac: 1 }),
        R("H", 2, [[10, 0], [10, 13], [-4, 13]], [[0, 1.6], [2.0, 2.2], [2.4, 3.6], [3.3, 2]], { depth: 13, yac: 5 }),
        R("X", 3, [[-20, 0], [-20, 30]], [[0, 1.4], [3.5, 1.2]], { depth: 28, yac: 6 }),
        R("RB", "C", [[3, -6], [3, 3]], [[0, 2], [1.6, 4], [3, 3]], { depth: 3, yac: 3 })],
      zoneD: [[-12, 18], [12, 18]] },
    { title: "First and goal from the 12", sub: "Red zone. The end zone starts at the 12-yard line.", need: 12, goal: 12, sack: 3.8, lane: { t: 2.5, yards: 12, early: 3 },
      recv: [R("X", 1, [[-20, 0], [-18, 13]], [[0, 1.4], [1.6, 2], [2.4, 1.8]], { depth: 12, yac: 0 }),
        R("H", 2, [[10, 0], [10, 6]], [[0, 2], [1.0, 3.4], [2.2, 1.6]], { depth: 6, yac: 1 }),
        R("TE", 3, [[5, 0], [5, 6], [14, 12]], [[0, 1.5], [2.3, 3.2], [3.1, 2]], { depth: 12, yac: 0 }),
        R("RB", "C", [[-2, -6], [-12, -3]], [[0, 6]], { depth: -2, yac: 4 })] },
    { title: "Play-action shot", sub: "You fake the handoff first. The backside end is unblocked.", need: 1, pa: 0.8, sack: 2.8, escape: [{ k: "Escape right", to: [9, -6], plus: 1.3, lane: 9 }],
      recv: [R("Z", 1, [[20, 0], [20, 12], [7, 30]], [[0, 1.5], [2.3, 2.2], [2.6, 3.8], [3.6, 3]], { depth: 30, yac: 6 }),
        R("TE", 2, [[-4, 0], [-8, 3], [-18, 5]], [[0, 2], [1.2, 4], [3, 3]], { depth: 5, yac: 5 })], blindside: true },
    { title: "Third and 12, down 4, 0:41 left", sub: "You need 12 to keep the drive alive.", need: 12, sack: 3.5, lane: { t: 2.6, yards: 11, early: 4 }, escape: [{ k: "Climb the pocket", to: [0, -2.5], plus: 0.8 }],
      recv: [R("X", 1, [[-20, 0], [-20, 13], [-25, 13]], [[0, 1.4], [2.0, 1.6], [2.6, 2.4]], { depth: 13, yac: 1 }),
        R("H", 2, [[-10, 0], [-10, 24]], [[0, 1.6], [2.0, 3.2], [2.8, 2.2]], { depth: 22, yac: 6 }),
        R("Z", 3, [[20, 0], [18, 10], [0, 18]], [[0, 1.6], [2.8, 3.2], [3.5, 2.6]], { depth: 17, yac: 4 }),
        R("RB", "C", [[2, -6], [4, 1]], [[0, 2], [1.4, 4.5]], { depth: 1, yac: 3 })] },
  ];
  let seed = 11; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

  let P = null, st = null, raf = 0, played = [];
  const svgP = () => $("#pl-svg");
  function recvPos(r, t) { return posOn(r.pts, Math.max(0, t - r.delay) * SPEED); }
  function defPos(r, t) { const [x, y] = recvPos(r, t); const g = lerpK(r.gap, t); const ahead = recvPos(r, t + 0.15); const dx = ahead[0] - x, dy = ahead[1] - y; const L = Math.hypot(dx, dy) || 1; return [x + (dy / L) * 0.4 * g + (dx / L) * -0.2 * g, y + g * 0.9 + (dy / L) * 0.3 * g]; }
  const qbStart = [0, -5];

  function drawField(Sv, goal) {
    Sv.innerHTML = "";
    el("rect", { x: 0, y: 0, width: 540, height: 560, class: "zn-turf" }, Sv);
    if (goal) el("rect", { x: 0, y: 0, width: 540, height: sy(goal), fill: "rgba(59,147,230,0.08)" }, Sv);
    for (let yd = -10; yd <= 45; yd += 5) { const y = sy(yd); if (y < 0 || y > 560) continue; el("line", { x1: 0, x2: 540, y1: y, y2: y, class: yd === 0 ? "zn-los" : "zn-yard" }, Sv); }
    if (goal) { el("line", { x1: 0, x2: 540, y1: sy(goal), y2: sy(goal), stroke: "#3b93e6", "stroke-width": 2 }, Sv); const t = el("text", { x: 12, y: sy(goal) - 8, class: "qs-axl" }, Sv); t.textContent = "Goal line"; }
  }
  function setup(i) {
    P = PLAYS[i]; cancelAnimationFrame(raf);
    const Sv = svgP(); drawField(Sv, P.goal);
    if (P.need && !P.goal) { const y = sy(P.need); el("line", { x1: 0, x2: 540, y1: y, y2: y, stroke: "#e6b43a", "stroke-width": 1.5, "stroke-dasharray": "6 5", opacity: 0.8 }, Sv); const t = el("text", { x: 528, y: y + 14, class: "qs-axl", "text-anchor": "end", fill: "#e6b43a" }, Sv); t.textContent = "First down"; }
    // Coverage, shown on the first play only.
    if (P.coverage) { const g = el("g", { opacity: 0.9 }, Sv); P.zones.forEach((z) => { const d = z.d.replace(/(-?\d+(\.\d+)?) (-?\d+(\.\d+)?)/g, (_, a, __, b) => `${sx(+a)} ${sy(+b)}`); el("path", { d, fill: z.l.startsWith("Deep") ? "rgba(228,111,58,0.10)" : "rgba(228,111,58,0.06)", stroke: "rgba(228,111,58,0.35)", "stroke-dasharray": "4 4" }, g); const nums = z.d.match(/-?\d+(\.\d+)?/g).map(Number); const cx = (nums[0] + nums[2]) / 2, cy = z.l.startsWith("Deep") ? (nums[1] + nums[5]) / 2 : nums[5] - 1.6; const tt = el("text", { x: sx(cx), y: sy(cy), class: "qs-axl", "text-anchor": "middle", fill: "#e46f3a" }, g); tt.textContent = z.l; }); const c = el("text", { x: 270, y: 26, class: "qs-lab", "text-anchor": "middle", fill: "#e46f3a" }, Sv); c.textContent = P.coverage; }
    // Play art: routes as dashed arrows with the progression number.
    const art = el("g", { class: "pl-art" }, Sv);
    P.recv.forEach((r) => {
      const d = r.pts.map((p, j) => `${j ? "L" : "M"}${sx(p[0])} ${sy(p[1])}`).join("");
      el("path", { d, fill: "none", stroke: r.read === "C" ? "#8a9099" : "#3b93e6", "stroke-width": 2, "stroke-dasharray": "5 5", opacity: 0.85, "marker-end": "url(#arrow)" }, art);
    });
    const defs = el("defs", {}, Sv); const mk = el("marker", { id: "arrow", viewBox: "0 0 10 10", refX: 6, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, defs); el("path", { d: "M0 0L10 5L0 10z", fill: "#8a9099" }, mk);
    // Line.
    for (let k = -2; k <= 2; k++) el("rect", { x: sx(k * 2.2) - 8, y: sy(-1) - 6, width: 16, height: 12, rx: 3, class: "qs-ol" }, Sv);
    st = { t: 0, phase: "pre", qb: qbStart.slice(), qbFrom: null, qbTo: null, moveT: 0, sackT: P.sack, escaped: false, lane: null, nodes: {} };
    // Rushers.
    st.rush = (P.rush || RUSH4).map(([x, y]) => ({ x0: x, y0: y, n: el("circle", { r: 7, class: "qs-rush" }, Sv) }));
    if (P.edge) st.rush[st.rush.length - 1].edge = true;
    if (P.blindside) st.rush.push({ x0: -14, y0: 1, blind: true, n: el("circle", { r: 7, class: "qs-rush" }, Sv) });
    // Defenders and receivers.
    st.defs = P.recv.map((r) => ({ r, n: el("path", { d: "", class: "qs-defd", stroke: "#9aa0a8", "stroke-width": 2 }, Sv) }));
    st.zd = (P.zoneD || []).map(([x, y]) => ({ x, y, n: el("path", { d: "", class: "qs-defd", stroke: "#9aa0a8", "stroke-width": 2 }, Sv) }));
    st.recv = P.recv.map((r) => {
      const g = el("g", { class: "pl-rec", tabindex: 0, role: "button", "aria-label": `Throw to ${r.id}` }, Sv);
      el("circle", { r: 24, fill: "transparent" }, g);
      const ring = el("circle", { r: 13, fill: "none", stroke: "#3b93e6", "stroke-width": 2.5, opacity: 0 }, g);
      el("circle", { r: 9, fill: r.read === "C" ? "#8a9099" : "#3b93e6" }, g);
      const lab = el("text", { y: 4, "text-anchor": "middle", class: "pl-num" }, g); lab.textContent = r.read === "C" ? "C" : r.read;
      const nm = el("text", { y: 24, "text-anchor": "middle", class: "qs-axl" }, g); nm.textContent = r.id;
      const go = (e) => { e.preventDefault(); throwTo(r); };
      g.addEventListener("click", go); g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") go(e); });
      return { r, g, ring };
    });
    st.qbN = el("circle", { r: 10, class: "zn-qb" }, Sv); st.ball = el("circle", { r: 4, fill: "#eceae4", opacity: 0 }, Sv);
    render();
    $("#pl-title").textContent = `Play ${i + 1} of ${PLAYS.length}: ${P.title}`; $("#pl-sub").textContent = P.sub;
    $("#pl-prog").innerHTML = PLAYS.map((_, j) => `<i class="${j < i ? "done" : j === i ? "now" : ""}"></i>`).join("");
    $("#pl-result").hidden = true; $("#pl-snap").hidden = false; $("#pl-clock b").style.width = "0%";
    $("#pl-btns").innerHTML = "";
    $("#pl-help").textContent = i === 0 ? "Numbers are your progression: 1 is the first read, then 2 and 3, and C is the checkdown. Snap the ball, then click a receiver to throw to him. Glowing rings mean he's open. Hold it too long and you'll be sacked." : "No coverage call this time. Read it after the snap.";
  }
  function startPlay() {
    $("#pl-snap").hidden = true; st.phase = "live"; st.t0 = performance.now();
    if (P.coverage) svgP().querySelectorAll("path[stroke-dasharray='4 4']").forEach((n) => (n.style.opacity = 0.35));
    svgP().querySelector(".pl-art").style.opacity = 0.25;
    const b = $("#pl-btns");
    b.innerHTML = (P.escape || []).map((e, j) => `<button type="button" class="zn-btn" data-e="${j}">${e.k}</button>`).join("") + (P.lane ? `<button type="button" class="zn-btn" data-run="1">Run</button>` : "") + `<button type="button" class="zn-btn" data-away="1">Throw it away</button>`;
    b.querySelectorAll("[data-e]").forEach((x) => x.addEventListener("click", () => escape(P.escape[+x.dataset.e], x)));
    b.querySelectorAll("[data-run]").forEach((x) => x.addEventListener("click", () => scramble()));
    b.querySelector("[data-away]").addEventListener("click", () => finish({ kind: "away", t: st.t }));
    raf = requestAnimationFrame(tick);
  }
  function escape(e, btn) {
    if (st.phase !== "live" || st.escaped) return;
    st.escaped = e; st.qbFrom = st.qb.slice(); st.qbTo = e.to; st.moveT = st.t; st.sackT += e.plus;
    $("#pl-btns").querySelectorAll("[data-e]").forEach((x) => (x.disabled = true));
    if (e.lane && !P.lane) { const r = document.createElement("button"); r.type = "button"; r.className = "zn-btn"; r.textContent = "Run"; r.addEventListener("click", scramble); $("#pl-btns").prepend(r); }
    btn.classList.add("on");
  }
  function scramble() {
    if (st.phase !== "live") return;
    let yards;
    if (st.escaped && st.escaped.lane) yards = st.escaped.lane; else if (P.lane) yards = st.t >= P.lane.t ? P.lane.yards : P.lane.early; else yards = 2;
    finish({ kind: "run", t: st.t, yards });
  }
  function throwTo(r) {
    if (st.phase !== "live") return;
    if (P.pa && st.t < P.pa) { flash("Still carrying out the fake"); return; }
    const from = st.qb.slice(), at = recvPos(r, st.t + 0.5); const flight = 0.2 + Math.hypot(at[0] - from[0], at[1] - from[1]) / 22;
    const arr = st.t + flight; const gap = lerpK(r.gap, arr);
    let res;
    if (gap >= 2.6) res = "catch"; else if (gap >= 1.5) res = rnd() < 0.55 ? "catch" : r.depth >= 12 && rnd() < 0.3 ? "int" : "inc"; else res = r.depth >= 10 && rnd() < 0.6 ? "int" : "inc";
    st.phase = "ball"; st.throwT = st.t; st.ballFrom = from; st.ballR = r; st.flight = flight; st.res = res; st.gapAt = gap;
  }
  function flash(t) { const h = $("#pl-help"); const old = h.textContent; h.textContent = t; setTimeout(() => (h.textContent = old), 900); }
  function finish(o) {
    st.phase = "done"; cancelAnimationFrame(raf);
    const read = o.r ? o.r.read : null;
    let yards = 0, line;
    if (o.kind === "sack") { yards = -7; line = "Sacked. Loss of 7."; }
    else if (o.kind === "away") { line = "Thrown away. Live to play another down."; }
    else if (o.kind === "run") { yards = o.yards; line = `You take off for ${yards} yards.`; }
    else if (o.res === "catch") { yards = Math.max(o.r.depth, 0) + (st.gapAt >= 2.6 ? o.r.yac : 1); if (o.r.depth < 0) yards = o.r.depth + o.r.yac; line = `Complete to ${o.r.id} for ${yards} yards.`; }
    else if (o.res === "int") line = `Intercepted. The defender undercut ${o.r.id}.`;
    else line = `Incomplete to ${o.r.id}.`;
    const td = P.goal ? yards >= P.goal : (P.title === "Play-action shot" && o.res === "catch" && o.r.depth >= 25);
    const conv = !td && P.need && yards >= P.need && o.kind !== "sack";
    if (td) line += " Touchdown."; else if (conv) line += " First down."; else if (P.need && o.kind !== "sack" && o.res !== "int" && o.kind !== "away" && yards > 0 && yards < P.need) line += ` ${P.need - yards} short.`;
    played.push({ play: P.title, kind: o.kind, read, t: o.t, depth: o.r ? o.r.depth : null, yards, res: o.res, td, conv, escaped: !!st.escaped, line });
    $("#pl-result").hidden = false; $("#pl-line").textContent = line;
    $("#pl-next").textContent = played.length < PLAYS.length ? "Next play" : "See who you play like";
    $("#pl-btns").querySelectorAll("button").forEach((x) => (x.disabled = true));
  }
  function render() {
    const t = st.t; const Sv = svgP();
    // QB movement.
    if (st.qbTo) { const f = Math.min(1, (t - st.moveT) / 0.55); st.qb = [st.qbFrom[0] + (st.qbTo[0] - st.qbFrom[0]) * f, st.qbFrom[1] + (st.qbTo[1] - st.qbFrom[1]) * f]; }
    st.qbN.setAttribute("cx", sx(st.qb[0])); st.qbN.setAttribute("cy", sy(st.qb[1]));
    st.recv.forEach((o) => { const [x, y] = recvPos(o.r, t); o.g.setAttribute("transform", `translate(${sx(x)} ${sy(y)})`); const g = lerpK(o.r.gap, t); o.ring.setAttribute("opacity", st.phase === "live" ? (g >= 2.6 ? 0.95 : g >= 1.5 ? 0.25 : 0) : 0); });
    st.defs.forEach((o) => { const [x, y] = t > 0 ? defPos(o.r, t) : [o.r.pts[0][0] + 0.8, o.r.pts[0][1] + lerpK(o.r.gap, 0)]; const X = sx(x), Y = sy(y); o.n.setAttribute("d", `M${X - 6} ${Y - 6}L${X + 6} ${Y + 6}M${X + 6} ${Y - 6}L${X - 6} ${Y + 6}`); });
    st.zd.forEach((o) => { const y = o.y + Math.min(t, 2) * 1.5; const X = sx(o.x), Y = sy(y); o.n.setAttribute("d", `M${X - 6} ${Y - 6}L${X + 6} ${Y + 6}M${X + 6} ${Y - 6}L${X - 6} ${Y + 6}`); });
    // Rushers close on the QB and arrive at the sack time.
    const left = Math.max(0, st.sackT - t);
    st.rush.forEach((o, k) => {
      const arrive = o.edge ? Math.min(st.sackT, P.edge + (st.escaped ? st.escaped.plus : 0)) : o.blind ? st.sackT : st.sackT + 0.15 * (k % 2);
      const f = Math.min(1, t / Math.max(0.3, arrive)); const tgt = [st.qb[0] + (o.x0 > 0 ? 1.2 : -1.2), st.qb[1] + 0.8];
      const ease = o.blind ? Math.max(0, (f - 0.35) / 0.65) : f;
      const x = o.x0 + (tgt[0] - o.x0) * ease, y = o.y0 + (tgt[1] - o.y0) * ease;
      o.n.setAttribute("cx", sx(x)); o.n.setAttribute("cy", sy(y));
    });
    $("#pl-clock b").style.width = `${Math.min(100, (t / st.sackT) * 100)}%`;
    $("#pl-clock").classList.toggle("hot", left < 0.8 && st.phase === "live");
    // Edge pressure arrives early unless he moved.
    if (st.phase === "live" && P.edge && !st.escaped && t >= P.edge + 0.25) finish({ kind: "sack", t });
    if (st.phase === "live" && t >= st.sackT) finish({ kind: "sack", t });
    // Ball in the air.
    if (st.phase === "ball") {
      const f = Math.min(1, (t - st.throwT) / st.flight); const to = recvPos(st.ballR, st.throwT + st.flight);
      const x = st.ballFrom[0] + (to[0] - st.ballFrom[0]) * f, y = st.ballFrom[1] + (to[1] - st.ballFrom[1]) * f;
      st.ball.setAttribute("opacity", 1); st.ball.setAttribute("cx", sx(x)); st.ball.setAttribute("cy", sy(y) - Math.sin(Math.PI * f) * Math.min(40, st.flight * 30)); st.ball.setAttribute("r", 4 + Math.sin(Math.PI * f) * 2);
      if (f >= 1) finish({ kind: "throw", t: st.throwT, r: st.ballR, res: st.res });
    }
    void Sv;
  }
  function tick(now) {
    st.t = (now - st.t0) / 1000 / SLOW;
    render();
    if (st.phase === "live" || st.phase === "ball") raf = requestAnimationFrame(tick);
  }
  // Each play nudges the style profile, in the same units as the quarterback data (z-scores).
  function nudges(p) {
    const n = {};
    const add = (k, v) => { n[k] = (n[k] || 0) + v; };
    if (p.kind === "throw") {
      if (p.escaped) { add("sd", 1.3); add("off", 1.0); }
      else if (p.read === 1) { add("first", 1.3); add("later", -0.4); }
      else if (p.read === "C") { add("chk", 1.4); add("first", -0.3); }
      else { add("later", 1.3); add("first", -0.5); }
      add("adot", Math.max(-1.4, Math.min(1.6, (p.depth - 9) / 6)));
      if (p.t < 1.4) add("sack", -0.6); else if (p.t > 2.8) add("sack", 0.5);
    } else if (p.kind === "run") { add("scr", 1.6); add("off", 0.9); }
    else if (p.kind === "away") { add("sack", -1.2); if (p.escaped) add("off", 0.6); }
    else if (p.kind === "sack") { add("sack", 1.5); }
    return n;
  }
  function profile() {
    const sum = {}, cnt = {};
    played.forEach((p) => { const t = nudges(p); for (const f in t) { sum[f] = (sum[f] || 0) + t[f]; cnt[f] = (cnt[f] || 0) + 1; } });
    const z = {}, w = {}; F.forEach((f) => { z[f] = cnt[f] ? Math.max(-2.2, Math.min(2.2, sum[f] / Math.sqrt(cnt[f]))) : 0; w[f] = 0.4 + (cnt[f] || 0); });
    return { z, w };
  }
  function rank(me) {
    return pool.map((p) => { let d = 0, W = 0; F.forEach((f) => { d += me.w[f] * (p.z[f] - me.z[f]) ** 2; W += me.w[f]; }); return { p, d: Math.sqrt(d / W) }; }).sort((a, b) => a.d - b.d);
  }
  const match = (d) => Math.round(100 * Math.exp(-(d * d) / 2));

  function reveal() {
    $("#wq-play").hidden = true; $("#wq-result").hidden = false;
    const me = profile(), R = rank(me);
    // Best season per quarterback, so the top three are three different players.
    const seen = new Set(), top = []; R.forEach((x) => { if (!seen.has(x.p.id) && top.length < 3) { seen.add(x.p.id); top.push(x); } });
    const best = top[0];
    drawMap(me, R, top);
    setTimeout(() => {
      // Why: the features where you and he lean the same way, most strongly.
      const why = F.map((f) => ({ f, s: me.z[f] * best.p.z[f], sg: Math.sign(best.p.z[f]) })).filter((x) => x.s > 0.15).sort((a, b) => b.s - a.s).slice(0, 2)
        .map((x) => LIKE[x.f][x.sg > 0 ? 0 : 1]);
      const line = why.length ? `Like him, you ${why.join(" and ")}.` : "You two land in the same part of the map without sharing one standout habit.";
      $("#wq-who").innerHTML = `<p class="wq-n">You play like</p><h2>${best.p.name}</h2><p class="wq-team">${best.p.team}, ${best.p.season} season, ${match(best.d)}% match</p><p class="wq-why">${line}</p>
        <p class="wq-also">Also close: ${top.slice(1).map((t) => `${t.p.name} (${t.p.season}, ${match(t.d)}%)`).join(" and ")}.</p>
        <div class="wq-links"><a href="/reads/?qb=${best.p.id}&season=${best.p.season}">His reads</a><a href="/offscript/?qb=${best.p.id}&season=${best.p.season}">His off-script play</a><a href="/blitz/?qb=${best.p.id}&season=${best.p.season}">Against the blitz</a><a href="/quarterbacks/">His PVA</a></div>`;
      $("#wq-who").classList.add("in");
      drawBars(me, best.p);
      const att = played.filter((p) => p.kind === "throw"), cmp = att.filter((p) => p.res === "catch");
      const yds = played.reduce((a, p) => a + (p.kind !== "away" ? p.yards : 0), 0);
      $("#wq-recap").innerHTML = `<h3>Your seven plays</h3><p class="wq-key" style="margin-bottom:8px">${cmp.length} of ${att.length} passing, ${yds} total yards, ${(() => { const n = played.filter((p) => p.td).length; return n + (n === 1 ? " touchdown" : " touchdowns"); })()}, ${(() => { const n = played.filter((p) => p.res === "int").length; return n + (n === 1 ? " interception" : " interceptions"); })()}, ${(() => { const n = played.filter((p) => p.kind === "sack").length; return n + (n === 1 ? " sack" : " sacks"); })()}</p>` + played.map((p, i) => `<div class="qs-row wq-rc"><span>${i + 1}. ${p.play}</span><b>${p.kind === "throw" ? (p.read === "C" ? "Checkdown" : p.escaped ? "Off script" : `Read ${p.read}`) : p.kind === "run" ? "Scramble" : p.kind === "sack" ? "Sack" : "Throwaway"}</b><small>${p.line}</small></div>`).join("");
    }, reduce() ? 0 : 1900);
    $("#wq-copy").onclick = () => { const t = `I play like ${best.p.name} (${best.p.season}), a ${match(best.d)}% match on Levels and Concepts. levelsandco.suyashdasgupta9.workers.dev/which-qb/`; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { $("#wq-copy").textContent = "Copied"; setTimeout(() => { $("#wq-copy").textContent = "Copy my result"; }, 1600); }).catch(() => {}); };
  }

  // The style map: across, structure to improvisation; up, short to deep.
  function axes(z) { return { x: (z.off + z.sd + z.scr) / 3 - z.first * 0.4, y: z.adot * 0.8 + z.sack * 0.2 - z.chk * 0.3 }; }
  function drawMap(me, R, top) {
    const S = $("#wq-map"); S.innerHTML = ""; const W = 620, H = 440, P = 40;
    const pts = R.map((x) => ({ ...x, a: axes(x.p.z) })); const m = axes(me.z);
    const xs = pts.map((p) => p.a.x).concat(m.x), ys = pts.map((p) => p.a.y).concat(m.y);
    const x0 = Math.min(...xs) - 0.2, x1 = Math.max(...xs) + 0.2, y0 = Math.min(...ys) - 0.2, y1 = Math.max(...ys) + 0.2;
    const X = (v) => P + ((v - x0) / (x1 - x0)) * (W - 2 * P), Y = (v) => H - P - ((v - y0) / (y1 - y0)) * (H - 2 * P);
    el("line", { x1: X(0), x2: X(0), y1: 14, y2: H - 22, class: "qs-axis" }, S); el("line", { x1: 16, x2: W - 16, y1: Y(0), y2: Y(0), class: "qs-axis" }, S);
    const lab = (x, y, t, a) => { const e = el("text", { x, y, class: "qs-quad", "text-anchor": a }, S); e.textContent = t; };
    lab(18, H - 8, "Structure", "start"); lab(W - 18, H - 8, "Improvisation", "end"); lab(X(0) + 6, 22, "Pushes it deep", "start"); lab(X(0) + 6, H - 28, "Quick and short", "start");
    const dots = pts.map((p) => { const c = el("circle", { cx: X(p.a.x), cy: Y(p.a.y), r: 4, fill: "#4a4f57" }, S); return { p, c }; });
    // Scan: light dots from farthest to nearest, then settle.
    const order = dots.slice().reverse(); const per = reduce() ? 0 : 1300 / order.length;
    order.forEach((o, i) => setTimeout(() => { o.c.setAttribute("fill", "#8a9099"); setTimeout(() => o.c.setAttribute("fill", "#3a3f46"), 160); }, i * per));
    setTimeout(() => {
      top.forEach((t, i) => {
        const o = dots.find((d) => d.p.p === t.p); if (!o) return;
        o.c.setAttribute("fill", i === 0 ? POS : "#8a9099"); o.c.setAttribute("r", i === 0 ? 8 : 6);
        const tx = el("text", { x: X(o.p.a.x) + 11, y: Y(o.p.a.y) + 4, class: "qs-dlab" + (i === 0 ? " me" : "") }, S); tx.textContent = `${t.p.name.split(" ").slice(-1)[0]} '${String(t.p.season).slice(2)}`;
      });
      const b = dots.find((d) => d.p.p === top[0].p);
      const ln = el("line", { x1: X(m.x), y1: Y(m.y), x2: X(b.p.a.x), y2: Y(b.p.a.y), stroke: "#eceae4", "stroke-width": 1.2, "stroke-dasharray": "3 4" }, S);
      const you = el("circle", { cx: X(m.x), cy: Y(m.y), r: 9, fill: "#eceae4", stroke: "#16181b", "stroke-width": 2 }, S);
      const yt = el("text", { x: X(m.x), y: Y(m.y) - 14, class: "qs-lab", "text-anchor": "middle" }, S); yt.textContent = "You";
      if (!reduce()) { you.style.transformOrigin = `${X(m.x)}px ${Y(m.y)}px`; you.animate([{ transform: "scale(0)" }, { transform: "scale(1.3)" }, { transform: "scale(1)" }], { duration: 500 }); ln.style.opacity = 0; setTimeout(() => (ln.style.opacity = 1), 300); }
    }, reduce() ? 0 : 1400);
    dots.forEach((o) => { o.c.style.cursor = "default"; o.c.addEventListener("mousemove", (e) => window.QS.tip(e, `${o.p.p.name}, ${o.p.p.season} (${match(o.p.d)}% match)`)); o.c.addEventListener("mouseleave", window.QS.untip); });
  }
  function drawBars(me, p) {
    const sc = (z) => 50 + Math.max(-2.2, Math.min(2.2, z)) / 2.2 * 46;
    $("#wq-bars").innerHTML = `<h3>You and ${p.name.split(" ").slice(-1)[0]}, habit by habit</h3><p class="wq-key"><span class="k-you"></span>You <span class="k-him"></span>${p.name} <em style="margin-left:auto;font-style:normal">Middle line is the average starter</em></p>` +
      F.map((f) => `<div class="wq-bar"><span>${FL[f]}</span><div class="wq-track"><i class="mid"></i><b class="him" style="left:${sc(p.z[f])}%"></b><b class="you" style="left:${sc(me.z[f])}%"></b></div></div>`).join("");
  }
  $("#wq-again").addEventListener("click", () => { played = []; seed = 11; $("#wq-result").hidden = true; $("#wq-who").classList.remove("in"); $("#wq-play").hidden = false; setup(0); window.scrollTo({ top: 0 }); });
  $("#pl-snap").addEventListener("click", startPlay);
  $("#pl-next").addEventListener("click", () => { if (played.length < PLAYS.length) setup(played.length); else reveal(); });
  document.addEventListener("keydown", (e) => {
    if ($("#wq-play").hidden) return;
    if (e.code === "Space" && st && st.phase === "pre") { e.preventDefault(); startPlay(); return; }
    if (st && st.phase === "live") { const k = e.key.toUpperCase(); const o = st.recv.find((x) => String(x.r.read) === k); if (o) throwTo(o.r); }
  });
  Promise.all(window.QS.SEASONS.map(load)).then((all) => { prep(all); $("#wq-start").disabled = false; $("#wq-pool").textContent = `Matched against ${pool.length} quarterback seasons from 2024 to 2026.`; });
  $("#wq-start").addEventListener("click", () => { $("#wq-intro").hidden = true; $("#wq-play").hidden = false; setup(0); });
})();
