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
  const PX = 10, CX = 270, LOSY = 470, SLOW = 1.4, SPEED = 7.2;
  const sx = (x) => CX + x * PX, sy = (y) => LOSY - y * PX;
  function posOn(pts, d) {
    for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; const L = Math.hypot(x1 - x0, y1 - y0); if (d <= L) return [x0 + ((x1 - x0) * d) / L, y0 + ((y1 - y0) * d) / L]; d -= L; }
    return pts[pts.length - 1].slice();
  }
  const R = (id, read, pts, o = {}) => ({ id, read, pts, depth: o.depth != null ? o.depth : Math.round(Math.max(...pts.map((p) => p[1]))), yac: o.yac != null ? o.yac : 3 });
  // Defenders. man: trails his receiver with a reaction lag; zone: drops to a landmark, then plays the nearest threat in it;
  // rush: goes to the quarterback; spy: mirrors the quarterback.
  const man = (pos, at, on, o = {}) => ({ pos, at, role: "man", on, lag: o.lag || 0.3, spd: o.spd || 7.0, lev: o.lev || [0, -0.6], name: o.name });
  const zone = (pos, at, drop, o = {}) => ({ pos, at, role: "zone", drop, r: o.r || 8, deep: !!o.deep, bite: o.bite, name: o.name, out: !!o.out });
  const rush = (pos, at, o = {}) => ({ pos, at, role: "rush", edge: !!o.edge, blind: !!o.blind });
  const spy = (pos, at) => ({ pos, at, role: "spy" });
  const FOUR = [rush("E", [-6.5, 1]), rush("T", [-2, 1]), rush("T", [2, 1]), rush("E", [6.5, 1])];
  const PLAYS = [
    { title: "Third and 6", sub: "They're in Cover 3: three deep, four underneath. Your first read is the slant.", need: 6, coverage: "Cover 3", sack: 3.4,
      recv: [R("X", 1, [[-20, 0], [-20, 4], [-11, 9], [-3, 12]], { depth: 7, yac: 5 }), R("H", 2, [[12, 0], [12, 9], [11, 7.5]], { depth: 8, yac: 2 }), R("Z", 3, [[21, 0], [21, 30]], { depth: 22, yac: 6 }), R("RB", "C", [[2, -6], [8, -3], [15, -1]], { depth: 0, yac: 3 })],
      def: [zone("C", [-20, 7], [-18, 17], { deep: true, r: 13, name: "Deep third" }), zone("C", [21, 7], [18, 17], { deep: true, r: 13, name: "Deep third" }), zone("S", [0, 13], [0, 19], { deep: true, r: 12, name: "Deep middle" }),
        zone("S", [12, 6], [14, 6], { r: 9, name: "Curl to flat", out: true }), zone("N", [-14, 5], [-20, 3], { r: 4.5, name: "Flat", out: true }), zone("W", [-5, 5], [-7, 8], { r: 7, name: "Hook" }), zone("M", [3, 5], [4, 8], { r: 7, name: "Hook" }), ...FOUR] },
    { title: "Zero blitz", sub: "Six are coming and there's no deep safety. Find the hot throw, or buy time.", need: 8, sack: 1.9, escape: [{ k: "Slide left", to: [-7, -6], plus: 1.0 }],
      recv: [R("H", 1, [[10, 0], [10, 5], [15, 5]], { depth: 5, yac: 6 }), R("Z", 2, [[20, 0], [20, 12], [8, 12]], { depth: 12, yac: 4 }), R("X", 3, [[-20, 0], [-20, 32]], { depth: 30, yac: 10 })],
      def: [man("C", [-20, 1.2], "X", { lag: 0.22, spd: 6.85, lev: [0.6, -0.2] }), man("C", [20, 6], "Z", { lag: 0.4, spd: 7.0, lev: [-0.5, 0.6] }), man("N", [10, 5], "H", { lag: 0.45, spd: 7.0, lev: [-0.6, 0.4] }),
        zone("S", [0, 10], [0, 9], { r: 6, name: "Robber" }), zone("S", [-8, 9], [-9, 9], { r: 6 }), rush("W", [-4, 4]), rush("M", [4, 4]), ...FOUR] },
    { title: "The edge caves", sub: "Cover 1. Your right tackle is about to get beaten off the edge.", need: 7, sack: 3.6, edge: 1.7, escape: [{ k: "Step up", to: [0, -2.5], plus: 0.7 }, { k: "Roll left", to: [-11, -5], plus: 1.5, lane: 7 }],
      recv: [R("X", 1, [[-20, 0], [-20, 14], [-21.5, 12]], { depth: 12, yac: 1 }), R("Z", 2, [[20, 0], [20, 12], [10, 24]], { depth: 22, yac: 8 }), R("TE", 3, [[4, 0], [4, 4], [-12, 5]], { depth: 5, yac: 4 }), R("RB", "C", [[-3, -6], [-9, -2]], { depth: -1, yac: 3 })],
      def: [man("C", [-20, 5], "X", { lag: 0.32, spd: 7.0, lev: [0.4, 1.2] }), man("C", [20, 5], "Z", { lag: 0.3, spd: 7.0, lev: [-0.4, 0.8] }), man("S", [5, 7], "TE", { lag: 0.38, spd: 6.9 }), man("W", [-4, 5], "RB", { lag: 0.3, spd: 6.8 }),
        zone("S", [0, 15], [0, 19], { deep: true, r: 13, name: "Deep middle" }), zone("M", [2, 5], [0, 9], { r: 7, name: "Robber" }), zone("N", [-11, 5], [-8, 8], { r: 6 }),
        rush("E", [-6.5, 1]), rush("T", [-2, 1]), rush("T", [2, 1]), rush("E", [6.5, 1], { edge: true })] },
    { title: "Two-high shell", sub: "Second and 10. Two safeties deep, corners sitting on the flats.", need: 10, sack: 3.7, escape: [{ k: "Escape right", to: [10, -5], plus: 1.2, lane: 6 }],
      recv: [R("Z", 1, [[20, 0], [20, 10], [25, 10]], { depth: 10, yac: 1 }), R("H", 2, [[10, 0], [10, 13], [-4, 13]], { depth: 13, yac: 5 }), R("X", 3, [[-20, 0], [-20, 32]], { depth: 28, yac: 6 }), R("RB", "C", [[3, -6], [3, 3]], { depth: 3, yac: 3 })],
      def: [zone("C", [20, 4], [21, 7], { r: 7, name: "Flat", out: true }), zone("C", [-20, 4], [-21, 7], { r: 7, name: "Flat", out: true }), zone("S", [12, 13], [12, 19], { deep: true, r: 14, name: "Deep half" }), zone("S", [-12, 13], [-12, 19], { deep: true, r: 14, name: "Deep half" }),
        zone("M", [0, 5], [0, 15], { r: 6, name: "Middle hole" }), zone("W", [-6, 5], [-7, 8], { r: 7, name: "Hook" }), zone("N", [7, 5], [7, 8], { r: 7, name: "Hook" }), ...FOUR] },
    { title: "First and goal from the 12", sub: "Red zone, man coverage. The end zone starts at the 12.", need: 12, goal: 12, sack: 3.8, lane: { t: 2.5, yards: 12, early: 3 },
      recv: [R("X", 1, [[-20, 0], [-18, 13]], { depth: 12, yac: 0 }), R("H", 2, [[10, 0], [10, 6]], { depth: 6, yac: 1 }), R("TE", 3, [[5, 0], [5, 6], [14, 12]], { depth: 12, yac: 0 }), R("RB", "C", [[-2, -6], [-12, -3]], { depth: -2, yac: 4 })],
      def: [man("C", [-20, 1.2], "X", { lag: 0.2, spd: 7.1, lev: [0.5, 0.4] }), man("N", [10, 4], "H", { lag: 0.38, spd: 7.0, lev: [-0.4, 0.8] }), man("S", [5, 5], "TE", { lag: 0.34, spd: 6.9, lev: [-0.6, 0.4] }), man("W", [-3, 5], "RB", { lag: 0.3, spd: 6.9 }),
        zone("S", [0, 12], [0, 13], { deep: true, r: 10, name: "Deep middle" }), zone("M", [2, 5], [0, 6], { r: 6, name: "Robber" }), spy("L", [-1, 5]), ...FOUR] },
    { title: "Play-action shot", sub: "You fake the handoff first. Watch the linebackers and safety bite. The backside end is unblocked.", need: 10, shot: true, pa: 0.8, sack: 2.8, escape: [{ k: "Escape right", to: [9, -6], plus: 1.3, lane: 9 }],
      recv: [R("Z", 1, [[20, 0], [20, 12], [7, 30]], { depth: 30, yac: 6 }), R("X", 2, [[-20, 0], [-20, 14], [-8, 14]], { depth: 14, yac: 4 }), R("TE", "C", [[-4, 0], [-8, 3], [-18, 5]], { depth: 5, yac: 5 })],
      def: [zone("C", [-20, 7], [-18, 17], { deep: true, r: 13 }), zone("C", [21, 7], [18, 17], { deep: true, r: 13 }), zone("S", [0, 12], [0, 19], { deep: true, r: 12, bite: [1, 9] }),
        zone("S", [12, 6], [14, 7], { r: 8 }), zone("N", [-13, 5], [-15, 6], { r: 7, bite: [-9, 2] }), zone("W", [-5, 5], [-8, 8], { r: 7, bite: [-4, 1.5] }), zone("M", [3, 5], [3, 8], { r: 7, bite: [2, 1.5] }),
        rush("E", [-6.5, 1], { blind: true }), rush("T", [-2, 1]), rush("T", [2, 1]), rush("E", [6.5, 1])] },
    { title: "Third and 12, down 4, 0:41 left", sub: "They rush three and drop eight. You need 12.", need: 12, sack: 3.6, lane: { t: 2.6, yards: 11, early: 4 }, escape: [{ k: "Climb the pocket", to: [0, -2.5], plus: 0.8 }],
      recv: [R("X", 1, [[-20, 0], [-20, 13], [-25, 13]], { depth: 13, yac: 1 }), R("H", 2, [[-10, 0], [-10, 24]], { depth: 22, yac: 6 }), R("Z", 3, [[20, 0], [18, 10], [0, 18]], { depth: 17, yac: 4 }), R("RB", "C", [[2, -6], [4, 1]], { depth: 1, yac: 3 })],
      def: [zone("C", [-20, 7], [-20, 15], { deep: true, r: 9, name: "Deep quarter" }), zone("S", [-7, 12], [-6, 17], { deep: true, r: 9, name: "Deep quarter" }), zone("S", [7, 12], [6, 17], { deep: true, r: 9, name: "Deep quarter" }), zone("C", [20, 7], [19, 15], { deep: true, r: 9, name: "Deep quarter" }),
        zone("N", [-12, 5], [-14, 10], { r: 7 }), zone("W", [-4, 5], [-5, 10], { r: 7 }), zone("M", [4, 5], [5, 10], { r: 7 }), zone("L", [12, 5], [13, 10], { r: 7 }), rush("E", [-5, 1]), rush("T", [0, 1]), rush("E", [5, 1])] },
  ];
  let seed = 11; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  let P = null, st = null, raf = 0, played = [];
  const svgP = () => $("#pl-svg");
  const recvPos = (r, t) => posOn(r.pts, Math.max(0, t) * SPEED);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const qbStart = [0, -5];

  function drawField(Sv, goal) {
    Sv.innerHTML = "";
    el("rect", { x: 0, y: 0, width: 540, height: 560, class: "zn-turf" }, Sv);
    if (goal) el("rect", { x: 0, y: 0, width: 540, height: sy(goal), fill: "rgba(59,147,230,0.08)" }, Sv);
    for (let yd = -8; yd <= 46; yd += 5) { const y = sy(yd); if (y < 0 || y > 560) continue; el("line", { x1: 0, x2: 540, y1: y, y2: y, class: yd === 0 ? "zn-los" : "zn-yard" }, Sv); }
    for (let yd = -8; yd <= 46; yd++) { const y = sy(yd); [sx(-4.5), sx(4.5)].forEach((x) => el("line", { x1: x - 3, x2: x + 3, y1: y, y2: y, class: "zn-hash" }, Sv)); }
    if (goal) { el("line", { x1: 0, x2: 540, y1: sy(goal), y2: sy(goal), stroke: "#3b93e6", "stroke-width": 2 }, Sv); const t = el("text", { x: 12, y: sy(goal) - 8, class: "qs-axl" }, Sv); t.textContent = "Goal line"; }
  }
  const dot = (g, cls, label, r = 9) => { el("circle", { r, class: cls }, g); const t = el("text", { y: 3.5, "text-anchor": "middle", class: "pl-num" }, g); t.textContent = label; return g; };

  function setup(i) {
    P = PLAYS[i]; cancelAnimationFrame(raf);
    const Sv = svgP(); drawField(Sv, P.goal);
    const defs = el("defs", {}, Sv);
    [["arrow", "#8a9099"], ["arrowO", "#e46f3a"]].forEach(([id, c]) => { const mk = el("marker", { id, viewBox: "0 0 10 10", refX: 6, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, defs); el("path", { d: "M0 0L10 5L0 10z", fill: c }, mk); });
    if (P.need && !P.goal) { const y = sy(P.need); el("line", { x1: 0, x2: 540, y1: y, y2: y, stroke: "#e6b43a", "stroke-width": 1.5, "stroke-dasharray": "6 5", opacity: 0.8 }, Sv); }
    // Play art: routes as dashed arrows.
    const art = el("g", { class: "pl-art" }, Sv);
    P.recv.forEach((r) => { el("path", { d: r.pts.map((p, j) => `${j ? "L" : "M"}${sx(p[0])} ${sy(p[1])}`).join(""), fill: "none", stroke: r.read === "C" ? "#8a9099" : "#3b93e6", "stroke-width": 2, "stroke-dasharray": "5 5", opacity: 0.85, "marker-end": "url(#arrow)" }, art); });
    // Coverage art, first play only: every assignment drawn.
    const cov = el("g", { class: "pl-cov" }, Sv);
    if (P.coverage) {
      P.def.forEach((d) => {
        if (d.role === "zone") {
          const [x, y] = d.drop; el("ellipse", { cx: sx(x), cy: sy(y), rx: d.r * PX * (d.deep ? 0.62 : 0.55), ry: d.r * PX * (d.deep ? 0.42 : 0.32), fill: d.deep ? "rgba(228,111,58,0.10)" : "rgba(228,111,58,0.07)", stroke: "rgba(228,111,58,0.45)", "stroke-dasharray": "4 4" }, cov);
          el("line", { x1: sx(d.at[0]), y1: sy(d.at[1]), x2: sx(x), y2: sy(y), stroke: "#e46f3a", "stroke-width": 1.3, "stroke-dasharray": "3 4", "marker-end": "url(#arrowO)" }, cov);
          if (d.name) { const t = el("text", { x: sx(x), y: sy(y) + (d.deep ? -d.r * PX * 0.25 : d.r * PX * 0.2) + 4, class: "pl-zlab", "text-anchor": "middle" }, cov); t.textContent = d.name; }
        } else if (d.role === "rush") el("line", { x1: sx(d.at[0]), y1: sy(d.at[1]), x2: sx(d.at[0] * 0.6), y2: sy(-2.5), stroke: "#e46f3a", "stroke-width": 1.3, "marker-end": "url(#arrowO)" }, cov);
      });
      const c = el("text", { x: 270, y: 26, class: "qs-lab", "text-anchor": "middle", fill: "#e46f3a" }, Sv); c.textContent = `${P.coverage}: four rush, seven drop`;
    }
    for (let k = -2; k <= 2; k++) el("rect", { x: sx(k * 2.2) - 8, y: sy(-1) - 6, width: 16, height: 12, rx: 3, class: "qs-ol" }, Sv);
    st = { t: 0, last: 0, phase: "pre", qb: qbStart.slice(), qbFrom: null, qbTo: null, moveT: 0, sackT: P.sack, escaped: false };
    // Defenders.
    st.def = P.def.map((d, k) => {
      const g = el("g", { class: "pl-def" }, Sv); dot(g, d.role === "rush" ? "pl-d pl-dr" : "pl-d", d.pos, 8.5);
      return { d, p: d.at.slice(), k, g, arrive: d.role === "rush" ? (d.edge ? P.edge : d.blind ? P.sack : P.sack + 0.12 * (k % 3)) : 0 };
    });
    // Receivers.
    st.recv = P.recv.map((r) => {
      const g = el("g", { class: "pl-rec", tabindex: 0, role: "button", "aria-label": `Throw to ${r.id}` }, Sv);
      el("circle", { r: 24, fill: "transparent" }, g);
      const ring = el("circle", { r: 14, fill: "none", stroke: "#eceae4", "stroke-width": 2.2, opacity: 0 }, g);
      dot(g, r.read === "C" ? "pl-r pl-rc" : "pl-r", r.read === "C" ? "C" : r.read, 9.5);
      const nm = el("text", { y: 25, "text-anchor": "middle", class: "pl-rid" }, g); nm.textContent = r.id;
      const go = (e) => { e.preventDefault(); throwTo(r); };
      g.addEventListener("click", go); g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") go(e); });
      return { r, g, ring, p: r.pts[0].slice() };
    });
    st.qbRing = el("circle", { r: 16, fill: "none", stroke: "#eceae4", "stroke-width": 2.5, opacity: 0 }, Sv);
    st.qbN = el("circle", { r: 10, class: "zn-qb" }, Sv);
    st.ball = el("circle", { r: 4, fill: "#eceae4", opacity: 0 }, Sv);
    render(0);
    $("#pl-title").textContent = `Play ${i + 1} of ${PLAYS.length}: ${P.title}`; $("#pl-sub").textContent = P.sub;
    $("#pl-prog").innerHTML = PLAYS.map((_, j) => `<i class="${j < i ? "done" : j === i ? "now" : ""}"></i>`).join("");
    $("#pl-result").hidden = true; $("#pl-snap").hidden = false; $("#pl-clock b").style.width = "0%"; $("#pl-btns").innerHTML = "";
    const deep = P.def.filter((d) => d.role !== "rush" && d.at[1] >= 11).length;
    $("#pl-help").textContent = i === 0 ? "Blue numbers are your progression: 1 is the first read, then 2 and 3, and C is the checkdown. Orange are the defenders, with every assignment drawn on this first play. Snap, then click a receiver to throw. A white ring means he has a step on his man. The yellow line is the first down. Hold it too long and you'll be sacked." : `No coverage call from here on. Count the safeties: ${deep === 0 ? "nobody is deep" : deep === 1 ? "one is deep" : `${deep} are deep`} before the snap, and watch who moves after it.`;
  }
  function startPlay() {
    $("#pl-snap").hidden = true; st.phase = "live"; st.t0 = performance.now(); st.last = 0;
    svgP().querySelector(".pl-art").style.opacity = 0.22; const cv = svgP().querySelector(".pl-cov"); if (cv) cv.style.opacity = 0.25;
    const b = $("#pl-btns");
    b.innerHTML = (P.escape || []).map((e, j) => `<button type="button" class="zn-btn" data-e="${j}">${e.k}</button>`).join("") + (P.lane ? `<button type="button" class="zn-btn" data-run="1">Run</button>` : "") + `<button type="button" class="zn-btn" data-away="1">Throw it away</button>`;
    b.querySelectorAll("[data-e]").forEach((x) => x.addEventListener("click", () => escape(P.escape[+x.dataset.e], x)));
    b.querySelectorAll("[data-run]").forEach((x) => x.addEventListener("click", scramble));
    b.querySelector("[data-away]").addEventListener("click", () => finish({ kind: "away", t: st.t }));
    raf = requestAnimationFrame(tick);
  }
  function escape(e, btn) {
    if (st.phase !== "live" || st.escaped) return;
    st.escaped = e; st.qbFrom = st.qb.slice(); st.qbTo = e.to; st.moveT = st.t; st.sackT += e.plus;
    st.def.forEach((o) => { if (o.d.role === "rush") o.arrive = Math.max(o.arrive, st.t) + e.plus; });
    $("#pl-btns").querySelectorAll("[data-e]").forEach((x) => (x.disabled = true)); btn.classList.add("on");
    if (e.lane && !P.lane) { const r = document.createElement("button"); r.type = "button"; r.className = "zn-btn"; r.textContent = "Run"; r.addEventListener("click", scramble); $("#pl-btns").prepend(r); }
  }
  function scramble() {
    if (st.phase !== "live") return;
    const yards = st.escaped && st.escaped.lane ? st.escaped.lane : P.lane ? (st.t >= P.lane.t ? P.lane.yards : P.lane.early) : 2;
    finish({ kind: "run", t: st.t, yards });
  }
  // Separation: distance to the nearest defender who isn't rushing.
  const sep = (p) => Math.min(...st.def.filter((o) => o.d.role !== "rush").map((o) => dist(o.p, p)));
  function throwTo(r) {
    if (st.phase !== "live") return;
    if (P.pa && st.t < P.pa) { flash("Still carrying out the fake"); return; }
    if (st.t < 0.45) { flash("Finish your drop first"); return; }
    const from = st.qb.slice(); let lead = st.t + 0.6, tgt = recvPos(r, lead);
    for (let k = 0; k < 3; k++) { const fl = 0.18 + dist(from, tgt) / 23; lead = st.t + fl; tgt = recvPos(r, lead); }
    st.phase = "ball"; st.throwT = st.t; st.ballFrom = from; st.ballR = r; st.flight = lead - st.t; st.target = tgt;
  }
  function flash(t) { const h = $("#pl-help"); const old = h.textContent; h.textContent = t; setTimeout(() => (h.textContent = old), 900); }
  function finish(o) {
    st.phase = "done"; cancelAnimationFrame(raf);
    let yards = 0, line;
    if (o.kind === "sack") { yards = -7; line = "Sacked. Loss of 7."; }
    else if (o.kind === "away") line = "Thrown away. Live to play another down.";
    else if (o.kind === "run") { yards = o.yards; line = `You take off for ${yards} yards.`; }
    else if (o.res === "catch") { yards = Math.round(o.at[1]) + (o.sep >= 2.4 ? o.r.yac : 1); line = `Complete to ${o.r.id} for ${yards} yards${o.sep < 1.6 ? ", a contested catch" : ""}.`; }
    else if (o.res === "int") line = `Intercepted. The defender jumped the throw to ${o.r.id}.`;
    else line = `Incomplete to ${o.r.id}. ${o.sep < 0.9 ? "Broken up." : "Just off his hands."}`;
    const td = P.goal ? yards >= P.goal : P.shot && o.res === "catch" && o.at[1] >= 22;
    const conv = !td && P.need && yards >= P.need && o.kind !== "sack";
    if (td) line += " Touchdown."; else if (conv) line += " First down."; else if (P.need && (o.kind === "run" || o.res === "catch") && yards < P.need) line += ` ${P.need - yards} short.`;
    played.push({ play: P.title, kind: o.kind, read: o.r ? o.r.read : null, t: o.t, depth: o.at ? Math.round(o.at[1]) : null, yards, res: o.res, td, conv, escaped: !!st.escaped, line });
    $("#pl-result").hidden = false; $("#pl-line").textContent = line;
    $("#pl-next").textContent = played.length < PLAYS.length ? "Next play" : "See who you play like";
    $("#pl-btns").querySelectorAll("button").forEach((x) => (x.disabled = true));
    st.qbRing.setAttribute("opacity", 0);
  }
  function stepTo(p, tgt, v, dt) { const d = dist(p, tgt); if (d < 1e-6) return p; const s = Math.min(d, v * dt); return [p[0] + ((tgt[0] - p[0]) * s) / d, p[1] + ((tgt[1] - p[1]) * s) / d]; }
  function update(dt) {
    const t = st.t;
    st.def.forEach((o) => { o.prev = o.p; });
    if (st.qbTo) { const f = Math.min(1, (t - st.moveT) / 0.55); st.qb = [st.qbFrom[0] + (st.qbTo[0] - st.qbFrom[0]) * f, st.qbFrom[1] + (st.qbTo[1] - st.qbFrom[1]) * f]; }
    st.recv.forEach((o) => { o.p = recvPos(o.r, t); });
    const live = st.phase === "live" || st.phase === "ball";
    st.def.forEach((o) => {
      const d = o.d;
      if (st.phase === "ball" && (d.role === "zone" || d.role === "spy") && t - st.throwT > 0.3 && dist(o.p, st.target) < 8) { o.p = stepTo(o.p, st.target, 4.6, dt); return; }
      if (d.role === "rush") {
        const tgt = [st.qb[0] + (d.at[0] > 0 ? 0.9 : -0.9), st.qb[1] + 0.6];
        // Engage the line, hold there, then shed the block in time to arrive when the pocket clock runs out.
        if (!d.blind && t < o.arrive - 0.55) { const eng = [d.at[0] * 0.9 + Math.sin(t * 7 + o.k) * 0.25, -0.3 - Math.min(1, t / Math.max(0.6, o.arrive)) * 1.2]; o.p = stepTo(o.p, eng, 5, dt); return; }
        const left = Math.max(0.05, o.arrive - t); o.p = stepTo(o.p, tgt, Math.min(11, dist(o.p, tgt) / left + (d.blind ? 0.5 : 0)), dt);
        if (st.phase === "live" && dist(o.p, tgt) < 0.6) finish({ kind: "sack", t });
        return;
      }
      if (d.role === "spy") { o.p = stepTo(o.p, [st.qb[0], Math.max(3, d.at[1])], 6.5, dt); return; }
      if (d.role === "man") {
        const rec = P.recv.find((r) => r.id === d.on); const rp = recvPos(rec, Math.max(0, t - d.lag));
        const inside = rp[0] > 0 ? -1 : 1; const tgt = [rp[0] + d.lev[0] * inside, rp[1] + d.lev[1]];
        o.p = stepTo(o.p, tgt, d.spd, dt); return;
      }
      // Zone: bite on play action, drop to the landmark, then match the nearest receiver in the zone.
      if (d.bite && P.pa && t < P.pa) { o.p = stepTo(o.p, d.bite, 4.5, dt); return; }
      const dropT = d.deep ? 1.1 : 0.85;
      let tgt = d.drop;
      if (t > dropT * 0.6) {
        let best = null, bd = 1e9; st.recv.forEach((rr) => { const q = recvPos(rr.r, Math.max(0, t - 0.2)); const dd = dist(q, d.drop); if (dd < d.r && (d.deep ? q[1] > d.drop[1] - 9 : q[1] > -2.5)) { const sc = dd - (d.out ? Math.abs(q[0]) * 0.6 : 0) - (d.deep ? q[1] * 0.5 : 0); if (sc < bd) { best = q; bd = sc; } } });
        if (best) tgt = d.deep ? [d.drop[0] + (best[0] - d.drop[0]) * 0.75, Math.max(d.drop[1] - 3, best[1] + 2.5)] : [d.drop[0] + (best[0] - d.drop[0]) * 0.8, Math.min(d.drop[1] + 4, d.drop[1] + (best[1] - d.drop[1]) * 0.7)];
        else tgt = [d.drop[0] + st.qb[0] * 0.15, d.drop[1]];
      }
      o.p = stepTo(o.p, tgt, t < dropT ? 6.2 : 6.9, dt);
    });
    void live;
    // Ball.
    if (st.phase === "ball" && t - st.throwT >= st.flight) {
      const s = sep(st.target); let res;
      const deepish = st.target[1] >= 8;
      if (s >= 1.5) res = "catch"; else if (s >= 0.8) res = rnd() < 0.45 + (s - 0.8) * 0.6 ? "catch" : deepish && s < 1.1 && rnd() < 0.25 ? "int" : "inc";
      else res = deepish && rnd() < 0.3 ? "int" : "inc";
      finish({ kind: "throw", t: st.throwT, r: st.ballR, res, sep: s, at: st.target });
    }
    if (st.phase === "live" && P.edge && !st.escaped && t >= P.edge + 0.1) finish({ kind: "sack", t });
    st.def.forEach((o) => { if (o.prev && dt > 0) o.v = [(o.p[0] - o.prev[0]) / dt, (o.p[1] - o.prev[1]) / dt]; });
  }
  // What his separation will be when a throw thrown now arrives: defenders carry on at their current speed for most of the flight.
  function projSep(r) {
    const from = st.qb, tgt = recvPos(r, st.t + 0.6); const fl = 0.18 + dist(from, tgt) / 23; const at = recvPos(r, st.t + fl);
    const k = Math.min(fl, 0.9) * 0.8;
    return Math.min(...st.def.filter((o) => o.d.role !== "rush").map((o) => { const v = o.v || [0, 0]; return dist([o.p[0] + v[0] * k, o.p[1] + v[1] * k], at); }));
  }
  function render() {
    const t = st.t;
    st.qbN.setAttribute("cx", sx(st.qb[0])); st.qbN.setAttribute("cy", sy(st.qb[1]));
    st.recv.forEach((o) => { o.g.setAttribute("transform", `translate(${sx(o.p[0])} ${sy(o.p[1])})`); const s = st.phase === "live" && st.t >= 0.45 ? Math.min(sep(o.p) + 1, projSep(o.r)) : 0; o.ring.setAttribute("opacity", s >= 2.4 ? 0.95 : s >= 1.6 ? 0.35 : 0); });
    st.def.forEach((o) => o.g.setAttribute("transform", `translate(${sx(o.p[0])} ${sy(o.p[1])})`));
    // Pocket clock and a ring around the quarterback that empties as the rush gets home.
    const frac = st.phase === "pre" ? 0 : Math.min(1, t / st.sackT);
    $("#pl-clock b").style.width = `${frac * 100}%`; $("#pl-clock").classList.toggle("hot", st.sackT - t < 0.8 && st.phase === "live");
    const C = 2 * Math.PI * 16; st.qbRing.setAttribute("cx", sx(st.qb[0])); st.qbRing.setAttribute("cy", sy(st.qb[1]));
    st.qbRing.setAttribute("opacity", st.phase === "live" ? 0.9 : 0); st.qbRing.setAttribute("stroke-dasharray", `${C * (1 - frac)} ${C}`); st.qbRing.setAttribute("stroke", st.sackT - t < 0.8 ? "#e46f3a" : "#eceae4");
    st.qbRing.setAttribute("transform", `rotate(-90 ${sx(st.qb[0])} ${sy(st.qb[1])})`);
    if (st.phase === "ball") {
      const f = Math.min(1, (t - st.throwT) / st.flight); const x = st.ballFrom[0] + (st.target[0] - st.ballFrom[0]) * f, y = st.ballFrom[1] + (st.target[1] - st.ballFrom[1]) * f;
      st.ball.setAttribute("opacity", 1); st.ball.setAttribute("cx", sx(x)); st.ball.setAttribute("cy", sy(y) - Math.sin(Math.PI * f) * Math.min(40, st.flight * 30)); st.ball.setAttribute("r", 4 + Math.sin(Math.PI * f) * 2);
    }
  }
  function tick(now) {
    const t = (now - st.t0) / 1000 / SLOW; let dt = t - st.last; st.last = t;
    // Fixed small steps keep movement smooth on slow frames.
    while (dt > 0 && (st.phase === "live" || st.phase === "ball")) { const h = Math.min(dt, 1 / 60); st.t += h; dt -= h; update(h); }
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
