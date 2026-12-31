(function () {
  "use strict";
  const { $, tip, untip, heat } = window.QS;
  const U = new URLSearchParams(location.search);
  const S = { opp: U.get("opp") !== "0", min: +(U.get("min") || 100), bs: "pvar", bd: -1, hi: null, m: U.get("m") === "epa" ? "epa" : "pva" };
  let D;
  const f3 = (v) => (v == null ? "\u2013" : (v >= 0 ? "+" : "\u2212") + Math.abs(v).toFixed(3));
  const f2 = (v, d = 2) => (v == null ? "\u2013" : (v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(d));
  const sg = (v, d = 2) => (v == null ? "\u2013" : (v >= 0 ? "+" : "\u2212") + Math.abs(v).toFixed(d));
  const yrs = (s) => (s.length === 1 ? `${s[0]}` : `${s[0]}\u2013${String(s[s.length - 1]).slice(2)}`);
  const NS = "http://www.w3.org/2000/svg";
  const PV = (r, k) => (S.opp ? r[k] : r[k + "0"]);
  const rows = () => D.rows.filter((r) => r.db >= S.min).map((r) => ({ ...r, pva: PV(r, "pva"), pvar: PV(r, "pvar"), pvadb: PV(r, "pvadb"), reg_pvadb: PV(r, "reg_pvadb") }));

  function scatter() {
    const svg = $("#scatter"); svg.innerHTML = "";
    const R = rows(), W = 760, H = 520, L = 56, B = 44, T = 14, Rr = 20;
    const lo = -0.15, hi = 0.3, ylo = -0.25;
    const X = (v) => L + ((v - lo) / (hi - lo)) * (W - L - Rr), Y = (v) => H - B - ((v - ylo) / (hi - ylo)) * (H - B - T);
    const ticks = [-0.1, 0, 0.1, 0.2, 0.3], yt = [-0.2, -0.1, 0, 0.1, 0.2, 0.3];
    let s = yt.map((t) => `<line x1="${L}" x2="${W - Rr}" y1="${Y(t)}" y2="${Y(t)}" class="${t === 0 ? "ah-zero" : "ah-grid"}"/><text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end" class="na-ax">${sg(t, 1)}</text>`).join("") + ticks.map((t) => `<line x1="${X(t)}" x2="${X(t)}" y1="${T}" y2="${H - B}" class="${t === 0 ? "ah-zero" : "ah-grid"}"/><text x="${X(t)}" y="${H - B + 18}" text-anchor="middle" class="na-ax">${sg(t, 1)}</text>`).join("");
    s += `<line x1="${X(lo)}" y1="${Y(lo)}" x2="${X(hi)}" y2="${Y(hi)}" class="po-diag"/>`;
    s += `<text x="${(L + W - Rr) / 2}" y="${H - 6}" text-anchor="middle" class="na-ax">Regular season, same years (${S.m === "pva" ? "PVA" : "EPA"} per dropback)</text><text transform="translate(14 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle" class="na-ax">Playoffs</text>`;
    s += `<text x="${X(-0.12)}" y="${Y(0.27)}" class="po-zone">Better in the playoffs</text><text x="${X(0.12)}" y="${Y(-0.2)}" class="po-zone">Worse in the playoffs</text>`;
    svg.innerHTML = s;
    const mx = Math.max(...R.map((r) => r.db));
    const gap = (r) => (S.m === "pva" ? r.pvadb - r.reg_pvadb : r.epadb - r.reg_epadb);
    const label = new Set(R.slice().sort((a, b) => Math.abs(gap(b)) * Math.sqrt(b.db) - Math.abs(gap(a)) * Math.sqrt(a.db)).slice(0, 10).map((r) => r.id).concat(R.filter((r) => r.db >= 700).map((r) => r.id)));
    const labs = [], allDots = [];
    R.slice().sort((a, b) => b.db - a.db).forEach((r) => {
      const pv = S.m === "pva" ? r.pvadb : r.epadb, rv = S.m === "pva" ? r.reg_pvadb : r.reg_epadb, cx = X(Math.max(lo, Math.min(hi, rv))), cy = Y(Math.max(ylo, Math.min(hi, pv))), rad = 4 + 10 * Math.sqrt(r.db / mx), d = pv - rv;
      const g = document.createElementNS(NS, "g"); g.setAttribute("class", "po-dot" + (S.hi === r.id ? " on" : "")); g.setAttribute("tabindex", "0");
      g.innerHTML = `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="${heat(d, 0.12)}" class="ah-c"/>`; const ln = r.name.split(" ").slice(-1)[0], dup = R.filter((x) => x.name.split(" ").slice(-1)[0] === ln).length > 1; const o = { cx, cy, rad, t: dup ? `${r.name[0]}. ${ln}` : ln }; allDots.push(o); if (label.has(r.id)) labs.push(o);
      g.addEventListener("mousemove", (e) => tip(e, `<b>${r.name}</b>, ${yrs(r.seasons)}<br>${S.m === "pva" ? "PVA" : "EPA"} per dropback: playoffs ${f3(pv)} on ${r.db} dropbacks, ${r.w}\u2013${r.l}<br>Regular season ${f3(rv)}; difference ${f3(d)}`));
      g.addEventListener("mouseleave", untip);
      const go = () => { S.hi = r.id; scatter(); board(); const tr = document.querySelector(`#board tr[data-id="${r.id}"]`); if (tr) tr.scrollIntoView({ behavior: "smooth", block: "center" }); };
      g.addEventListener("click", go); g.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
      svg.appendChild(g);
    });
    const placed = [], dots = allDots; const out = labs.map((l) => { const w = l.t.length * 6.2; const cands = [[l.cx + l.rad + 4, l.cy, "start"], [l.cx + l.rad + 2, l.cy + l.rad + 10, "start"], [l.cx + l.rad + 2, l.cy - l.rad - 6, "start"], [l.cx - l.rad - 4, l.cy, "end"]]; const free = (c) => { const x0 = c[2] === "end" ? c[0] - w : c[0]; return !placed.some((p) => Math.abs(p.y - c[1]) < 13 && x0 < p.x1 && x0 + w > p.x0) && !dots.some((d) => d !== l && d.cx + d.rad > x0 && d.cx - d.rad < x0 + w && Math.abs(d.cy - c[1]) < d.rad + 5); }; const c = cands.find(free) || cands[0]; const x0 = c[2] === "end" ? c[0] - w : c[0]; placed.push({ x0, x1: x0 + w, y: c[1] }); return `<text x="${c[0]}" y="${c[1] + 4}" text-anchor="${c[2]}" class="po-lab">${l.t}</text>`; });
    const lg2 = document.createElementNS(NS, "g"); lg2.innerHTML = out.join(""); svg.appendChild(lg2);
  }

  function board() {
    const tb = $("#board");
    const cols = [["gp", "G"], ["wl", "W\u2013L"], ["sbw", "Super Bowls"], ["db", "Dropbacks"], ["pvar", "Over replacement"], ["pva", "PVA"], ["pvadb", "PVA/db"], ["pdiff", "PVA/db minus reg."], ["epadb", "EPA/db"], ["epa", "Total EPA"], ["anya", "ANY/A"], ["sr", "Success"], ["cpoe", "CPOE"], ["wpa", "WPA"], ["wpag", "WPA/game"], ["cmp", "Cmp\u2013Att"], ["yds", "Yards"], ["td", "TD"], ["int", "INT"], ["sk", "Sacks"], ["reg_epadb", "Reg. EPA/db"], ["diff", "Playoff minus reg."], ["adiff", "ANY/A minus reg."]];
    const v = (r, k) => ({ pdiff: r.pvadb - r.reg_pvadb, wl: r.w / Math.max(1, r.w + r.l), diff: r.epadb - r.reg_epadb, adiff: r.anya - r.reg_anya, cmp: r.cmp / Math.max(1, r.att) }[k] ?? r[k]);
    const R = rows().sort((a, b) => S.bd * ((v(a, S.bs) ?? -99) - (v(b, S.bs) ?? -99)));
    const lg = D.league;
    tb.innerHTML = `<thead><tr class="bands"><th colspan="6"></th><th colspan="4" class="band">Playoff value</th><th colspan="8" class="band">Playoff efficiency</th><th colspan="5" class="band">Passing</th><th colspan="3" class="band">Against his regular season</th></tr>
      <tr class="cols"><th class="left">QB</th><th class="left">Seasons</th>${cols.map(([k, l]) => `<th><button type="button" class="comp-link" data-k="${k}">${l}${S.bs === k ? (S.bd < 0 ? " \u2193" : " \u2191") : ""}</button></th>`).join("")}</tr></thead>
      <tbody>${R.map((r) => `<tr data-id="${r.id}"${S.hi === r.id ? ' class="sel"' : ""}><td class="left tmn">${r.name}<span class="tm">${r.team}</span></td><td class="left">${yrs(r.seasons)} <span class="tm">${r.seasons.length} season${r.seasons.length === 1 ? "" : "s"}</span></td>
        <td>${r.gp}</td><td>${r.w}\u2013${r.l}</td><td>${r.sba ? `${r.sbw}\u2013${r.sba - r.sbw}` : "\u2013"}</td><td>${r.db}</td><td class="heat"><span style="background:${heat(r.pvar, 250)}">${f2(r.pvar, 1)}</span></td><td class="po-pva" data-id="${r.id}">${f2(r.pva, 1)}</td><td class="heat"><span style="background:${heat(r.pvadb, 0.15)}">${f3(r.pvadb)}</span></td><td class="heat"><span style="background:${heat(r.pvadb - r.reg_pvadb, 0.1)}">${f3(r.pvadb - r.reg_pvadb)}</span></td>
        <td class="heat"><span style="background:${heat(r.epadb - lg.epadb, 0.15)}">${f3(r.epadb)}</span></td><td>${f2(r.epa, 1)}</td>
        <td class="heat"><span style="background:${heat(r.anya - lg.anya, 1.5)}">${f2(r.anya)}</span></td><td>${(r.sr * 100).toFixed(1)}%</td><td>${r.cpoe == null ? "\u2013" : sg(r.cpoe, 1)}</td>
        <td class="heat"><span style="background:${heat(r.wpag, 0.15)}">${sg(r.wpa)}</span></td><td>${sg(r.wpag, 3)}</td>
        <td>${r.cmp}\u2013${r.att}</td><td>${r.yds.toLocaleString()}</td><td>${r.td}</td><td>${r.int}</td><td>${r.sk}</td>
        <td>${f3(r.reg_epadb)}</td><td class="heat"><span style="background:${heat(r.epadb - r.reg_epadb, 0.12)}">${f3(r.epadb - r.reg_epadb)}</span></td><td>${sg(r.anya - r.reg_anya)}</td></tr>`).join("")}</tbody>`;
    tb.querySelectorAll(".comp-link").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.k; if (S.bs === k) S.bd *= -1; else { S.bs = k; S.bd = -1; } board(); }));
    tb.querySelectorAll("tbody tr").forEach((tr) => tr.addEventListener("click", () => { S.hi = tr.dataset.id; scatter(); board(); }));
    const PL = { raw: "Raw EPA", yac: "YAC (1/3 to expected)", drops: "Drops and dropped interceptions", fum: "Fumble luck", base: "Situation baseline", sched: "Opponents", pen: "Pass interference and erased plays" };
    tb.querySelectorAll(".po-pva").forEach((td) => { const r = R.find((x) => x.id === td.dataset.id); td.addEventListener("mousemove", (e) => tip(e, `<b>${r.name}</b>, playoff PVA ${f2(r.pva, 1)}<br>${Object.entries(PL).filter(([k]) => S.opp || k !== "sched").map(([k, l]) => `${l}: ${sg(r.parts[k], 1)}`).join("<br>")}${S.opp ? "" : "<br><i>Opponent adjustment off</i>"}<br>Over replacement: ${f2(r.pvar, 1)}`)); td.addEventListener("mouseleave", untip); });
    $("#m-n").textContent = R.length;
  }

  const ob = $("#opp"); ob.querySelectorAll("button").forEach((x) => { x.setAttribute("aria-pressed", String((x.dataset.v === "1") === S.opp)); x.addEventListener("click", () => { S.opp = x.dataset.v === "1"; ob.querySelectorAll("button").forEach((y) => y.setAttribute("aria-pressed", String(y === x))); $("#rep").textContent = Math.abs(S.opp ? D.rep : D.rep0).toFixed(3); const p = new URLSearchParams(location.search); S.opp ? p.delete("opp") : p.set("opp", "0"); history.replaceState(null, "", p.toString() ? "?" + p : location.pathname); scatter(); board(); }); });
  const mt = $("#metric"); mt.querySelectorAll("button").forEach((x) => { x.setAttribute("aria-pressed", String(x.dataset.v === S.m)); x.addEventListener("click", () => { S.m = x.dataset.v; mt.querySelectorAll("button").forEach((y) => y.setAttribute("aria-pressed", String(y === x))); scatter(); }); });
  const mb = $("#min");
  mb.querySelectorAll("button").forEach((x) => { x.setAttribute("aria-pressed", String(+x.dataset.v === S.min)); x.addEventListener("click", () => { S.min = +x.dataset.v; mb.querySelectorAll("button").forEach((y) => y.setAttribute("aria-pressed", String(y === x))); const p = new URLSearchParams(); if (S.min !== 100) p.set("min", S.min); history.replaceState(null, "", p.toString() ? "?" + p : location.pathname); scatter(); board(); }); });
  fetch("/data/playoffs_qb.json?v=3").then((r) => r.json()).then((d) => {
    D = d; $("#m-lg").textContent = f3(d.league.epadb); $("#m-t").textContent = d.through;
    $("#lg-po").textContent = f3(d.league.epadb); $("#rep").textContent = Math.abs(S.opp ? d.rep : d.rep0).toFixed(3); $("#lg-reg").textContent = f3(d.league.reg_epadb);
    scatter(); board();
  });
})();
