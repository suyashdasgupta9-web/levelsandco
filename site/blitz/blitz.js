(function () {
  "use strict";
  const URLP = new URLSearchParams(location.search); const S0 = [2026, 2025, 2024].includes(+URLP.get("season")) ? +URLP.get("season") : 2026;
  const { el, $, sign, pct, ord, heat, shrink, load, seasonToggle, fillSelect, tip, untip, field, reduce } = window.QS;
  const LOS = 330, YPX = 11, QB = [270, 405];
  const RUSH = [["r3", "3 or fewer", 3], ["r4", "4", 4], ["r5", "5", 5], ["r6", "6 or more", 6]];
  const BLZ = [["std", "Standard four", 0], ["sim", "Simulated pressure", 1], ["blz", "Blitz", 2]];
  const hasSim = () => D && D.league.blitz.sim && D.league.blitz.sim.n > 200;
  let season = S0, D = null, cur = URLP.get("qb") || "__nfl", mode = "rush", pick = "r5", sortKey = "swing", sortDir = -1;
  const row = () => (cur === "__nfl" ? null : D.rows.find((r) => r.id === cur));
  const grp = (r, m) => (r || D.league)[m === "rush" ? "rush" : "blitz"];
  const sh = (r, m, k) => shrink(grp(r, m)[k], D.league[m === "rush" ? "rush" : "blitz"][k]);
  // Combined 5-or-more bucket.
  function five(o) { const a = o.rush.r5, b = o.rush.r6; const n = (a.n || 0) + (b.n || 0); return { n, epa: n ? ((a.n || 0) * (a.epa || 0) + (b.n || 0) * (b.epa || 0)) / n : null }; }
  const swing = (q) => { const lg = D.league, f = five(q), lf = five(lg); const s5 = (f.n * (f.epa || 0) + 30 * lf.epa) / (f.n + 30), s4 = sh(q, "rush", "r4"); return (s5 - s4) - (lf.epa - lg.rush.r4.epa); };

  // Defensive front: 4 linemen, 3 linebackers, 4 DBs. Rushers come from the front, then linebackers, then DBs.
  const DL = [[205, LOS - 14], [245, LOS - 14], [295, LOS - 14], [335, LOS - 14]];
  const LB = [[180, LOS - 60], [270, LOS - 66], [360, LOS - 60]];
  const DB = [[70, LOS - 80], [470, LOS - 80], [170, LOS - 170], [370, LOS - 170]];
  function drawField() {
    const S = $("#bz-svg"); S.innerHTML = ""; field(S, { los: LOS, ypx: YPX, labels: false });
    for (let i = -2; i <= 2; i++) el("rect", { x: 270 + i * 26 - 9, y: LOS + 6, width: 18, height: 14, rx: 3, class: "qs-ol" }, S);
    el("circle", { cx: QB[0], cy: QB[1], r: 10, class: "zn-qb" }, S); const t = el("text", { x: QB[0], y: QB[1] + 3, class: "zn-qbt", "text-anchor": "middle" }, S); t.textContent = "QB";
    // How many rush and how many blitz for the picked bucket.
    let nr, nb, drop = 0;
    if (mode === "rush") { nr = { r3: 3, r4: 4, r5: 5, r6: 6 }[pick]; nb = nr <= 4 ? 0 : nr - 4; }
    else if (pick === "std") { nr = 4; nb = 0; } else if (pick === "sim") { nr = 4; nb = 1; drop = 1; } else { nr = 5; nb = 1; }
    const front = DL.slice(drop, nr === 3 ? 3 : 4);
    const extra = LB.concat(DB.slice(0, 2)).slice(0, Math.max(0, nr - front.length));
    const rushers = front.map((p) => ({ p, blz: false })).concat(extra.map((p) => ({ p, blz: true })));
    const cover = DL.filter((p) => !front.includes(p)).concat(LB.concat(DB).filter((p) => !extra.includes(p)));
    const dur = reduce() ? 0 : 1100;
    rushers.forEach((d, i) => {
      const [x, y] = d.p; const c = el("circle", { cx: x, cy: y, r: 8, class: "qs-rush" + (d.blz ? " blz" : "") }, S);
      // Aim at a ring around the QB.
      const a = Math.PI * (0.15 + (0.7 * i) / Math.max(1, rushers.length - 1)); const tx = QB[0] - Math.cos(a) * 34, ty = QB[1] - Math.sin(a) * 26;
      c.style.transition = `transform ${dur}ms cubic-bezier(.5,.05,.3,1) ${80 * i}ms`;
      requestAnimationFrame(() => requestAnimationFrame(() => { c.style.transform = `translate(${tx - x}px, ${ty - y}px)`; }));
    });
    cover.forEach(([x, y]) => {
      const c = el("path", { d: `M${x - 6} ${y - 6}L${x + 6} ${y + 6}M${x + 6} ${y - 6}L${x - 6} ${y + 6}`, class: "qs-defd" }, S);
      c.style.transition = `transform ${dur}ms ease-out`; requestAnimationFrame(() => requestAnimationFrame(() => { c.style.transform = `translate(0px, ${-30}px)`; }));
    });
    const cap = el("text", { x: 270, y: 30, class: "qs-lab", "text-anchor": "middle" }, S);
    cap.textContent = mode === "blitz" && pick === "sim" ? "4 rushing: a linebacker blitzes and a lineman drops, 7 in coverage" : `${nr} rushing${nb ? `, ${nb} of them blitzing` : ""}, ${11 - nr} in coverage`;
    drawResult();
  }
  function drawResult() {
    const r = row(), m = mode, o = grp(r, m)[pick] || {}, lg = D.league[m === "rush" ? "rush" : "blitz"][pick];
    const lab = (m === "rush" ? RUSH : BLZ).find((x) => x[0] === pick)[1];
    const rk = (fn) => { if (!r) return ""; const v = D.rows.map((q) => ({ id: q.id, v: fn(q) })).sort((a, b) => b.v - a.v); return ` <small>${ord(v.findIndex((x) => x.id === r.id) + 1)} of ${D.rows.length}</small>`; };
    const line = (t, v, l, fmt, extra = "") => `<div class="qs-row"><span>${t}</span><b>${fmt(v)}${extra}</b><small>NFL ${fmt(l)}</small></div>`;
    $("#bz-res").innerHTML = `<h3 style="margin:0;font-size:1rem;font-weight:500">${m === "rush" ? `Against ${lab} rushers` : pick === "std" ? "Against a standard four-man rush" : pick === "sim" ? "Against simulated pressure" : "Against a blitz of five or more"}</h3>
      <p style="margin:4px 0 4px;color:var(--text-2);font-size:.84rem">${o.n || 0} dropbacks, ${pct(o.share)} of his charted dropbacks${r ? ` (NFL ${pct(lg.share)})` : ""}.</p>
      <div class="qs-rows">${line("EPA per dropback", o.epa, lg.epa, (v) => sign(v, 2), rk((q) => sh(q, m, pick)))}${line("Success rate", o.sr, lg.sr, (v) => pct(v))}${line("Sack rate", o.sack, lg.sack, (v) => pct(v, 1))}${line("Completion", o.cmp, lg.cmp, (v) => pct(v))}${line("Average depth", o.adot, lg.adot, (v) => (v == null ? "\u2013" : v.toFixed(1) + " yds"))}</div>`;
    $("#qb-name").textContent = r ? r.name : "Whole NFL"; $("#qb-team").textContent = r ? `${r.team}, ${season}, ${r.db} charted dropbacks` : `${season}, every charted dropback`;
    if (r) { const s = swing(r); $("#qb-swing").innerHTML = `<div><dt>Extra-rusher swing</dt><dd>${sign(s, 2)}<span>${ord(D.rows.map(swing).sort((a, b) => b - a).indexOf(s) + 1)} of ${D.rows.length}. How much better (blue) or worse (orange) he does against 5 or more rushers than against 4, beyond the league's own change.</span></dd></div>`; }
    else $("#qb-swing").innerHTML = `<div><dt>League, 4 rushers to 5 or more</dt><dd>${sign(five(D.league).epa - D.league.rush.r4.epa, 2)}<span>EPA per dropback change when a defense sends an extra rusher.</span></dd></div>`;
  }
  function buildPick() {
    const box = $("#pick"); const L = mode === "rush" ? RUSH : BLZ; if (!L.some((x) => x[0] === pick)) pick = L[mode === "rush" ? 2 : 1][0];
    box.innerHTML = L.map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="${k === pick}">${mode === "rush" ? l.replace(" or fewer", "\u2212").replace(" or more", "+") : l}</button>`).join("");
    box.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { pick = b.dataset.k; box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); drawField(); }));
    $("#pick-l").textContent = mode === "rush" ? "Pass rushers" : "Pressure type";
  }

  const RCOLS = RUSH.map(([k, l]) => ({ k, m: "rush", l: l.replace(" or fewer", "\u2212").replace(" or more", "+") + " rush" }));
  let COLS = RCOLS;
  function drawTable() {
    COLS = hasSim() ? RCOLS.concat([{ k: "sim", m: "blitz", l: "Simulated pressure" }]) : RCOLS;
    const lg = D.league;
    const rows = D.rows.map((q) => ({ q, swing: swing(q), ...Object.fromEntries(COLS.map((c) => [c.k, sh(q, c.m, c.k)])) }));
    rows.sort((a, b) => (sortKey === "name" ? a.q.name.localeCompare(b.q.name) : (b[sortKey] - a[sortKey])) * (sortKey === "name" ? 1 : -sortDir));
    const th = (k, l) => `<th data-k="${k}"${sortKey === k ? ` aria-sort="${sortDir < 0 ? "descending" : "ascending"}"` : ""}>${l}</th>`;
    $("#bz-table").innerHTML = `<thead><tr><th class="l" data-k="name">Quarterback</th>${COLS.map((c) => th(c.k, c.l)).join("")}${th("swing", "Extra-rusher swing")}</tr></thead><tbody>` +
      rows.map((x) => `<tr data-id="${x.q.id}" class="${x.q.id === cur ? "me" : ""}"><td class="l">${x.q.name}<small>${x.q.team}</small></td>${COLS.map((c) => { const o = x.q[c.m][c.k]; const L = lg[c.m][c.k]; return `<td class="${(o.n || 0) < 15 ? "thin" : ""}" style="background:${heat(x[c.k] - L.epa, 0.25)}" title="${o.n || 0} dropbacks">${o.n ? sign(o.epa, 2) : "\u2013"}</td>`; }).join("")}<td style="background:${heat(x.swing, 0.2)}"><b>${sign(x.swing, 2)}</b></td></tr>`).join("") +
      `<tr><td class="l" style="color:var(--text-3)">NFL average</td>${COLS.map((c) => `<td style="color:var(--text-3)">${sign(lg[c.m][c.k].epa, 2)}</td>`).join("")}<td style="color:var(--text-3)">0.00</td></tr></tbody>`;
    $("#bz-table").querySelectorAll("th").forEach((h) => h.addEventListener("click", () => { const k = h.dataset.k; if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = -1; } drawTable(); }));
    $("#bz-table").querySelectorAll("tbody tr[data-id]").forEach((t) => t.addEventListener("click", () => { cur = t.dataset.id; $("#qb").value = cur; renderAll(); window.scrollTo({ top: 0, behavior: reduce() ? "auto" : "smooth" }); }));
  }
  // Dumbbells: EPA against 4 rushers to EPA against 5 or more, sorted by the change.
  function drawBells() {
    const S = $("#bz-bells"); S.innerHTML = ""; const lg = D.league, lf = five(lg);
    const rows = D.rows.map((q) => { const f = five(q); return { q, a: sh(q, "rush", "r4"), b: (f.n * (f.epa || 0) + 30 * lf.epa) / (f.n + 30), s: swing(q) }; }).sort((x, y) => y.s - x.s);
    const W = 640, rowH = 19, P = { l: 150, r: 20, t: 30 }, H = P.t + rows.length * rowH + 20; S.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const vals = rows.flatMap((r) => [r.a, r.b]); const v0 = Math.min(...vals) - 0.03, v1 = Math.max(...vals) + 0.03;
    const X = (v) => P.l + ((v - v0) / (v1 - v0)) * (W - P.l - P.r);
    const lv = [[lg.rush.r4.epa, "NFL vs 4"], [lf.epa, "NFL vs 5+"]]; const lo = lv[0][0] < lv[1][0];
    lv.forEach(([v, l], i) => { el("line", { x1: X(v), x2: X(v), y1: P.t - 6, y2: H - 14, class: "qs-axis", "stroke-dasharray": i ? "3 3" : "" }, S); const left = (i === 0) === lo; const t = el("text", { x: X(v) + (left ? -4 : 4), y: P.t - 12, class: "qs-axl", "text-anchor": left ? "end" : "start" }, S); t.textContent = l; });
    rows.forEach((r, i) => {
      const y = P.t + i * rowH + 8, me = r.q.id === cur;
      const n = el("text", { x: P.l - 10, y: y + 4, class: "qs-dlab" + (me ? " me" : ""), "text-anchor": "end" }, S); n.textContent = r.q.name;
      const ln = el("line", { x1: X(r.a), x2: X(r.a), y1: y, y2: y, stroke: heat(r.s, 0.2), "stroke-width": 3, "stroke-linecap": "round" }, S);
      el("circle", { cx: X(r.a), cy: y, r: 4, fill: "#8a9099" }, S);
      const b = el("circle", { cx: X(r.a), cy: y, r: 5, fill: heat(r.s, 0.2), stroke: me ? "#eceae4" : "none", "stroke-width": 1.5 }, S);
      const go = () => { ln.setAttribute("x2", X(r.b)); b.setAttribute("cx", X(r.b)); };
      if (reduce()) go(); else { ln.style.transition = b.style.transition = "all .8s cubic-bezier(.3,.8,.3,1)"; setTimeout(go, 200 + i * 25); }
      const hit = el("rect", { x: 0, y: y - rowH / 2, width: W, height: rowH, fill: "transparent", style: "cursor:pointer" }, S);
      hit.addEventListener("mousemove", (e) => tip(e, `<b>${r.q.name}</b><br>vs 4 rushers ${sign(r.a, 2)}<br>vs 5 or more ${sign(r.b, 2)}<br>swing beyond the league ${sign(r.s, 2)}`)); hit.addEventListener("mouseleave", untip);
      hit.addEventListener("click", () => { cur = r.q.id; $("#qb").value = cur; renderAll(); window.scrollTo({ top: 0, behavior: reduce() ? "auto" : "smooth" }); });
    });
  }
  function renderAll() { drawField(); drawTable(); drawBells(); }
  function start(y) { season = y; load(y).then((d) => { D = d;
    const mb = document.querySelector('#mode button[data-m="blitz"]'); mb.disabled = !hasSim(); mb.title = hasSim() ? "" : "FTN's 2026 charting counts every rusher past four as a blitzer, so simulated pressure can't be split out";
    if (!hasSim() && mode === "blitz") { mode = "rush"; document.querySelectorAll("#mode button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.m === "rush"))); buildPick(); } fillSelect($("#qb"), D.rows, cur); cur = $("#qb").value; $("#meta-through").textContent = D.meta.through; $("#meta-season").textContent = `${y} regular season`; renderAll(); }); }
  $("#qb").addEventListener("change", (e) => { cur = e.target.value; renderAll(); });
  document.querySelectorAll("#mode button").forEach((b) => b.addEventListener("click", () => { mode = b.dataset.m; document.querySelectorAll("#mode button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); buildPick(); drawField(); }));
  buildPick(); seasonToggle($("#season"), window.QS.SEASONS, S0, start); start(S0);
})();
