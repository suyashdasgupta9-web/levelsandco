(function () {
  "use strict";
  const { $, tip, untip, heat } = window.QS;
  const U = new URLSearchParams(location.search);
  const S = { s: +(U.get("s") || 2026), cur: U.get("t"), bs: "epa", bd: -1 };
  const COL = { 1: "#3b93e6", 4: "#4fb89a", 2: "#d6b04a", 3: "#b48ae6", 0: "#e46f3a", 5: "#8a9099" };
  const LAB = { motion: "Motion", play_action: "Play action", rpo: "RPO", screen: "Screens", under_center: "Under center", pistol: "Pistol", heavy: "Two or more backs", empty: "Empty backfield", no_huddle: "No huddle", pass_oe: "Pass rate over expected", adot: "Depth of target", outside_run: "Outside runs", gun_run: "Runs from gun or pistol", on_move: "QB on the move" };
  const NOTE = { play_action: "of dropbacks", screen: "of passes", pass_oe: "early downs", adot: "yards", outside_run: "of runs", gun_run: "of runs", on_move: "of dropbacks" };
  let D, F;
  const fv = (k, v) => (k === "adot" ? v.toFixed(1) : k === "pass_oe" ? (v >= 0 ? "+" : "\u2212") + Math.abs(v * 100).toFixed(1) + " pts" : Math.round(v * 100) + "%");
  const f3 = (v) => (v >= 0 ? "+" : "\u2212") + Math.abs(v).toFixed(3);
  const key = (r) => r.t + r.s;
  const fam = (id) => D.fams.find((f) => f.id === id);
  function setURL() { const p = new URLSearchParams(); if (S.s !== 2026) p.set("s", S.s); if (S.cur) p.set("t", S.cur); history.replaceState(null, "", p.toString() ? "?" + p : location.pathname); }
  const curRow = () => D.rows.find((r) => r.s === S.s && r.t === S.cur) || D.rows.filter((r) => r.s === S.s).sort((a, b) => b.epa - a.epa)[0];

  function legend() { $("#legend").innerHTML = $("#legend2").innerHTML = D.fams.map((f) => `<span><i style="background:${COL[f.id]}"></i>${f.name}</span>`).join(""); }

  function map() {
    const svg = $("#map"), W = 640, H = 520, P = 30;
    const xs = D.rows.map((r) => r.x), ys = D.rows.map((r) => r.y);
    const q = (arr, p) => { const a = arr.slice().sort((m, n) => m - n); return a[Math.floor(p * (a.length - 1))]; };
    const x0 = q(xs, 0.01) - 0.4, x1 = q(xs, 0.99) + 0.4, y0 = q(ys, 0.01) - 0.4, y1 = q(ys, 0.97) + 0.4;
    const cl = (v, a, b) => Math.max(a, Math.min(b, v));
    const X = (v) => P + ((cl(v, x0, x1) - x0) / (x1 - x0)) * (W - 2 * P), Y = (v) => H - P - ((cl(v, y0, y1) - y0) / (y1 - y0)) * (H - 2 * P);
    const c = curRow();
    let s = `<line x1="${X(0)}" x2="${X(0)}" y1="${P / 2}" y2="${H - P / 2}" class="ah-grid"/><line x1="${P / 2}" x2="${W - P / 2}" y1="${Y(0)}" y2="${Y(0)}" class="ah-grid"/>`;
    s += `<text x="${P}" y="${H - 8}" class="na-ax">\u2190 Shotgun, RPO, tempo</text><text x="${W - P}" y="${H - 8}" text-anchor="end" class="na-ax">Under center, play action \u2192</text><text x="${P}" y="14" class="na-ax">\u2191 Pistol, outside runs, motion</text>`;
    const same = c && c.caller ? D.rows.filter((r) => r.caller === c.caller).sort((a, b) => a.s - b.s) : [];
    if (same.length > 1) s += `<polyline points="${same.map((r) => `${X(r.x)},${Y(r.y)}`).join(" ")}" class="sc-path"/>`;
    D.rows.filter((r) => r.s !== S.s).forEach((r) => (s += `<circle cx="${X(r.x)}" cy="${Y(r.y)}" r="3" fill="${COL[r.fam]}" opacity="0.18"/>`));
    same.filter((r) => r.s !== S.s).forEach((r) => (s += `<circle cx="${X(r.x)}" cy="${Y(r.y)}" r="5" fill="${COL[r.fam]}" class="ah-c"/><text x="${X(r.x) + 7}" y="${Y(r.y) + 3}" class="sc-pl">${r.t} ${String(r.s).slice(2)}</text>`));
    svg.innerHTML = s;
    D.rows.filter((r) => r.s === S.s).forEach((r) => {
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.setAttribute("class", "sc-dot" + (c && key(r) === key(c) ? " on" : "")); g.setAttribute("tabindex", "0");
      g.innerHTML = `<circle cx="${X(r.x)}" cy="${Y(r.y)}" r="11" fill="${COL[r.fam]}" class="ah-c"/><text x="${X(r.x)}" y="${Y(r.y) + 3.5}" text-anchor="middle" class="sc-tl">${r.t}</text>`;
      g.addEventListener("mousemove", (e) => tip(e, `<b>${r.t} ${r.s}</b>${r.caller ? `, ${r.caller}` : ""}<br>${fam(r.fam).name}<br>${f3(r.epa)} EPA per play`));
      g.addEventListener("mouseleave", untip);
      const go = () => { S.cur = r.t; render(); };
      g.addEventListener("click", go); g.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
      svg.appendChild(g);
    });
  }

  function detail() {
    const r = curRow(); if (!r) return; S.cur = r.t;
    const fm = fam(r.fam);
    const bars = F.slice().sort((a, b) => Math.abs(r.z[b]) - Math.abs(r.z[a])).map((k) => {
      const z = Math.max(-2.5, Math.min(2.5, r.z[k])), w = (Math.abs(z) / 2.5) * 50;
      return `<div class="sc-bar"><span class="sc-bl">${LAB[k]}${NOTE[k] ? `<small>${NOTE[k]}</small>` : ""}</span><span class="sc-track"><i style="${z >= 0 ? `left:50%;width:${w}%` : `left:${50 - w}%;width:${w}%`};background:${COL[r.fam]}"></i></span><span class="sc-bv">${fv(k, r.f[k])}</span></div>`;
    }).join("");
    const own = r.caller ? D.rows.filter((x) => x.caller === r.caller && key(x) !== key(r)).sort((a, b) => a.s - b.s) : [];
    const zz = (a, b) => Math.sqrt(F.reduce((s, k) => s + (a.z[k] - b.z[k]) ** 2, 0));
    $("#detail").innerHTML = `<div class="sc-dh"><div><h2>${r.t} ${r.s}</h2><p class="hint">${r.caller ? `Playcaller: ${r.caller}${r.cnote ? ` (${r.cnote})` : ""}. ` : ""}${f3(r.epa)} EPA per play (${ordn(r.rk)}), ${Math.round(r.sr * 100)}% success. Dropbacks ${f3(r.pe)}, runs ${f3(r.re)}.</p></div>
        <label class="zn-pick"><span class="sr">Team</span><select id="pick">${D.rows.filter((x) => x.s === S.s).sort((a, b) => a.t.localeCompare(b.t)).map((x) => `<option${x.t === r.t ? " selected" : ""}>${x.t}</option>`).join("")}</select></label></div>
      <p class="sc-fam"><i style="background:${COL[r.fam]}"></i><b>${fm.name}.</b> ${fm.desc}</p>
      <h3 class="na-h3">Habits against the league</h3><p class="hint">Bars run from the league average in the middle; longest first.</p><div class="sc-bars">${bars}</div>
      <div class="sc-two"><div><h3 class="na-h3">Closest offenses since 2022</h3>${r.nn.map(([t, s, sim]) => { const o = D.rows.find((x) => x.t === t && x.s === s); return `<button type="button" class="sc-nn" data-t="${t}" data-s="${s}"><i style="background:${COL[o.fam]}"></i>${t} ${s}<span>${o.caller || ""}</span><b>${sim}</b></button>`; }).join("")}</div>
      ${own.length ? `<div><h3 class="na-h3">${r.caller}'s other seasons</h3>${own.map((o) => { const d = zz(r, o); return `<button type="button" class="sc-nn" data-t="${o.t}" data-s="${o.s}"><i style="background:${COL[o.fam]}"></i>${o.t} ${o.s}<span>${fam(o.fam).name}</span><b>${simOf(d)}</b></button>`; }).join("")}</div>` : ""}</div>
      <p class="hint">Numbers are similarity from 0 to 100.</p>`;
    $("#pick").addEventListener("change", (e) => { S.cur = e.target.value; render(); });
    document.querySelectorAll("#detail .sc-nn").forEach((b) => b.addEventListener("click", () => { S.s = +b.dataset.s; S.cur = b.dataset.t; seasons(); render(); }));
  }
  let ALL;
  function simOf(d) { let lo = 0, hi = ALL.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ALL[m] < d) lo = m + 1; else hi = m; } return Math.round(100 * (1 - lo / ALL.length)); }

  function fams() {
    $("#fams").innerHTML = D.fams.map((f) => `<div class="sc-card" style="border-top-color:${COL[f.id]}"><h3>${f.name}</h3><p>${f.desc}</p><p class="sc-ce">${f3(f.epa)} EPA per play &middot; ${f.n} team-seasons</p><p class="sc-cm">${S.s}: ${D.rows.filter((r) => r.s === S.s && r.fam === f.id).map((r) => `<button type="button" data-t="${r.t}">${r.t}</button>`).join(" ") || "none"}</p></div>`).join("");
    document.querySelectorAll("#fams button[data-t]").forEach((b) => b.addEventListener("click", () => { S.cur = b.dataset.t; render(); $("#detail").scrollIntoView({ behavior: "smooth", block: "start" }); }));
  }

  function moves() {
    $("#moves").innerHTML = `<thead><tr class="cols"><th class="left">Playcaller</th><th class="left">Move</th><th>Like his old offense</th><th>Like his new team's old offense</th><th class="left"></th></tr></thead><tbody>${D.moves.map((m) => `<tr><td class="left">${m.caller}</td><td class="left">${m.frm} ${m.s - 1} \u2192 ${m.to} ${m.s}</td><td class="heat"><span style="background:${heat(m.own - 50, 50)}">${m.own}</span></td><td class="heat"><span style="background:${heat(m.team - 50, 50)}">${m.team}</span></td><td class="left sc-mv">${m.own > m.team + 5 ? "Brought his style" : m.team > m.own + 5 ? "Took on the team's style" : "About even"}</td></tr>`).join("")}</tbody>`;
    const n = D.moves.length, b = D.moves.filter((m) => m.own > m.team).length, avgO = Math.round(D.moves.reduce((s, m) => s + m.own, 0) / n), avgT = Math.round(D.moves.reduce((s, m) => s + m.team, 0) / n);
    $("#follow").textContent = `In ${b} of the ${n} cases since 2023 where a playcaller changed teams, his new offense looked more like his old one than like what his new team ran the year before: average similarity ${avgO} against ${avgT}. Mike McDaniel's 2026 Chargers look like his Dolphins (91) and nothing like the 2025 Chargers (25); Klint Kubiak's 2025 Seahawks matched his Saints (100), not the 2024 Seahawks (31). The exceptions go the other way hard: Arthur Smith's Steelers looked like the Steelers (85), not his Falcons (14), and Drew Petzing's 2026 Lions look like the Lions (95) more than his Cardinals (64).`;
  }

  function coaches() {
    const C = D.coaches.slice(), Y = [2022, 2023, 2024, 2025, 2026];
    const k = { avgsim: (c) => -c.avgsim, change: (c) => c.avgsim, epa: (c) => -c.epa }[S.cs || "avgsim"];
    C.sort((a, b) => k(a) - k(b));
    const rows = C.map((c) => {
      const by = {}; c.seasons.forEach((x, i) => (by[x.s] = { ...x, sim: i ? c.sims[i - 1] : null }));
      const cells = Y.map((y) => { const x = by[y]; if (!x) return `<div class="sc-cc empty" role="cell"></div>`; const r = D.rows.find((o) => o.t === x.t && o.s === x.s);
        return `<div class="sc-cc" role="cell">${x.sim != null ? `<span class="sc-sim">${x.sim}</span>` : ""}<button type="button" class="sc-blk" data-t="${x.t}" data-s="${x.s}" style="background:${COL[x.fam]}"><b>${x.t}</b><span>${f3(x.epa)}</span></button></div>`; }).join("");
      return `<div class="sc-cr" role="row"><div class="sc-cn" role="cell">${c.name}</div>${cells}<div class="sc-cs" role="cell">${c.nfam === 1 ? "One family" : c.nfam + " families"}<small>similarity ${Math.round(c.avgsim)}, ${f3(c.epa)} EPA</small></div></div>`;
    }).join("");
    $("#coaches").innerHTML = `<div class="sc-cr sc-ch" role="row"><div class="sc-cn" role="columnheader">Playcaller</div>${Y.map((y) => `<div class="sc-cc" role="columnheader">${y}</div>`).join("")}<div class="sc-cs" role="columnheader">Summary</div></div>` + rows;
    document.querySelectorAll("#coaches .sc-blk").forEach((b) => {
      const r = D.rows.find((o) => o.t === b.dataset.t && o.s === +b.dataset.s);
      b.addEventListener("mousemove", (e) => tip(e, `<b>${r.t} ${r.s}</b>, ${r.caller}${r.cnote ? `<br><small>${r.cnote}</small>` : ""}<br>${fam(r.fam).name}<br>${f3(r.epa)} EPA per play, ${ordn(r.rk)} of 32; ${Math.round(r.sr * 100)}% success<br>Dropbacks ${f3(r.pe)} EPA, ${Math.round(r.psr * 100)}% success<br>Runs ${f3(r.re)} EPA, ${Math.round(r.rsr * 100)}% success`));
      b.addEventListener("mouseleave", untip);
      b.addEventListener("click", () => { S.s = r.s; S.cur = r.t; seasons(); render(); $(".sc-top").scrollIntoView({ behavior: "smooth", block: "start" }); });
    });
  }
  const ordn = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");

  function board() {
    const cols = ["motion", "play_action", "under_center", "pistol", "rpo", "screen", "no_huddle", "heavy", "empty", "outside_run", "gun_run", "on_move", "pass_oe", "adot"];
    const R = D.rows.filter((r) => r.s === S.s).sort((a, b) => S.bd * ((S.bs === "epa" ? a.epa - b.epa : S.bs === "fam" ? a.fam - b.fam : a.z[S.bs] - b.z[S.bs])));
    const th = (k, l) => `<th><button type="button" class="comp-link" data-k="${k}">${l}${S.bs === k ? (S.bd < 0 ? " \u2193" : " \u2191") : ""}</button></th>`;
    $("#board").innerHTML = `<thead><tr class="cols"><th class="left">Team</th><th class="left">Playcaller</th>${th("fam", "Family").replace("<th>", '<th class="left">')}${cols.map((k) => th(k, LAB[k])).join("")}${th("epa", "EPA/play")}</tr></thead><tbody>${R.map((r) => `<tr data-t="${r.t}"${r.t === S.cur ? ' class="sel"' : ""}><td class="left">${r.t}</td><td class="left">${r.caller || "\u2013"}</td><td class="left"><i class="sc-sw" style="background:${COL[r.fam]}"></i>${fam(r.fam).name}</td>${cols.map((k) => `<td class="heat"><span style="background:${heat(r.z[k], 2)}">${fv(k, r.f[k])}</span></td>`).join("")}<td>${f3(r.epa)}</td></tr>`).join("")}</tbody>`;
    $("#board-h").textContent = `Every offense, ${S.s}`;
    document.querySelectorAll("#board .comp-link").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.k; if (S.bs === k) S.bd *= -1; else { S.bs = k; S.bd = -1; } board(); }));
    document.querySelectorAll("#board tbody tr").forEach((tr) => tr.addEventListener("click", () => { S.cur = tr.dataset.t; render(); $("#detail").scrollIntoView({ behavior: "smooth", block: "start" }); }));
  }

  function seasons() {
    const box = $("#seasons"); box.innerHTML = [2026, 2025, 2024, 2023, 2022].map((y) => `<button type="button" data-v="${y}" aria-pressed="${y === S.s}">${y}</button>`).join("");
    box.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { S.s = +b.dataset.v; seasons(); render(); }));
  }
  function render() { map(); detail(); fams(); board(); setURL(); }

  fetch("/data/schemes.json?v=3").then((r) => r.json()).then((d) => {
    D = d; F = d.features; $("#m-n").textContent = d.rows.length;
    ALL = []; for (let i = 0; i < d.rows.length; i++) for (let j = i + 1; j < d.rows.length; j++) ALL.push(Math.sqrt(F.reduce((s, k) => s + (d.rows[i].z[k] - d.rows[j].z[k]) ** 2, 0)));
    ALL.sort((a, b) => a - b);
    legend(); seasons(); moves(); render(); coaches();
    const cb = $("#csort"); cb.querySelectorAll("button").forEach((x) => x.addEventListener("click", () => { S.cs = x.dataset.v; cb.querySelectorAll("button").forEach((y) => y.setAttribute("aria-pressed", String(y === x))); coaches(); }));
  });
})();
