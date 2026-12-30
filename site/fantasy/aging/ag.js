(function () {
  "use strict";
  const { el, $, tip, untip, POS, NEG } = window.QS;
  const U = new URLSearchParams(location.search);
  const S = { pos: ["RB", "WR", "TE", "QB"].includes(U.get("pos")) ? U.get("pos") : "RB", band: ["0", "1", "2+"].includes(U.get("band")) ? U.get("band") : "all", sort: "proj", dir: -1 };
  const BC = { "0": "#70757d", "1": "#3b93e6", "2+": "#c9b458" };
  const BL = { "0": "No top-12", "1": "One top-12", "2+": "Two or more" };
  let D;
  const sg = (v) => (v > 0.05 ? "+" : v < -0.05 ? "\u2212" : "") + Math.abs(v).toFixed(1);

  function axes(svg, bins, lo, hi, ylab) {
    const W = 560, H = 360, L = 48, R = 14, T = 16, B = 40;
    const X = (i) => L + (i + 0.5) * ((W - L - R) / bins.length), Y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
    for (let v = Math.ceil(lo); v <= hi; v++) { el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 0 ? "na-diag0" : "na-grid" }, svg); const t = el("text", { x: L - 7, y: Y(v) + 4, class: "na-ax", "text-anchor": "end" }, svg); t.textContent = v > 0 ? "+" + v : v; }
    bins.forEach((b, i) => { const t = el("text", { x: X(i), y: H - B + 17, class: "na-ax", "text-anchor": "middle" }, svg); t.textContent = b.replace("23-", "23 and under").replace("32+", "32 and up"); });
    const t = el("text", { x: 13, y: (T + H - B) / 2, class: "na-axt", "text-anchor": "middle", transform: `rotate(-90 13 ${(T + H - B) / 2})` }, svg); t.textContent = ylab;
    const t2 = el("text", { x: (L + W - R) / 2, y: H - 4, class: "na-axt", "text-anchor": "middle" }, svg); t2.textContent = "Age at the start of the season";
    return { X, Y };
  }

  function curve() {
    const svg = $("#curve"); svg.innerHTML = "";
    const C = D.curves[S.pos], bins = D.bins;
    const all = Object.values(C).flat().filter((p) => p.n >= 5).map((p) => p.d);
    const lo = Math.min(-2, Math.floor(Math.min(...all))), hi = Math.max(1, Math.ceil(Math.max(...all)));
    const { X, Y } = axes(svg, bins, lo, hi, "Change in points per game");
    const bands = S.band === "all" ? ["0", "1", "2+"] : [S.band];
    bands.forEach((b) => {
      const pts = C[b].filter((p) => p.n >= 5).map((p) => ({ ...p, i: bins.indexOf(p.ab) }));
      if (pts.length > 1) { const path = el("path", { d: pts.map((p, k) => (k ? "L" : "M") + X(p.i) + " " + Y(p.d)).join(" "), class: "ag-line", stroke: BC[b] }, svg); window.QS.drawIn(path, 600, 0); }
      pts.forEach((p) => {
        const c = el("circle", { cx: X(p.i), cy: Y(p.d), r: 3 + Math.sqrt(p.n) * 0.55, fill: p.n >= 10 ? BC[b] : "var(--bg)", stroke: BC[b], "stroke-width": 2 }, svg);
        c.addEventListener("mousemove", (e) => tip(e, `<b>${BL[b]}, age ${p.ab}</b><br>${sg(p.d)} points per game next season<br>From ${p.lvl} on average<br>${p.n} player seasons`));
        c.addEventListener("mouseleave", untip);
      });
    });
    const lg = el("g", {}, svg); let lx = 60;
    ["0", "1", "2+"].forEach((b) => { el("circle", { cx: lx, cy: 22, r: 5, fill: BC[b], opacity: bands.includes(b) ? 1 : 0.3 }, lg); const t = el("text", { x: lx + 9, y: 26, class: "na-ax" }, lg); t.textContent = BL[b]; lx += 112; });
  }

  function split() {
    const svg = $("#split"); svg.innerHTML = "";
    const R = D.role[S.pos].filter((p) => p.n >= 5), bins = D.bins;
    const vals = R.flatMap((p) => [p.dx, p.doe]);
    const lo = Math.min(-2, Math.floor(Math.min(...vals))), hi = Math.max(1, Math.ceil(Math.max(...vals)));
    const { X, Y } = axes(svg, bins, lo, hi, "Change in points per game");
    const bw = ((560 - 62) / bins.length) * 0.3;
    R.forEach((p) => {
      const i = bins.indexOf(p.ab);
      [["dx", POS, -1, "Role (expected points)"], ["doe", "#e46f3a", 1, "Efficiency (over expected)"]].forEach(([k, col, side, lab]) => {
        const v = p[k], y0 = Y(Math.max(0, v)), y1 = Y(Math.min(0, v));
        const r = el("rect", { x: X(i) + (side < 0 ? -bw - 1 : 1), y: y0, width: bw, height: Math.max(1, y1 - y0), rx: 2, fill: col, opacity: p.n >= 10 ? 1 : 0.45 }, svg);
        r.addEventListener("mousemove", (e) => tip(e, `<b>Age ${p.ab}</b><br>${lab}: ${sg(v)} per game<br>${p.n} player seasons`)); r.addEventListener("mouseleave", untip);
      });
    });
    const lg = el("g", {}, svg);
    [["Role", POS, 60], ["Efficiency", "#e46f3a", 140]].forEach(([l, c, x]) => { el("rect", { x, y: 17, width: 10, height: 10, rx: 2, fill: c }, lg); const t = el("text", { x: x + 15, y: 26, class: "na-ax" }, lg); t.textContent = l; });
  }

  function board() {
    const tb = $("#board");
    let rows = D.players.filter((p) => p.pos === S.pos && (S.band === "all" || p.band === S.band));
    const cols = [["age", "Age"], ["t12", "Top-12 finishes"], ["g", "G"], ["fp", "2026"], ["x", "Expected"], ["oe", "Over"], ["proj", "2027 projection"], ["d", "Change"], ["eff", "Efficiency's push"]];
    rows.sort((a, b) => S.dir * (a[S.sort] - b[S.sort]));
    tb.innerHTML = `<thead><tr class="cols"><th class="left">#</th><th class="left">Player</th>${cols.map(([k, l]) => `<th><button type="button" class="comp-link" data-k="${k}">${l}${S.sort === k ? (S.dir < 0 ? " \u2193" : " \u2191") : ""}</button></th>`).join("")}</tr></thead>
      <tbody>${rows.map((p, i) => `<tr><td class="left rk">${i + 1}</td><td class="left tmn">${p.name}<span class="tm">${p.team}</span></td><td>${p.age}</td><td><span class="ag-band" style="border-color:${BC[p.band]}">${p.t12}</span></td><td>${p.g}</td><td>${p.fp.toFixed(1)}</td><td>${p.x.toFixed(1)}</td>
        <td class="heat"><span style="background:${window.QS.heat(p.oe, 4)}">${sg(p.oe)}</span></td><td><b>${p.proj.toFixed(1)}</b></td><td class="heat"><span style="background:${window.QS.heat(p.d, 5)}">${sg(p.d)}</span></td><td>${sg(p.eff)}</td></tr>`).join("")}</tbody>`;
    tb.querySelectorAll(".comp-link").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.k; if (S.sort === k) S.dir *= -1; else { S.sort = k; S.dir = -1; } board(); }));
  }

  function render() {
    $("#m-through").textContent = "Week " + D.through + ", 2026";
    curve(); split(); board();
    const p = new URLSearchParams(); if (S.pos !== "RB") p.set("pos", S.pos); if (S.band !== "all") p.set("band", S.band);
    history.replaceState(null, "", p.toString() ? "?" + p : location.pathname);
  }
  ["pos", "band"].forEach((id) => {
    const box = $("#" + id);
    box.querySelectorAll("button").forEach((b) => { b.setAttribute("aria-pressed", String(S[id] === b.dataset.v)); b.addEventListener("click", () => { S[id] = b.dataset.v; box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); render(); }); });
  });
  fetch("/data/aging_2026.json?v=1").then((r) => r.json()).then((d) => { D = d; render(); });
})();
