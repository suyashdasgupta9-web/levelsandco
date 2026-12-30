(function () {
  "use strict";
  const { el, $, ord, heat, tip, untip, POS, NEG } = window.QS;
  const SEASONS = [2026, 2025, 2024];
  const PARTS = [["yds", "Yards"], ["td", "TDs"], ["int", "INTs"], ["sack", "Sacks"]];
  const URLP = new URLSearchParams(location.search);
  let season = SEASONS.includes(+URLP.get("season")) ? +URLP.get("season") : 2026;
  let mode = URLP.get("mode") === "adj" ? "adj" : "raw";
  let cur = URLP.get("team") || null, D = null, sortKey = "net", sortDir = -1;
  const cache = {};
  const load = (y) => (cache[y] = cache[y] || fetch(`/data/anya_${y}.json?v=1`).then((r) => r.json()));
  const f2 = (v) => (v > 0.004 ? "+" : v < -0.004 ? "\u2212" : "") + Math.abs(v).toFixed(2);
  const val = (t, k) => {
    if (k === "net") return mode === "adj" ? t.net_adj : t.net;
    if (k === "off") return mode === "adj" ? t.off_adj : t.off;
    if (k === "def") return mode === "adj" ? t.def_adj : t.deff;
    if (k.startsWith("o_")) return t.o_parts[k.slice(2)];
    if (k.startsWith("d_")) return -t.d_parts[k.slice(2)];
    return t[k];
  };
  const rank = (k, t, low) => 1 + D.teams.filter((x) => (low ? val(x, k) < val(t, k) : val(x, k) > val(t, k))).length;

  function setURL() { const p = new URLSearchParams(); if (season !== 2026) p.set("season", season); if (mode === "adj") p.set("mode", "adj"); if (cur) p.set("team", cur); history.replaceState(null, "", p.toString() ? "?" + p : location.pathname); }

  function quad() {
    const svg = $("#quad"); svg.innerHTML = "";
    const W = 560, H = 520, L = 56, R = 18, T = 18, B = 50;
    const xs = D.teams.map((t) => val(t, "off")), ys = D.teams.map((t) => val(t, "def"));
    const lg = D.league.anya;
    const pad = 0.35;
    const x0 = Math.min(...xs, lg) - pad, x1 = Math.max(...xs, lg) + pad, y0 = Math.min(...ys, lg) - pad, y1 = Math.max(...ys, lg) + pad;
    const X = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R);
    const Y = (v) => T + ((v - y0) / (y1 - y0)) * (H - T - B); // low allowed at top
    const g = el("g", {}, svg);
    for (let v = Math.ceil(x0); v <= x1; v++) { el("line", { x1: X(v), x2: X(v), y1: T, y2: H - B, class: "na-grid" }, g); const t = el("text", { x: X(v), y: H - B + 18, class: "na-ax", "text-anchor": "middle" }, g); t.textContent = v; }
    for (let v = Math.ceil(y0); v <= y1; v++) { el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: "na-grid" }, g); const t = el("text", { x: L - 8, y: Y(v) + 4, class: "na-ax", "text-anchor": "end" }, g); t.textContent = v; }
    // equal-net diagonals: off - def = c
    const clip = el("clipPath", { id: "qc" }, svg); el("rect", { x: L, y: T, width: W - L - R, height: H - T - B }, clip);
    const dg = el("g", { "clip-path": "url(#qc)" }, svg);
    for (let c = -4; c <= 4; c++) {
      const a = Math.max(x0, y0 + c), b = Math.min(x1, y1 + c);
      if (a >= b) continue;
      el("line", { x1: X(a), y1: Y(a - c), x2: X(b), y2: Y(b - c), class: c === 0 ? "na-diag0" : "na-diag" }, dg);
      const lx = Math.min(b, x1 - 0.05); if (c !== 0 && lx - c < y1 && lx - c > y0) { const t = el("text", { x: X(lx) - 4, y: Y(lx - c) - 4, class: "na-dlab", "text-anchor": "end" }, dg); t.textContent = (c > 0 ? "+" : "\u2212") + Math.abs(c); }
    }
    el("line", { x1: X(lg), x2: X(lg), y1: T, y2: H - B, class: "na-lg" }, g);
    el("line", { x1: L, x2: W - R, y1: Y(lg), y2: Y(lg), class: "na-lg" }, g);
    let t = el("text", { x: (L + W - R) / 2, y: H - 8, class: "na-axt", "text-anchor": "middle" }, g); t.textContent = "Offense ANY/A";
    t = el("text", { x: 14, y: (T + H - B) / 2, class: "na-axt", "text-anchor": "middle", transform: `rotate(-90 14 ${(T + H - B) / 2})` }, g); t.textContent = "Defense ANY/A allowed (lower is up)";
    const dots = el("g", {}, svg);
    D.teams.slice().sort((a, b) => (a.tm === cur) - (b.tm === cur)).forEach((tm) => {
      const cx = X(val(tm, "off")), cy = Y(val(tm, "def")), n = val(tm, "net");
      const gg = el("g", { class: "na-dot" + (tm.tm === cur ? " sel" : ""), tabindex: 0, role: "button", "aria-label": `${tm.tm}, net ${f2(n)}` }, dots);
      el("circle", { cx, cy, r: 13, fill: heat(n, 2.5), class: "na-c" }, gg);
      const tx = el("text", { x: cx, y: cy + 3.5, "text-anchor": "middle", class: "na-tl" }, gg); tx.textContent = tm.tm;
      el("circle", { cx, cy, r: 18, fill: "transparent" }, gg);
      const pick = () => { cur = tm.tm; render(); };
      gg.addEventListener("click", pick); gg.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
      gg.addEventListener("mousemove", (e) => tip(e, `<b>${tm.tm}</b><br>Net ${f2(n)} (${ord(rank("net", tm))})<br>Offense ${val(tm, "off").toFixed(2)} (${ord(rank("off", tm))})<br>Defense ${val(tm, "def").toFixed(2)} allowed (${ord(rank("def", tm, true))})`));
      gg.addEventListener("mouseleave", untip);
    });
  }

  function detail() {
    const t = D.teams.find((x) => x.tm === cur) || D.teams.slice().sort((a, b) => val(b, "net") - val(a, "net"))[0];
    cur = t.tm;
    const box = $("#detail");
    const parts = [...PARTS.map(([k, l]) => ({ side: "Offense", l, v: t.o_parts[k] })), ...PARTS.map(([k, l]) => ({ side: "Defense", l, v: -t.d_parts[k] }))];
    const mx = Math.max(0.8, ...parts.map((p) => Math.abs(p.v)));
    const rowsHTML = (side) => parts.filter((p) => p.side === side).map((p) => {
      const w = (Math.abs(p.v) / mx) * 50;
      return `<div class="na-pr"><span class="na-pl">${p.l}</span><span class="na-bar"><i style="${p.v >= 0 ? `left:50%;width:${w}%;background:${POS}` : `left:${50 - w}%;width:${w}%;background:${NEG}`}"></i></span><span class="na-pv">${f2(p.v)}</span></div>`;
    }).join("");
    const r = (side) => side === "o" ? t.o_rates : t.d_rates, L = D.league;
    const rateRow = (side) => `<p class="na-rates">${r(side).ypd.toFixed(2)} yds per dropback (league ${L.ypd.toFixed(2)}), TD ${r(side).td}% (${L.td}%), INT ${r(side).int}% (${L.int}%), sacked ${r(side).sk}% (${L.sk}%)</p>`;
    box.innerHTML = `
      <div class="na-dh"><h2>${t.tm} ${season}</h2><label class="zn-pick"><span class="sr">Team</span><select id="pick">${D.teams.map((x) => x.tm).sort().map((x) => `<option${x === t.tm ? " selected" : ""}>${x}</option>`).join("")}</select></label></div>
      <dl class="zn-stats na-kpis">
        <div><dt>Net</dt><dd>${f2(val(t, "net"))}</dd><dd class="na-rk">${ord(rank("net", t))}</dd></div>
        <div><dt>Offense</dt><dd>${val(t, "off").toFixed(2)}</dd><dd class="na-rk">${ord(rank("off", t))}</dd></div>
        <div><dt>Defense allowed</dt><dd>${val(t, "def").toFixed(2)}</dd><dd class="na-rk">${ord(rank("def", t, true))}</dd></div>
      </dl>
      <h3 class="na-h3">Where the offense gains or loses</h3>${rowsHTML("Offense")}${rateRow("o")}
      <h3 class="na-h3">Where the defense gains or loses</h3>${rowsHTML("Defense")}${rateRow("d").replace("sacked", "sacks")}
      <p class="hint">Parts are as played and add up to the as-played net. ${mode === "adj" ? `Against an average schedule, net would be ${f2(t.net_adj)} instead of ${f2(t.net)}.` : `Schedule adjusted, net is ${f2(t.net_adj)}.`}</p>
      <h3 class="na-h3">Net ANY/A through each week</h3><svg id="trend" viewBox="0 0 420 150" role="img" aria-label="Season-to-date net ANY/A by week"></svg>`;
    $("#pick").addEventListener("change", (e) => { cur = e.target.value; render(); });
    trend(t);
  }

  function trend(t) {
    const svg = $("#trend"), W = 420, H = 150, L = 34, R = 22, T = 10, B = 24;
    const w = t.trend.w, n = t.trend.net, lo = Math.min(-1, ...n) - 0.3, hi = Math.max(1, ...n) + 0.3, wmax = D.through;
    const X = (v) => L + ((v - 1) / Math.max(1, wmax - 1)) * (W - L - R), Y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
    for (let v = Math.ceil(lo); v <= hi; v++) { el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 0 ? "na-diag0" : "na-grid" }, svg); const tx = el("text", { x: L - 6, y: Y(v) + 4, class: "na-ax", "text-anchor": "end" }, svg); tx.textContent = v > 0 ? "+" + v : v; }
    [1, Math.round(wmax / 2), wmax].forEach((v) => { const tx = el("text", { x: X(v), y: H - 6, class: "na-ax", "text-anchor": "middle" }, svg); tx.textContent = "Wk " + v; });
    const p = el("path", { d: w.map((x, i) => (i ? "L" : "M") + X(x) + " " + Y(n[i])).join(" "), class: "na-tline" }, svg);
    window.QS.drawIn(p, 700, 0);
    w.forEach((x, i) => { const c = el("circle", { cx: X(x), cy: Y(n[i]), r: 4, class: "na-tdot" }, svg); el("circle", { cx: X(x), cy: Y(n[i]), r: 10, fill: "transparent" }, svg).addEventListener("mousemove", (e) => tip(e, `Through week ${x}: ${f2(n[i])}`)); });
    svg.addEventListener("mouseleave", untip);
  }

  function board() {
    const tb = $("#board");
    const cols = [["net", "Net"], ["off", "Offense"], ["def", "Defense allowed"], ...PARTS.map(([k, l]) => ["o_" + k, l]), ...PARTS.map(([k, l]) => ["d_" + k, l])];
    const rows = D.teams.slice().sort((a, b) => sortDir * (val(a, sortKey) - val(b, sortKey)) * (sortKey === "def" ? -1 : 1));
    const scale = (k) => (k === "net" ? 2.5 : k === "off" || k === "def" ? 1.5 : 0.8);
    const cell = (t, k) => {
      const v = val(t, k), lg = D.league.anya;
      const good = k === "def" ? lg - v : k === "off" ? v - lg : v;
      const txt = k === "off" || k === "def" ? v.toFixed(2) : f2(v);
      return `<td class="heat${k === "o_yds" || k === "d_yds" ? " gap" : ""}"><span style="background:${heat(good, scale(k))}">${txt}</span></td>`;
    };
    tb.innerHTML = `<thead><tr class="bands"><th colspan="2" class="blank"></th><th colspan="3" class="band">ANY/A</th><th colspan="4" class="band gap">Offense parts</th><th colspan="4" class="band gap">Defense parts</th></tr>
      <tr class="cols"><th class="left">#</th><th class="left">Team</th>${cols.map(([k, l]) => `<th${k === "o_yds" || k === "d_yds" ? ' class="gap"' : ""}><button type="button" class="comp-link" data-k="${k}">${l}${sortKey === k ? (sortDir < 0 ? " \u2193" : " \u2191") : ""}</button></th>`).join("")}</tr></thead>
      <tbody>${rows.map((t, i) => `<tr data-t="${t.tm}"${t.tm === cur ? ' class="sel"' : ""}><td class="left rk">${i + 1}</td><td class="left tmn">${t.tm}</td>${cols.map(([k]) => cell(t, k)).join("")}</tr>`).join("")}</tbody>`;
    tb.querySelectorAll(".comp-link").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.k; if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = -1; } board(); }));
    tb.querySelectorAll("tbody tr").forEach((tr) => tr.addEventListener("click", () => { cur = tr.dataset.t; render(); $("#detail").scrollIntoView({ behavior: "smooth", block: "nearest" }); }));
  }

  function render() {
    $("#m-season").textContent = season; $("#m-through").textContent = "Week " + D.through; $("#m-lg").textContent = D.league.anya.toFixed(2);
    $("#mode-note").textContent = mode === "adj" ? "Each team's offense and defense are adjusted for the defenses and offenses it faced, game by game." : "Numbers as played, with no adjustment for opponents.";
    quad(); detail(); board(); setURL();
  }

  function go(y) { season = y; load(y).then((d) => { D = d; render(); }); }
  window.QS.seasonToggle($("#seasons"), SEASONS, season, go);
  $("#mode").querySelectorAll("button").forEach((b) => { b.setAttribute("aria-pressed", String(b.dataset.v === mode)); b.addEventListener("click", () => { mode = b.dataset.v; $("#mode").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); render(); }); });
  go(season);
})();
