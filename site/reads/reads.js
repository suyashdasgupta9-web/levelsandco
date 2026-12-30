(function () {
  "use strict";
  const URLP = new URLSearchParams(location.search); const S0 = [2026, 2025, 2024].includes(+URLP.get("season")) ? +URLP.get("season") : 2026;
  const { el, $, sign, pct, ord, heat, shrink, load, seasonToggle, fillSelect, tip, untip, drawIn, field, reduce } = window.QS;
  const KEYS = ["1", "2", "CHK", "DES", "SD"];
  const LABEL = { "1": "First read", "2": "Later read", CHK: "Checkdown", DES: "Designed throw", SD: "Scramble drill" };
  const BLURB = {
    "1": "The receiver the play was built to find first, thrown on time.",
    "2": "He came off his first read and found the second or third option.",
    CHK: "Nothing open downfield, so he took the safe outlet underneath.",
    DES: "A throw decided before the snap: screens and other one-look plays.",
    SD: "The play broke down and he threw after extending it.",
  };
  // Where each read's ball goes on the drawn field (LOS at y=450, QB at y=510).
  const QB = [270, 510];
  const END = { "1": [250, 172], "2": [108, 262], CHK: [168, 410], DES: [462, 452], SD: [478, 300] };
  const CURVE = { "1": [236, 330], "2": [140, 360], CHK: [200, 470], DES: [400, 500], SD: [470, 420] };
  const LAB = { "1": "r", "2": "r", CHK: "r", DES: "below", SD: "l" };
  let season = S0, D = null, cur = URLP.get("qb") || "__nfl", focus = "2", metric = "epa", animT = [];

  const svg = $("#rd-svg");
  function row() { return cur === "__nfl" ? null : D.rows.find((r) => r.id === cur); }
  function rd(r) { return (r || D.league).reads; }
  const beyond = (r) => { const R = rd(r); const n = R["2"].n + R.CHK.n; const share = R["2"].share + R.CHK.share; const e = n ? (R["2"].n * (R["2"].epa || 0) + R.CHK.n * (R.CHK.epa || 0)) / n : null; return { n, share, epa: e }; };
  const lgBeyond = () => beyond(null);
  const sh = (r, k) => shrink(rd(r)[k], D.league.reads[k]);

  function rankOf(k, r, key) {
    const vals = D.rows.map((q) => ({ id: q.id, v: key === "share" ? q.reads[k].share : sh(q, k) })).sort((a, b) => b.v - a.v);
    return vals.findIndex((x) => x.id === r.id) + 1;
  }
  function clearAnim() { animT.forEach(clearTimeout); animT = []; }

  function drawField() {
    clearAnim();
    svg.innerHTML = "";
    field(svg, { los: 450, ypx: 12 });
    const r = row(), R = rd(r), L = D.league.reads;
    // Defense shell, faint: two deep safeties and underneath zone defenders.
    [[150, 120], [390, 120], [90, 330], [200, 345], [340, 345], [450, 330]].forEach(([x, y]) => el("path", { d: `M${x - 6} ${y - 6}L${x + 6} ${y + 6}M${x + 6} ${y - 6}L${x - 6} ${y + 6}`, class: "qs-defd" }, svg));
    // Offensive line.
    for (let i = -2; i <= 2; i++) el("rect", { x: 270 + i * 26 - 9, y: 456, width: 18, height: 14, rx: 3, class: "qs-ol" }, svg);
    const cone = el("path", { class: "qs-cone", d: "" }, svg);
    const g = el("g", {}, svg);
    // League ghosts.
    const order = ["1", "2", "CHK", "DES", "SD"];
    order.forEach((k, i) => {
      const o = R[k] || {}; const lg = L[k];
      const w = 2 + Math.sqrt(o.share || 0) * 22;
      const diff = metric === "epa" ? (r ? sh(r, k) - lg.epa : 0) : (r ? (o.share || 0) - lg.share : 0);
      const col = r ? heat(diff, metric === "epa" ? 0.25 : 0.06) : "#8a9099";
      const p = el("path", { d: pathFor(k), class: "qs-line", stroke: col, "stroke-width": w, opacity: 0.92 }, g);
      if (k === "SD") { const dr = el("path", { d: `M${QB[0]} ${QB[1]} Q ${340} ${560} ${400} ${520}`, class: "qs-line", stroke: "#8a9099", "stroke-width": 1.6, "stroke-dasharray": "3 4", opacity: 0.8 }, g); drawIn(dr, 500, 1500 + i * 520); }
      drawIn(p, 650, 600 + i * 520);
      const e = el("g", { class: "qs-end" + (k === focus ? " on" : ""), tabindex: 0, role: "button", "aria-label": LABEL[k] }, svg);
      const [x, y] = END[k];
      el("circle", { cx: x, cy: y, r: 7 + Math.sqrt(o.share || 0) * 10, class: "ring", stroke: col }, e);
      const rad = 16 + Math.sqrt(o.share || 0) * 10, mode = LAB[k];
      const tx = mode === "r" ? x + rad : mode === "l" ? x - rad : x + 8, ty = mode === "below" ? y + rad + 12 : y - 3, an = mode === "r" ? "start" : "end";
      const t1 = el("text", { x: tx, y: ty, class: "qs-lab", "text-anchor": an }, e); t1.textContent = r ? `${LABEL[k]}  ${pct(o.share)} (NFL ${pct(lg.share)})` : `${LABEL[k]}  ${pct(o.share)}`;
      const t2 = el("text", { x: tx, y: ty + 16, class: "qs-lab2", "text-anchor": an }, e); t2.textContent = o.n ? `${sign(o.epa, 2)} EPA per throw${r ? ` (NFL ${sign(lg.epa, 2)})` : ""}, ${o.n} throws` : "no throws";
      e.style.opacity = reduce() ? 1 : 0; e.style.transition = "opacity .4s";
      animT.push(setTimeout(() => { e.style.opacity = 1; }, 900 + i * 520));
      e.addEventListener("click", () => { focus = k; drawCard(); svg.querySelectorAll(".qs-end").forEach((n) => n.classList.toggle("on", n === e)); });
      e.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); e.dispatchEvent(new Event("click")); } });
      e.addEventListener("mousemove", (ev) => tip(ev, `<b>${LABEL[k]}</b><br>${BLURB[k]}`)); e.addEventListener("mouseleave", untip);
    });
    // QB and the scan: his eyes sweep first read, later read, checkdown.
    el("circle", { cx: QB[0], cy: QB[1], r: 10, class: "zn-qb" }, svg);
    const t = el("text", { x: QB[0], y: QB[1] + 3, class: "zn-qbt", "text-anchor": "middle" }, svg); t.textContent = "QB";
    scan(cone);
  }
  function pathFor(k) { const [x, y] = END[k], [cx, cy] = CURVE[k]; if (k === "SD") return `M400 520 Q ${cx} ${cy} ${x} ${y}`; return `M${QB[0]} ${QB[1] - 10} Q ${cx} ${cy} ${x} ${y}`; }
  function scan(cone) {
    const targets = ["1", "2", "CHK"]; if (reduce()) return;
    const ang = (k) => Math.atan2(END[k][1] - QB[1], END[k][0] - QB[0]);
    const seq = targets.map(ang); const t0 = performance.now(); const per = 520;
    function frame(now) {
      const t = Math.max(0, (now - t0) / per); const i = Math.min(seq.length - 1, Math.floor(t)); const f = Math.min(1, t - i);
      const a = i < seq.length - 1 ? seq[i] + (seq[i + 1] - seq[i]) * f : seq[i];
      const R = 520, s = 0.16; const x1 = QB[0] + Math.cos(a - s) * R, y1 = QB[1] + Math.sin(a - s) * R, x2 = QB[0] + Math.cos(a + s) * R, y2 = QB[1] + Math.sin(a + s) * R;
      cone.setAttribute("d", `M${QB[0]} ${QB[1]} L${x1} ${y1} L${x2} ${y2} Z`);
      if (t < seq.length + 0.6) requestAnimationFrame(frame); else cone.setAttribute("d", "");
    }
    requestAnimationFrame(frame);
  }

  function drawSide() {
    const r = row(), b = beyond(r), lb = lgBeyond(), R = rd(r);
    $("#qb-name").textContent = r ? r.name : "Whole NFL";
    $("#qb-team").textContent = r ? `${r.team}, ${season}, ${D.rows.length} qualified quarterbacks` : `${season}, every charted pass`;
    const rk = (fn) => { if (!r) return ""; const v = D.rows.map((q) => ({ id: q.id, v: fn(q) })).sort((a, c) => c.v - a.v); return `<span>${ord(v.findIndex((x) => x.id === r.id) + 1)} of ${D.rows.length}</span>`; };
    const sb = (q) => { const B = beyond(q); return (B.n * (B.epa || 0) + 40 * lb.epa) / (B.n + 40); };
    $("#qb-stats").innerHTML = `
      <div><dt>Past his first read</dt><dd>${pct(b.share)}${rk((q) => beyond(q).share)}</dd></div>
      <div><dt>EPA per throw, past first read</dt><dd>${sign(b.epa, 2)}${rk(sb)}</dd></div>
      <div><dt>EPA per throw, first read</dt><dd>${sign(R["1"].epa, 2)}${rk((q) => sh(q, "1"))}</dd></div>
      <div><dt>Scramble drill throws</dt><dd>${pct(R.SD.share)}${rk((q) => q.reads.SD.share)}</dd></div>`;
    drawCard();
  }
  function drawCard() {
    const r = row(), o = rd(r)[focus] || {}, lg = D.league.reads[focus];
    const line = (lab, v, l, fmt) => `<div class="qs-row"><span>${lab}</span><b>${fmt(v)}</b><small>NFL ${fmt(l)}</small></div>`;
    $("#read-card").innerHTML = `<h3 style="margin:0;font-size:1rem;font-weight:500">${LABEL[focus]}</h3><p style="margin:4px 0 6px;color:var(--text-2);font-size:.84rem">${BLURB[focus]}</p>
      <div class="qs-rows">${line("Share of throws", o.share, lg.share, (v) => pct(v))}${line("EPA per throw", o.epa, lg.epa, (v) => sign(v, 2))}${line("Success rate", o.sr, lg.sr, (v) => pct(v))}${line("Completion", o.cmp, lg.cmp, (v) => pct(v))}${line("Average depth", o.adot, lg.adot, (v) => (v == null ? "\u2013" : v.toFixed(1) + " yds"))}</div>
      ${r ? `<p class="zn-fine" style="margin-top:10px">${o.n || 0} throws. Ranks ${ord(rankOf(focus, r, "share"))} in how often he throws here and ${ord(rankOf(focus, r, "epa"))} in EPA per throw, after adjusting for sample size.</p>` : ""}`;
    drawRank();
  }

  // Scatter: how often he goes past the first read, and what it's worth.
  function drawScatter() {
    const S = $("#rd-scatter"); S.innerHTML = "";
    const W = 600, H = 420, P = { l: 52, r: 18, t: 18, b: 44 };
    const lb = lgBeyond();
    const pts = D.rows.map((q) => { const B = beyond(q); return { q, x: B.share, y: (B.n * (B.epa || 0) + 40 * lb.epa) / (B.n + 40), n: B.n }; });
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x0 = Math.min(...xs) - 0.02, x1 = Math.max(...xs) + 0.02, y0 = Math.min(...ys) - 0.04, y1 = Math.max(...ys) + 0.04;
    const X = (v) => P.l + ((v - x0) / (x1 - x0)) * (W - P.l - P.r), Y = (v) => H - P.b - ((v - y0) / (y1 - y0)) * (H - P.t - P.b);
    el("line", { x1: X(lb.share), x2: X(lb.share), y1: P.t, y2: H - P.b, class: "qs-axis" }, S);
    el("line", { x1: P.l, x2: W - P.r, y1: Y(lb.epa), y2: Y(lb.epa), class: "qs-axis" }, S);
    const q = (x, y, t, a) => { const e = el("text", { x, y, class: "qs-quad", "text-anchor": a }, S); e.textContent = t; };
    q(W - P.r - 4, P.t + 14, "Reads it out and wins", "end"); q(P.l + 4, P.t + 14, "Rarely leaves read one, wins when he does", "start");
    q(W - P.r - 4, H - P.b - 8, "Goes past read one, little comes of it", "end"); q(P.l + 4, H - P.b - 8, "Lives on the first read", "start");
    const ax = el("text", { x: (P.l + W - P.r) / 2, y: H - 8, class: "qs-axl", "text-anchor": "middle" }, S); ax.textContent = "Share of throws past the first read (later reads plus checkdowns)";
    const ay = el("text", { x: 14, y: (P.t + H - P.b) / 2, class: "qs-axl", "text-anchor": "middle", transform: `rotate(-90 14 ${(P.t + H - P.b) / 2})` }, S); ay.textContent = "EPA per throw on those throws";
    pts.sort((a, b) => (a.q.id === cur) - (b.q.id === cur)).forEach((p, i) => {
      const me = p.q.id === cur;
      const c = el("circle", { cx: X(p.x), cy: Y(p.y), r: 0, class: "qs-dot" + (cur !== "__nfl" && !me ? " dim" : ""), fill: me ? "#eceae4" : heat(p.y - lb.epa, 0.15), stroke: "#16181b", "stroke-width": 1.5 }, S);
      setTimeout(() => c.setAttribute("r", me ? 9 : 6), reduce() ? 0 : 20 * i);
      const lab = el("text", { x: X(p.x) + 9, y: Y(p.y) + 4, class: "qs-dlab" + (me ? " me" : "") }, S); lab.textContent = p.q.name.split(" ").slice(-1)[0];
      c.addEventListener("mousemove", (e) => tip(e, `<b>${p.q.name}</b><br>${pct(p.x)} past the first read<br>${sign(p.y, 2)} EPA per throw there (${p.n} throws)`));
      c.addEventListener("mouseleave", untip);
      c.addEventListener("click", () => { cur = p.q.id; $("#qb").value = cur; renderAll(); });
    });
  }
  function drawRank() {
    const box = $("#rank"); const L = D.league.reads[focus];
    $("#rank-title").textContent = `Every quarterback, ${LABEL[focus].toLowerCase()}`;
    const list = D.rows.map((q) => ({ q, v: metric === "epa" ? sh(q, focus) : q.reads[focus].share, n: q.reads[focus].n })).sort((a, b) => b.v - a.v);
    const base = metric === "epa" ? L.epa : L.share; const span = Math.max(...list.map((x) => Math.abs(x.v - base))) || 1;
    box.innerHTML = list.map((x, i) => { const d = x.v - base; const w = (Math.abs(d) / span) * 50; return `<button type="button" class="zr${x.q.id === cur ? " me" : ""}" data-id="${x.q.id}" role="listitem"><span class="zr-rk">${i + 1}</span><span class="zr-nm">${x.q.name}<small>${x.q.team}</small></span><span class="zr-track"><i class="zr-mid" style="left:50%"></i><i class="zr-bar" style="left:${d >= 0 ? 50 : 50 - w}%;width:${w}%;background:${d >= 0 ? "var(--pos)" : "var(--neg)"}"></i></span><span class="zr-v">${metric === "epa" ? sign(x.v, 2) : pct(x.v)}</span><span class="zr-n">${x.n}</span></button>`; }).join("");
    $("#rank-note").textContent = metric === "epa" ? `EPA per throw on ${LABEL[focus].toLowerCase()}s, adjusted toward the league for small samples. NFL average ${sign(L.epa, 2)}. Right column is throws.` : `Share of his charted throws that went to the ${LABEL[focus].toLowerCase()}. NFL average ${pct(L.share)}. Right column is throws.`;
    box.querySelectorAll(".zr").forEach((b) => b.addEventListener("click", () => { cur = b.dataset.id; $("#qb").value = cur; renderAll(); }));
  }
  function renderAll() { drawField(); drawSide(); drawScatter(); }

  function start(y) {
    season = y;
    load(y).then((d) => {
      D = d; fillSelect($("#qb"), D.rows, cur); cur = $("#qb").value;
      $("#meta-through").textContent = D.meta.through; $("#meta-season").textContent = `${y} regular season`;
      renderAll();
    });
  }
  $("#qb").addEventListener("change", (e) => { cur = e.target.value; renderAll(); });
  $("#replay").addEventListener("click", drawField);
  document.querySelectorAll("#metric button").forEach((b) => b.addEventListener("click", () => { metric = b.dataset.m; document.querySelectorAll("#metric button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); drawField(); drawRank(); }));
  seasonToggle($("#season"), window.QS.SEASONS, S0, start);
  start(S0);
})();
