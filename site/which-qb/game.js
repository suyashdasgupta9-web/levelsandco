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
  const Q = [
    { q: "The ball is snapped and your first read is covered. What now?", a: [
      ["Throw it anyway. He'll win the ball.", { first: 1.3, later: -0.8, chk: -0.4 }],
      ["Eyes to the second read.", { later: 1.4, first: -0.6 }],
      ["Dump it to the back.", { chk: 1.4, adot: -0.6, first: -0.3 }],
      ["Tuck it and run.", { scr: 1.4, off: 0.7, first: -0.4 }]] },
    { q: "A defensive end beats the tackle and is coming free.", a: [
      ["Step up and deliver it.", { off: -0.9, sack: -0.3 }],
      ["Roll out and keep the play alive.", { off: 1.3, sd: 1.1 }],
      ["Throw it away. There's always next down.", { sack: -1.2, off: -0.3 }],
      ["Hold on. Someone will come open.", { sack: 1.3, sd: 0.6 }]] },
    { q: "Pick the throw you'd make all day.", a: [
      ["Quick slant, on time.", { adot: -1.0, first: 0.7 }],
      ["Dig over the middle at 15 yards.", { adot: 0.4, later: 0.5 }],
      ["Go route, fifty yards in the air.", { adot: 1.5 }],
      ["Screen, and let him do the rest.", { adot: -1.5, chk: 0.5 }]] },
    { q: "Third and 8. Nothing is open.", a: [
      ["Scramble for the sticks.", { scr: 1.3, off: 0.5 }],
      ["Check it down. A punt is fine.", { chk: 1.1, sack: -0.6 }],
      ["Buy time until something opens.", { sd: 1.3, sack: 0.7, off: 0.6 }],
      ["Rip it into the tight window anyway.", { first: 0.6, adot: 0.7, chk: -0.6 }]] },
    { q: "Describe your game in one line.", a: [
      ["Run the offense exactly as it's called.", { off: -1.0, first: 0.6, sd: -0.7 }],
      ["Point guard: get it to the playmakers, fast.", { adot: -0.8, sack: -0.9, chk: 0.4 }],
      ["Improviser: the best plays aren't drawn up.", { off: 1.0, sd: 0.9, scr: 0.6 }],
      ["Gunslinger: every snap is a chance at six.", { adot: 1.1, sack: 0.5 }]] },
    { q: "Your legs are...", a: [
      ["A weapon. Defenses have to account for them.", { scr: 1.6, off: 0.9 }],
      ["For extending plays, not for running.", { off: 0.7, sd: 0.7, scr: -0.3 }],
      ["Something I'd rather not need.", { scr: -1.3, off: -0.9 }],
      ["For when they leave the middle open.", { scr: 0.5 }]] },
    { q: "The defense sends a blitz. Your move?", a: [
      ["Hit the hot route before they get there.", { adot: -0.6, sack: -0.8, first: 0.5 }],
      ["Take the hit and throw deep behind it.", { adot: 1.0, sack: 0.6 }],
      ["Slide away from it and find a lane.", { off: 0.8, scr: 0.6 }],
      ["Find the man they left uncovered.", { later: 0.9 }]] },
  ];
  let pool = [], mu = {}, sd = {}, step = 0, picks = [];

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
  function profile() {
    const sum = {}, cnt = {};
    picks.forEach((pi, i) => { const t = Q[i].a[pi][1]; for (const f in t) { sum[f] = (sum[f] || 0) + t[f]; cnt[f] = (cnt[f] || 0) + 1; } });
    const z = {}, w = {}; F.forEach((f) => { z[f] = cnt[f] ? Math.max(-2.2, Math.min(2.2, sum[f] / Math.sqrt(cnt[f]))) : 0; w[f] = 0.4 + (cnt[f] || 0); });
    return { z, w };
  }
  function rank(me) {
    return pool.map((p) => { let d = 0, W = 0; F.forEach((f) => { d += me.w[f] * (p.z[f] - me.z[f]) ** 2; W += me.w[f]; }); return { p, d: Math.sqrt(d / W) }; }).sort((a, b) => a.d - b.d);
  }
  const match = (d) => Math.round(100 * Math.exp(-(d * d) / 2));

  function renderQ() {
    const box = $("#wq-card"); const q = Q[step];
    $("#wq-prog").innerHTML = Q.map((_, i) => `<i class="${i < step ? "done" : i === step ? "now" : ""}"></i>`).join("");
    box.classList.remove("in"); void box.offsetWidth;
    box.innerHTML = `<p class="wq-n">Question ${step + 1} of ${Q.length}</p><h2>${q.q}</h2><div class="wq-opts">${q.a.map((a, i) => `<button type="button" class="wq-opt" data-i="${i}">${a[0]}</button>`).join("")}</div>${step ? `<button type="button" class="wq-back" id="wq-back">Back</button>` : ""}`;
    box.classList.add("in");
    box.querySelectorAll(".wq-opt").forEach((b) => b.addEventListener("click", () => { picks[step] = +b.dataset.i; b.classList.add("pick"); setTimeout(() => { step++; step < Q.length ? renderQ() : reveal(); }, reduce() ? 0 : 220); }));
    const bk = $("#wq-back"); if (bk) bk.addEventListener("click", () => { step--; picks.length = step; renderQ(); });
  }

  function reveal() {
    $("#wq-quiz").hidden = true; $("#wq-result").hidden = false;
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
  $("#wq-again").addEventListener("click", () => { step = 0; picks = []; $("#wq-result").hidden = true; $("#wq-who").classList.remove("in"); $("#wq-quiz").hidden = false; renderQ(); window.scrollTo({ top: 0 }); });
  Promise.all(window.QS.SEASONS.map(load)).then((all) => { prep(all); $("#wq-start").disabled = false; $("#wq-pool").textContent = `${pool.length} quarterback seasons from 2024 to 2026`; });
  $("#wq-start").addEventListener("click", () => { $("#wq-intro").hidden = true; $("#wq-quiz").hidden = false; renderQ(); });
})();
