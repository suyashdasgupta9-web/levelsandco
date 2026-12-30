(function () {
  "use strict";
  const URLP = new URLSearchParams(location.search); const S0 = [2026, 2025, 2024].includes(+URLP.get("season")) ? +URLP.get("season") : 2026;
  const { el, $, sign, pct, ord, heat, shrink, load, seasonToggle, fillSelect, tip, untip, drawIn, field, reduce } = window.QS;
  const LOS = 450, YPX = 11, QB = [270, 505];
  let season = S0, D = null, ALL = {}, cur = URLP.get("qb") || null, rankBy = "epa", timers = [];
  const KIND = { pkt: ["In the pocket", "#8a9099"], oop: ["Out of pocket throw", "#3b93e6"], scr: ["Scramble", "#e6b43a"] };
  const offE = (q) => shrink(q.script.off, D.league.script.off, "epa", 40);
  const row = () => D.rows.find((r) => r.id === cur);

  function drawField() {
    timers.forEach(clearTimeout); timers = [];
    const S = $("#os-svg"); S.innerHTML = ""; field(S, { los: LOS, ypx: YPX });
    const r = row(); if (!r) return;
    for (let i = -2; i <= 2; i++) el("rect", { x: 270 + i * 26 - 9, y: LOS + 6, width: 18, height: 14, rx: 3, class: "qs-ol" }, S);
    // The pocket: an arc the QB leaves.
    el("path", { d: `M200 ${LOS + 30} Q 270 ${LOS + 95} 340 ${LOS + 30}`, fill: "none", stroke: "#3a3f46", "stroke-width": 1.5, "stroke-dasharray": "4 4" }, S);
    const t = el("text", { x: 270, y: LOS + 112, class: "qs-axl", "text-anchor": "middle" }, S); t.textContent = "the pocket";
    const qb = el("circle", { cx: QB[0], cy: QB[1], r: 10, class: "zn-qb" }, S);
    const throws = r.oop_throws.slice(), runs = r.scr_runs.slice();
    // Seeded jitter so the picture is stable.
    let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const lx = [95, 270, 445];
    const escape = [[150, LOS + 62], [390, LOS + 62]];
    const all = throws.map((p, i) => ({ kind: "t", p, i })).concat(runs.map((p, i) => ({ kind: "r", p, i })));
    all.sort(() => rnd() - 0.5);
    const per = reduce() ? 0 : Math.max(12, Math.min(45, 2600 / Math.max(1, all.length)));
    all.forEach((it, j) => {
      timers.push(setTimeout(() => {
        if (it.kind === "t") {
          const [ay, loc, comp, td, int, epa] = it.p; const side = loc === 0 ? 0 : loc === 2 ? 1 : rnd() < 0.5 ? 0 : 1;
          const [sx, sy] = escape[side]; const ex = lx[loc] + (rnd() - 0.5) * 120, ey = Math.max(12, Math.min(LOS + 40, LOS - ay * YPX + (rnd() - 0.5) * 8));
          const path = el("path", { d: `M${sx} ${sy} Q ${(sx + ex) / 2} ${Math.min(sy, ey) - 40} ${ex} ${ey}`, fill: "none", stroke: int ? "#e46f3a" : td ? "#3b93e6" : "#eceae4", "stroke-width": 1, opacity: 0.22 }, S);
          drawIn(path, 380, 0);
          const tip_ = `${ay} air yards, ${int ? "intercepted" : td ? "touchdown" : comp ? "complete" : "incomplete"}, ${sign(epa, 2)} EPA`;
          let m;
          if (int) { m = el("path", { d: `M${ex - 5} ${ey - 5}L${ex + 5} ${ey + 5}M${ex + 5} ${ey - 5}L${ex - 5} ${ey + 5}`, stroke: "#e46f3a", "stroke-width": 2.2 }, S); }
          else m = el("circle", { cx: ex, cy: ey, r: td ? 5.5 : 4, fill: td ? "#3b93e6" : comp ? "#eceae4" : "none", stroke: comp || td ? "none" : "#70757d", "stroke-width": 1.4 }, S);
          m.addEventListener("mousemove", (e) => tip(e, tip_)); m.addEventListener("mouseleave", untip);
        } else {
          const [yd, epa] = it.p; const x = (rnd() < 0.5 ? 40 + rnd() * 70 : 430 + rnd() * 70); const y2 = Math.max(10, LOS - Math.max(-2, yd) * YPX);
          const ln = el("line", { x1: x, x2: x, y1: LOS + 30, y2: y2, stroke: epa > 0 ? "#e6b43a" : "#6b5a35", "stroke-width": 2.4, "stroke-linecap": "round", opacity: 0.85 }, S);
          drawIn(ln, 420, 0);
          ln.addEventListener("mousemove", (e) => tip(e, `Scramble for ${yd} yards, ${sign(epa, 2)} EPA`)); ln.addEventListener("mouseleave", untip);
        }
      }, j * per));
    });
    // Nudge the QB out of the pocket at the start.
    if (!reduce()) { qb.style.transition = "transform .6s cubic-bezier(.3,.8,.3,1)"; requestAnimationFrame(() => { qb.style.transform = "translate(60px, 10px)"; }); timers.push(setTimeout(() => { qb.style.transform = ""; }, 900)); }
  }

  function drawSide() {
    const r = row(), L = D.league.script, S_ = r.script;
    $("#qb-name").textContent = r.name; $("#qb-team").textContent = `${r.team}, ${season}, ${r.db} charted dropbacks`;
    const rk = (fn) => { const v = D.rows.map((q) => ({ id: q.id, v: fn(q) })).sort((a, b) => b.v - a.v); return `<span>${ord(v.findIndex((x) => x.id === r.id) + 1)} of ${D.rows.length}</span>`; };
    $("#qb-stats").innerHTML = `
      <div><dt>Dropbacks off script</dt><dd>${pct(S_.off.share)}${rk((q) => q.script.off.share)}</dd></div>
      <div><dt>EPA per dropback, off script</dt><dd>${sign(S_.off.epa, 2)}${rk(offE)}</dd></div>
      <div><dt>EPA per dropback, in the pocket</dt><dd>${sign(S_.pkt.epa, 2)}${rk((q) => q.script.pkt.epa)}</dd></div>
      <div><dt>Sack rate out of the pocket</dt><dd>${pct(S_.oop.sack, 1)}${rk((q) => -(q.script.oop.sack || 0))}</dd></div>`;
    const mix = ["pkt", "oop", "scr"].map((k) => `<span style="flex-basis:${(S_[k].share * 100).toFixed(1)}%;background:${KIND[k][1]}">${S_[k].share > 0.06 ? pct(S_[k].share) : ""}</span>`).join("");
    const rows = ["pkt", "oop", "scr"].map((k) => `<div class="qs-row"><span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${KIND[k][1]};margin-right:7px"></i>${KIND[k][0]}</span><b>${sign(S_[k].epa, 2)}</b><small>EPA per play. NFL ${sign(L[k].epa, 2)}, ${S_[k].n} plays</small></div>`).join("");
    $("#mix").innerHTML = `<h3 style="margin:0;font-size:1rem;font-weight:500">How his dropbacks end</h3><div class="qs-mix">${mix}</div><div class="qs-rows">${rows}</div>`;
    // Three seasons for the same quarterback.
    const yrs = window.QS.SEASONS.slice().reverse().map((y) => { const q = ALL[y] && ALL[y].rows.find((x) => x.id === r.id); return q ? `<div class="qs-row"><span>${y} ${q.team}</span><b>${pct(q.script.off.share)}</b><small>off script, ${sign(q.script.off.epa, 2)} EPA per dropback there</small></div>` : `<div class="qs-row"><span>${y}</span><b>\u2013</b><small>not a qualified starter</small></div>`; }).join("");
    $("#years").innerHTML = `<h3 style="margin:0;font-size:1rem;font-weight:500">Across seasons</h3><div class="qs-rows">${yrs}</div>`;
  }

  function drawQuad() {
    const S = $("#os-quad"); S.innerHTML = "";
    const W = 640, H = 470, P = { l: 56, r: 20, t: 20, b: 46 };
    const L = D.league.script; const lx = L.pkt.epa, ly = L.off.epa;
    const pts = D.rows.map((q) => ({ q, x: q.script.pkt.epa, y: offE(q), s: q.script.off.share }));
    // Trail points for the selected QB from every season.
    const trail = window.QS.SEASONS.slice().reverse().map((y) => { const A = ALL[y]; const q = A && A.rows.find((x) => x.id === cur); return q ? { y, x: q.script.pkt.epa, v: shrink(q.script.off, A.league.script.off, "epa", 40) } : null; }).filter(Boolean);
    const xs = pts.map((p) => p.x).concat(trail.map((t) => t.x)), ys = pts.map((p) => p.y).concat(trail.map((t) => t.v));
    const x0 = Math.min(...xs) - 0.03, x1 = Math.max(...xs) + 0.03, y0 = Math.min(...ys) - 0.05, y1 = Math.max(...ys) + 0.05;
    const X = (v) => P.l + ((v - x0) / (x1 - x0)) * (W - P.l - P.r), Y = (v) => H - P.b - ((v - y0) / (y1 - y0)) * (H - P.t - P.b);
    el("line", { x1: X(lx), x2: X(lx), y1: P.t, y2: H - P.b, class: "qs-axis" }, S); el("line", { x1: P.l, x2: W - P.r, y1: Y(ly), y2: Y(ly), class: "qs-axis" }, S);
    const q = (x, y, t, a) => { const e = el("text", { x, y, class: "qs-quad", "text-anchor": a }, S); e.textContent = t; };
    q(W - P.r - 4, P.t + 14, "Wins on schedule and off it", "end"); q(P.l + 4, P.t + 14, "Better when the play breaks down", "start");
    q(W - P.r - 4, H - P.b - 8, "A structure passer", "end"); q(P.l + 4, H - P.b - 8, "Struggles either way", "start");
    const ax = el("text", { x: (P.l + W - P.r) / 2, y: H - 8, class: "qs-axl", "text-anchor": "middle" }, S); ax.textContent = "EPA per dropback in the pocket";
    const ay = el("text", { x: 14, y: (P.t + H - P.b) / 2, class: "qs-axl", "text-anchor": "middle", transform: `rotate(-90 14 ${(P.t + H - P.b) / 2})` }, S); ay.textContent = "EPA per dropback off script";
    if (trail.length > 1) {
      const d = trail.map((t, i) => `${i ? "L" : "M"}${X(t.x)} ${Y(t.v)}`).join(""); const tp = el("path", { d, class: "qs-trail" }, S); drawIn(tp, 900, 500);
      trail.forEach((t) => { if (t.y === season) return; el("circle", { cx: X(t.x), cy: Y(t.v), r: 4, fill: "none", stroke: "#eceae4", "stroke-width": 1.2 }, S); const l = el("text", { x: X(t.x) + 7, y: Y(t.v) - 6, class: "qs-dlab" }, S); l.textContent = t.y; });
    }
    pts.sort((a, b) => (a.q.id === cur) - (b.q.id === cur)).forEach((p, i) => {
      const me = p.q.id === cur, rr = 4 + Math.sqrt(p.s) * 16;
      const c = el("circle", { cx: X(p.x), cy: Y(p.y), r: 0, class: "qs-dot" + (!me ? " dim" : ""), fill: me ? "#eceae4" : heat(p.y - ly, 0.2), stroke: "#16181b", "stroke-width": 1.5 }, S);
      setTimeout(() => c.setAttribute("r", rr), reduce() ? 0 : 18 * i);
      const lab = el("text", { x: X(p.x) + rr + 3, y: Y(p.y) + 4, class: "qs-dlab" + (me ? " me" : "") }, S); lab.textContent = p.q.name.split(" ").slice(-1)[0] + (me && trail.length > 1 ? ` ${season}` : "");
      c.addEventListener("mousemove", (e) => tip(e, `<b>${p.q.name}</b><br>${sign(p.x, 2)} in the pocket<br>${sign(p.y, 2)} off script, on ${pct(p.s)} of dropbacks`)); c.addEventListener("mouseleave", untip);
      c.addEventListener("click", () => { cur = p.q.id; $("#qb").value = cur; renderAll(); });
    });
  }
  function drawRank() {
    const L = D.league.script.off;
    const val = (q) => (rankBy === "epa" ? offE(q) : rankBy === "share" ? q.script.off.share : shrink(q.script.scr, D.league.script.scr, "epa", 15));
    const base = rankBy === "epa" ? L.epa : rankBy === "share" ? L.share : D.league.script.scr.epa;
    const list = D.rows.map((q) => ({ q, v: val(q), n: rankBy === "scr" ? q.script.scr.n : q.script.off.n })).sort((a, b) => b.v - a.v);
    const span = Math.max(...list.map((x) => Math.abs(x.v - base))) || 1;
    const fmt = (v) => (rankBy === "share" ? pct(v) : sign(v, 2));
    $("#rank").innerHTML = list.map((x, i) => { const d = x.v - base, w = (Math.abs(d) / span) * 50; return `<button type="button" class="zr${x.q.id === cur ? " me" : ""}" data-id="${x.q.id}" role="listitem"><span class="zr-rk">${i + 1}</span><span class="zr-nm">${x.q.name}<small>${x.q.team}</small></span><span class="zr-track"><i class="zr-mid" style="left:50%"></i><i class="zr-bar" style="left:${d >= 0 ? 50 : 50 - w}%;width:${w}%;background:${d >= 0 ? "var(--pos)" : "var(--neg)"}"></i></span><span class="zr-v">${fmt(x.v)}</span><span class="zr-n">${x.n}</span></button>`; }).join("");
    $("#rank-note").textContent = rankBy === "epa" ? `EPA per off-script dropback (throws outside the pocket, scrambles and sacks there), pulled toward the league for small samples. NFL ${sign(L.epa, 2)}.` : rankBy === "share" ? `Share of dropbacks that left the pocket or became a scramble. NFL ${pct(L.share)}.` : `EPA per scramble, pulled toward the league for small samples. NFL ${sign(D.league.script.scr.epa, 2)}.`;
    $("#rank").querySelectorAll(".zr").forEach((b) => b.addEventListener("click", () => { cur = b.dataset.id; $("#qb").value = cur; renderAll(); window.scrollTo({ top: 0, behavior: reduce() ? "auto" : "smooth" }); }));
  }
  function renderAll() { drawField(); drawSide(); drawQuad(); drawRank(); }
  function start(y) {
    season = y; D = ALL[y];
    if (!cur || !D.rows.some((r) => r.id === cur)) cur = D.rows.slice().sort((a, b) => offE(b) - offE(a))[0].id;
    fillSelect($("#qb"), D.rows, cur, false); $("#qb").value = cur;
    $("#meta-through").textContent = D.meta.through; $("#meta-season").textContent = `${y} regular season`;
    renderAll();
  }
  $("#qb").addEventListener("change", (e) => { cur = e.target.value; renderAll(); });
  $("#replay").addEventListener("click", drawField);
  document.querySelectorAll("#rankby button").forEach((b) => b.addEventListener("click", () => { rankBy = b.dataset.m; document.querySelectorAll("#rankby button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); drawRank(); }));
  Promise.all(window.QS.SEASONS.map((y) => load(y).then((d) => { ALL[y] = d; }))).then(() => { seasonToggle($("#season"), window.QS.SEASONS, S0, start); start(S0); });
})();
