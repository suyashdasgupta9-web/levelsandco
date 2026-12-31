(function () {
  "use strict";
  const { el, $, tip, untip, heat } = window.QS;
  const U = new URLSearchParams(location.search);
  const S = { pos: ["RB", "WR", "TE", "QB"].includes(U.get("pos")) ? U.get("pos") : "RB", perf: U.get("perf") || "Top 6", vol: U.get("vol") || "All", sort: "p1", dir: -1, sel: null };
  const SC = ["#bcdcf7", "#8fc1f0", "#5aa3e8", "#2f7fd0", "#1d5aa0"];
  let D;
  const pct = (v) => Math.round(v * 100) + "%";
  const lvl = () => (D.th[S.pos] === 24 ? "top 24" : "top 12");
  const cells = () => D.tables[S.pos].filter((r) => r.perf === S.perf && r.vol === S.vol);

  function curve() {
    const svg = $("#curve"); svg.innerHTML = "";
    const W = 560, H = 360, L = 48, R = 18, T = 34, B = 40;
    const X = (k) => L + ((k - 1) / 4) * (W - L - R), Y = (v) => T + (1 - v) * (H - T - B);
    [0, 0.25, 0.5, 0.75, 1].forEach((v) => { el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: v === 0.5 ? "na-diag0" : "na-grid" }, svg); const t = el("text", { x: L - 7, y: Y(v) + 4, class: "na-ax", "text-anchor": "end" }, svg); t.textContent = pct(v); });
    [1, 2, 3, 4, 5].forEach((k) => { const t = el("text", { x: X(k), y: H - B + 17, class: "na-ax", "text-anchor": "middle" }, svg); t.textContent = k === 1 ? "Next season" : "+" + k; });
    const t = el("text", { x: (L + W - R) / 2, y: H - 4, class: "na-axt", "text-anchor": "middle" }, svg); t.textContent = "Seasons after the band";
    cells().forEach((c, i) => {
      const path = el("path", { d: c.p.map((v, k) => (k ? "L" : "M") + X(k + 1) + " " + Y(v)).join(" "), class: "ag-line", stroke: SC[i] }, svg); window.QS.drawIn(path, 600, i * 60);
      c.p.forEach((v, k) => { const d = el("circle", { cx: X(k + 1), cy: Y(v), r: 4.5, fill: SC[i], stroke: "var(--bg)", "stroke-width": 1.5 }, svg); el("circle", { cx: X(k + 1), cy: Y(v), r: 10, fill: "transparent" }, svg).addEventListener("mousemove", (e) => tip(e, `<b>Age ${c.stage}</b><br>${pct(v)} still ${lvl()} ${k === 0 ? "next season" : k + 1 + " seasons later"}<br>${c.n} players in this group`)); });
    });
    svg.addEventListener("mouseleave", untip);
    let lx = L; cells().forEach((c, i) => { el("rect", { x: lx, y: 10, width: 14, height: 4, rx: 2, fill: SC[i] }, svg); const tt = el("text", { x: lx + 19, y: 16, class: "na-ax" }, svg); tt.textContent = c.stage; lx += c.stage.length * 6.2 + 34; });
    $("#c-hint").textContent = `${S.pos === "QB" ? "Quarterbacks" : S.pos === "RB" ? "Running backs" : S.pos === "WR" ? "Receivers" : "Tight ends"} ranked ${S.perf === "Below 36" ? "outside the top 36" : S.perf.replace("-", " to ").toLowerCase()} per game over two seasons${S.vol === "All" ? "" : ", " + S.vol.toLowerCase()}: the share still ${lvl()} per game each season after, by age.`;
  }

  function grid() {
    const g = $("#grid");
    g.innerHTML = `<thead><tr class="cols"><th class="left">Age</th>${[1, 2, 3, 4, 5].map((k) => `<th>${k === 1 ? "Next" : "+" + k}</th>`).join("")}<th>Starter years</th><th>Players</th></tr></thead>
      <tbody>${cells().map((c) => `<tr><td class="left">${c.stage}</td>${c.p.map((v) => `<td class="heat"><span style="background:${heat((v - 0.5) * 4, 2)}">${pct(v)}</span></td>`).join("")}<td><b>${c.yrs.toFixed(1)}</b></td><td class="ag-n">${c.n}</td></tr>`).join("")}</tbody>`;
  }

  function board() {
    const tb = $("#board");
    const rows = D.players.filter((p) => p.pos === S.pos);
    const RD = { R1: 1, R2: 2, R3: 3, "Day3/UDFA": 4 };
    const v = (p, k) => (k === "drop" ? (p.drop == null ? 9 : p.drop) : k === "perf" ? -D.perf.indexOf(p.perf) : k === "rd" ? -RD[p.rd] : p[k]);
    rows.sort((a, b) => S.dir * (v(a, S.sort) - v(b, S.sort)));
    const cols = [["age", "Age"], ["exp", "Yr"], ["rd", "Drafted"], ["perf", "Band"], ["ppg2", "Last 2 seasons"], ["ppg", "2026"], ["yrs", "Starter years"], ["drop", "Under 50%"], ["p1", "2027"], ["p2", "2028"], ["p3", "2029"]];
    tb.innerHTML = `<thead><tr class="cols"><th class="left">#</th><th class="left">Player</th>${cols.map(([k, l]) => `<th${k === "perf" ? ' class="left"' : ""}><button type="button" class="comp-link" data-k="${k}">${l}${S.sort === k ? (S.dir < 0 ? " \u2193" : " \u2191") : ""}</button></th>`).join("")}</tr></thead>
      <tbody>${rows.map((p, i) => `<tr data-id="${p.id}"${p.id === S.sel ? ' class="sel"' : ""}><td class="left rk">${i + 1}</td><td class="left tmn">${p.name}</td><td>${p.age}</td><td>${p.exp}</td><td class="ag-n">${p.rd === "Day3/UDFA" ? "Day 3 or UDFA" : "Round " + p.rd.slice(1)}</td><td class="left ag-bd">${p.perf === "Below 36" ? "Outside 36" : p.perf.replace("-", " to ")}<span>${p.vol.replace(" workload", "")}</span></td><td>${p.ppg2.toFixed(1)}</td><td>${p.ppg.toFixed(1)}</td>
        <td class="heat"><span style="background:${heat((p.yrs - 2.5) / 1.2, 2)}">${p.yrs.toFixed(1)}</span></td><td>${p.drop == null ? "Not within 5" : p.drop === 1 ? "2027" : 2026 + p.drop}</td><td><b>${p.p1.toFixed(1)}</b></td><td>${p.p2.toFixed(1)}</td><td>${p.p3.toFixed(1)}</td></tr>`).join("")}</tbody>`;
    tb.querySelectorAll(".comp-link").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.k; if (S.sort === k) S.dir *= -1; else { S.sort = k; S.dir = k === "drop" || k === "age" ? 1 : -1; } board(); }));
    tb.querySelectorAll("tbody tr").forEach((tr) => tr.addEventListener("click", () => {
      const p = D.players.find((x) => x.id === tr.dataset.id); S.sel = p.id; S.perf = p.perf; S.vol = p.vol; syncToggles(); render();
      document.querySelector(".ag-charts").scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }

  function syncToggles() { ["pos", "perf", "vol"].forEach((id) => $("#" + id).querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(S[id] === b.dataset.v)))); }
  function render() {
    $("#m-through").textContent = "Week " + D.through + ", 2026";
    curve(); grid(); board();
    const p = new URLSearchParams(); if (S.pos !== "RB") p.set("pos", S.pos); if (S.perf !== "Top 6") p.set("perf", S.perf); if (S.vol !== "All") p.set("vol", S.vol);
    history.replaceState(null, "", p.toString() ? "?" + p : location.pathname);
  }
  ["pos", "perf", "vol"].forEach((id) => $("#" + id).querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { S[id] = b.dataset.v; syncToggles(); render(); })));
  fetch("/data/bands_2026.json?v=3").then((r) => r.json()).then((d) => { D = d; syncToggles(); render(); });
})();
