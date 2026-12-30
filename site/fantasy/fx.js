(function () {
  "use strict";
  const { el, $, ord, heat, tip, untip, POS, NEG } = window.QS;
  const SEASONS = [2026, 2025, 2024];
  const U = new URLSearchParams(location.search);
  const S = {
    season: SEASONS.includes(+U.get("season")) ? +U.get("season") : 2026,
    ppr: ["0", "0.5", "1"].includes(U.get("ppr")) ? +U.get("ppr") : 1,
    ptd: U.get("ptd") === "6" ? 6 : 4,
    pos: ["QB", "RB", "WR", "TE"].includes(U.get("pos")) ? U.get("pos") : "ALL",
    span: U.get("span") === "l4" ? "l4" : "all",
    cur: U.get("p") || null, sort: "x", dir: -1,
  };
  let D = null;
  const cache = {};
  const load = (y) => (cache[y] = cache[y] || fetch(`/data/xfp_${y}.json?v=1`).then((r) => r.json()));
  const f1 = (v) => (v == null || isNaN(v) ? "\u2013" : v.toFixed(1));
  const sg = (v) => (v > 0.05 ? "+" : v < -0.05 ? "\u2212" : "") + Math.abs(v).toFixed(1);
  // week row: [wk, rec, yds, td, pyd, ptd, int, xrec, xyds, xtd, xpyd, xptd, xint]
  const wkPts = (w, x) => { const o = x ? 6 : 0; return S.ppr * w[1 + o] + 0.1 * w[2 + o] + 6 * w[3 + o] + 0.04 * w[4 + o] + S.ptd * w[5 + o] - 2 * w[6 + o]; };
  const parts = (a) => ({ rec: S.ppr * a.rec, yds: 0.1 * (a.ryd + a.uyd), td: 6 * (a.rtd + a.utd), pyd: 0.04 * a.pyd, ptd: S.ptd * a.ptd, int: -2 * a.int, fl: -2 * a.fl });
  const sum = (o) => Object.values(o).reduce((s, v) => s + v, 0);

  function calc(r) {
    let fp, xf, g;
    if (S.span === "l4") {
      const w = r.wk.filter((x) => x[0] > D.through - 4);
      g = w.length; fp = w.reduce((s, x) => s + wkPts(x, false), 0); xf = w.reduce((s, x) => s + wkPts(x, true), 0);
    } else { g = r.g; fp = sum(parts(r.a)); xf = sum(parts(r.x)); }
    const l4 = r.wk.filter((x) => x[0] > D.through - 4);
    return { g, fp, xf, fpg: g ? fp / g : 0, xg: g ? xf / g : 0, oe: g ? (fp - xf) / g : 0, bl: g ? (fp + xf) / (2 * g) : 0, x4: l4.length ? l4.reduce((s, x) => s + wkPts(x, true), 0) / l4.length : null };
  }
  function rows() {
    return D.rows.filter((r) => S.pos === "ALL" || r.pos === S.pos).map((r) => ({ r, c: calc(r) })).filter((o) => o.c.g >= (S.span === "l4" ? 2 : 6));
  }
  function setURL() {
    const p = new URLSearchParams();
    if (S.season !== 2026) p.set("season", S.season); if (S.ppr !== 1) p.set("ppr", S.ppr); if (S.ptd !== 4) p.set("ptd", S.ptd);
    if (S.pos !== "ALL") p.set("pos", S.pos); if (S.span !== "all") p.set("span", S.span); if (S.cur) p.set("p", S.cur);
    history.replaceState(null, "", p.toString() ? "?" + p : location.pathname);
  }
  const posCol = { QB: "#c9b458", RB: "#3b93e6", WR: "#a99be6", TE: "#e46f3a" };

  function quad(R) {
    const svg = $("#quad"); svg.innerHTML = "";
    const W = 560, H = 520, L = 50, Rm = 16, T = 16, B = 46;
    const top = R.slice().sort((a, b) => b.c.xg - a.c.xg).slice(0, 80);
    const mx = Math.max(10, ...top.map((o) => Math.max(o.c.xg, o.c.fpg))) * 1.06, mn = Math.max(0, Math.min(...top.map((o) => Math.min(o.c.xg, o.c.fpg))) * 0.9);
    const X = (v) => L + ((v - mn) / (mx - mn)) * (W - L - Rm), Y = (v) => H - B - ((v - mn) / (mx - mn)) * (H - T - B);
    const step = mx - mn > 20 ? 5 : 2;
    for (let v = Math.ceil(mn / step) * step; v <= mx; v += step) {
      el("line", { x1: X(v), x2: X(v), y1: T, y2: H - B, class: "na-grid" }, svg); el("line", { x1: L, x2: W - Rm, y1: Y(v), y2: Y(v), class: "na-grid" }, svg);
      let t = el("text", { x: X(v), y: H - B + 16, class: "na-ax", "text-anchor": "middle" }, svg); t.textContent = v;
      t = el("text", { x: L - 7, y: Y(v) + 4, class: "na-ax", "text-anchor": "end" }, svg); t.textContent = v;
    }
    el("line", { x1: X(mn), y1: Y(mn), x2: X(mx), y2: Y(mx), class: "na-diag0" }, svg);
    let t = el("text", { x: (L + W - Rm) / 2, y: H - 8, class: "na-axt", "text-anchor": "middle" }, svg); t.textContent = "Expected points per game";
    t = el("text", { x: 13, y: (T + H - B) / 2, class: "na-axt", "text-anchor": "middle", transform: `rotate(-90 13 ${(T + H - B) / 2})` }, svg); t.textContent = "Actual points per game";
    const labs = new Set(top.slice().sort((a, b) => Math.abs(b.c.oe) - Math.abs(a.c.oe)).slice(0, 6).map((o) => o.r.id).concat(top.slice(0, 4).map((o) => o.r.id)));
    top.slice().sort((a, b) => (a.r.id === S.cur) - (b.r.id === S.cur)).forEach((o) => {
      const cx = X(o.c.xg), cy = Y(o.c.fpg), sel = o.r.id === S.cur;
      const g = el("g", { class: "na-dot" + (sel ? " sel" : ""), tabindex: 0, role: "button", "aria-label": `${o.r.name}, ${f1(o.c.fpg)} actual, ${f1(o.c.xg)} expected` }, svg);
      el("circle", { cx, cy, r: 3 + Math.sqrt(o.c.g) * 1.1, fill: posCol[o.r.pos], class: "na-c fx-c" }, g);
      el("circle", { cx, cy, r: 11, fill: "transparent" }, g);
      if (labs.has(o.r.id) || sel) { const tx = el("text", { x: cx + 8, y: cy - 7, class: "fx-lbl" }, g); tx.textContent = o.r.name.split(" ").slice(-1)[0]; }
      const pick = () => { S.cur = o.r.id; render(); };
      g.addEventListener("click", pick); g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
      g.addEventListener("mousemove", (e) => tip(e, `<b>${o.r.name}</b> ${o.r.pos}, ${o.r.team}<br>Actual ${f1(o.c.fpg)} per game<br>Expected ${f1(o.c.xg)}<br>Over expected ${sg(o.c.oe)}`));
      g.addEventListener("mouseleave", untip);
    });
    const lg = el("g", {}, svg); let lx = L + 8;
    ["QB", "RB", "WR", "TE"].forEach((p) => { el("circle", { cx: lx, cy: T + 8, r: 5, fill: posCol[p] }, lg); const tt = el("text", { x: lx + 9, y: T + 12, class: "na-ax" }, lg); tt.textContent = p; lx += 44; });
  }

  function detail(R) {
    const box = $("#detail");
    let o = R.find((x) => x.r.id === S.cur) || R.slice().sort((a, b) => b.c.xg - a.c.xg)[0];
    if (!o) { box.innerHTML = ""; return; }
    S.cur = o.r.id; const r = o.r, c = o.c;
    const pa = parts(r.a), px = parts(r.x);
    const lab = { rec: "Receptions", yds: "Rushing and receiving yards", td: "Rushing and receiving TDs", pyd: "Passing yards", ptd: "Passing TDs", int: "Interceptions", fl: "Fumbles lost" };
    const keys = Object.keys(lab).filter((k) => Math.abs(pa[k]) > 0.05 || Math.abs(px[k]) > 0.05);
    const mx = Math.max(1, ...keys.map((k) => Math.max(Math.abs(pa[k]), Math.abs(px[k]))));
    const bars = keys.map((k) => {
      const d = pa[k] - px[k];
      return `<div class="fx-pr"><span class="na-pl">${lab[k]}</span><span class="fx-bars"><i class="fx-x" style="width:${(Math.abs(px[k]) / mx) * 100}%"></i><i class="fx-a" style="width:${(Math.abs(pa[k]) / mx) * 100}%"></i></span><span class="na-pv">${f1(pa[k])}<small> / ${f1(px[k])}</small></span><span class="na-pv" style="color:${d >= 0 ? POS : NEG}">${sg(d)}</span></div>`;
    }).join("");
    const opp = r.pos === "QB" ? `${r.att} attempts, ${r.car} carries` : `${r.tgt} targets, ${r.car} carries, ${r.ay} air yards`;
    const rk = (k) => 1 + R.filter((x) => x.r.pos === r.pos && x.c[k] > c[k]).length;
    box.innerHTML = `
      <div class="na-dh"><h2>${r.name}</h2><label class="zn-pick"><span class="sr">Player</span><select id="pick">${R.slice().sort((a, b) => a.r.name.split(" ").slice(-1)[0].localeCompare(b.r.name.split(" ").slice(-1)[0])).map((x) => `<option value="${x.r.id}"${x.r.id === r.id ? " selected" : ""}>${x.r.name} (${x.r.pos}, ${x.r.team})</option>`).join("")}</select></label></div>
      <p class="hint">${r.pos}, ${r.team}. ${r.g} games, ${opp}.</p>
      <dl class="zn-stats na-kpis fx-kpis">
        <div><dt>Actual</dt><dd>${f1(c.fpg)}</dd><dd class="na-rk">${ord(rk("fpg"))} ${r.pos}</dd></div>
        <div><dt>Expected</dt><dd>${f1(c.xg)}</dd><dd class="na-rk">${ord(rk("xg"))} ${r.pos}</dd></div>
        <div><dt>Over expected</dt><dd>${sg(c.oe)}</dd><dd class="na-rk">per game</dd></div>
        <div><dt>Blend</dt><dd>${f1(c.bl)}</dd><dd class="na-rk">${ord(rk("bl"))} ${r.pos}</dd></div>
      </dl>
      <h3 class="na-h3">Where his points came from, season total</h3>
      <div class="fx-key"><span><i class="fx-a"></i>Actual</span><span><i class="fx-x"></i>Expected</span></div>
      ${bars}
      <h3 class="na-h3">By week</h3><svg id="trend" viewBox="0 0 420 160" role="img" aria-label="Actual and expected points by week"></svg>`;
    $("#pick").addEventListener("change", (e) => { S.cur = e.target.value; render(); });
    weekly(r);
  }

  function weekly(r) {
    const svg = $("#trend"), W = 420, H = 160, L = 30, Rm = 10, T = 10, B = 22;
    const w = r.wk, a = w.map((x) => wkPts(x, false)), x = w.map((x) => wkPts(x, true));
    const hi = Math.max(10, ...a, ...x) * 1.08, lo = Math.min(0, ...a);
    const n = D.through, bw = (W - L - Rm) / n;
    const X = (k) => L + (k - 1) * bw, Y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
    for (let v = 0; v <= hi; v += hi > 30 ? 10 : 5) { el("line", { x1: L, x2: W - Rm, y1: Y(v), y2: Y(v), class: v === 0 ? "na-diag0" : "na-grid" }, svg); const t = el("text", { x: L - 5, y: Y(v) + 4, class: "na-ax", "text-anchor": "end" }, svg); t.textContent = v; }
    for (let k = 1; k <= n; k += k === 1 ? 3 : 4) { const t = el("text", { x: X(k) + bw / 2, y: H - 5, class: "na-ax", "text-anchor": "middle" }, svg); t.textContent = "Wk " + k; }
    w.forEach((d, i) => {
      const y0 = Y(Math.max(0, a[i])), y1 = Y(Math.min(0, a[i]));
      el("rect", { x: X(d[0]) + 2, y: y0, width: Math.max(2, bw - 4), height: Math.max(1, y1 - y0), rx: 2, fill: a[i] >= x[i] ? POS : "#4a4f57" }, svg);
      el("line", { x1: X(d[0]) + 1, x2: X(d[0]) + bw - 1, y1: Y(x[i]), y2: Y(x[i]), class: "fx-xl" }, svg);
      el("rect", { x: X(d[0]), y: T, width: bw, height: H - T - B, fill: "transparent" }, svg).addEventListener("mousemove", (e) => tip(e, `Week ${d[0]}: ${f1(a[i])} actual, ${f1(x[i])} expected`));
    });
    svg.addEventListener("mouseleave", untip);
  }

  let showAll = false;
  function board(R) {
    const tb = $("#board");
    const cols = [["g", "G", 0], ["opp", "Opps", 0], ["fpg", "Actual", 1], ["xg", "Expected", 1], ["oe", "Over", 1], ["bl", "Blend", 1], ["x4", "Expected, last 4", 1], ["fp", "Actual total", 1], ["xf", "Expected total", 1]];
    const v = (o, k) => (k === "opp" ? (o.r.pos === "QB" ? o.r.att + o.r.car : o.r.tgt + o.r.car) : o.c[k] == null ? -99 : o.c[k]);
    const list = R.slice().sort((a, b) => S.dir * (v(a, S.sort === "x" ? "xg" : S.sort) - v(b, S.sort === "x" ? "xg" : S.sort)));
    const sk = S.sort === "x" ? "xg" : S.sort;
    const oeScale = 4;
    tb.innerHTML = `<thead><tr class="cols"><th class="left">#</th><th class="left">Player</th><th class="left">Pos</th>${cols.map(([k, l]) => `<th><button type="button" class="comp-link" data-k="${k}">${l}${sk === k ? (S.dir < 0 ? " \u2193" : " \u2191") : ""}</button></th>`).join("")}</tr></thead>
      <tbody>${(showAll ? list : list.slice(0, 60)).map((o, i) => `<tr data-id="${o.r.id}"${o.r.id === S.cur ? ' class="sel"' : ""}><td class="left rk">${i + 1}</td><td class="left tmn">${o.r.name}<span class="tm">${o.r.team}</span></td><td class="left fx-pos"><i style="background:${posCol[o.r.pos]}"></i>${o.r.pos}</td>
        <td>${o.c.g}</td><td>${v(o, "opp")}</td><td>${f1(o.c.fpg)}</td><td>${f1(o.c.xg)}</td><td class="heat"><span style="background:${heat(o.c.oe, oeScale)}">${sg(o.c.oe)}</span></td><td>${f1(o.c.bl)}</td><td>${f1(o.c.x4)}</td><td>${f1(o.c.fp)}</td><td>${f1(o.c.xf)}</td></tr>`).join("")}</tbody>`;
    const more = $("#more"); more.hidden = list.length <= 60; more.textContent = showAll ? "Show top 60" : `Show all ${list.length}`;
    more.onclick = () => { showAll = !showAll; board(rows()); };
    tb.querySelectorAll(".comp-link").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.k; if (sk === k) S.dir *= -1; else { S.sort = k; S.dir = -1; } board(rows()); }));
    tb.querySelectorAll("tbody tr").forEach((tr) => tr.addEventListener("click", () => { S.cur = tr.dataset.id; render(); $("#detail").scrollIntoView({ behavior: "smooth", block: "nearest" }); }));
  }

  function render() {
    const R = rows();
    $("#m-season").textContent = S.season; $("#m-through").textContent = "Week " + D.through; $("#m-n").textContent = R.length;
    quad(R); detail(R); board(R); setURL();
  }
  function tog(id, key, num) {
    const box = $("#" + id);
    box.querySelectorAll("button").forEach((b) => {
      b.setAttribute("aria-pressed", String(String(S[key]) === b.dataset.v));
      b.addEventListener("click", () => { S[key] = num ? +b.dataset.v : b.dataset.v; box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); render(); });
    });
  }
  tog("ppr", "ppr", true); tog("ptd", "ptd", true); tog("pos", "pos", false); tog("span", "span", false);
  const go = (y) => { S.season = y; load(y).then((d) => { D = d; render(); }); };
  window.QS.seasonToggle($("#seasons"), SEASONS, S.season, go);
  go(S.season);
})();
