(function () {
  "use strict";
  const { $, tip, untip, heat } = window.QS;
  const U = new URLSearchParams(location.search);
  const S = { s: +(U.get("s") || 2026), min: +(U.get("min") || 75), sort: "f", bs: "fe", bd: -1, bb: "fe", bbd: -1 };
  const FC = "#d6b04a", OC = "#8a9099";
  let D;
  const f3 = (v) => (v == null ? "\u2013" : (v >= 0 ? "+" : "\u2212") + Math.abs(v).toFixed(3));
  const f2 = (v) => (v == null ? "\u2013" : (v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(2));
  const rec = (r) => `${r[0]}\u2013${r[1]}${r[2] ? "\u2013" + r[2] : ""}`;
  const rows = () => D.rows.filter((r) => r.s === S.s && r.f.db >= S.min);
  function setURL() { const p = new URLSearchParams(); if (S.s !== 2026) p.set("s", S.s); if (S.min !== 75) p.set("min", S.min); history.replaceState(null, "", p.toString() ? "?" + p : location.pathname); }

  function text() {
    const F = D.fields[S.s];
    $("#m-f").textContent = F.length + " teams"; $("#m-t").textContent = S.s === 2026 ? D.through : `${S.s} season`;
    $("#field-p").textContent = S.s === 2026
      ? `The 14 teams currently in playoff position going into the last week and a half of the season: ${F.join(", ")}. It will shift a little as the final games settle the seeds. Earlier seasons use the teams that actually made the playoffs.`
      : `The ${F.length} teams that made the ${S.s} playoffs: ${F.join(", ")}. Every game against one of them counts, whenever in the season it came.`;
    $("#lede").textContent = `How each quarterback has played against the defenses of ${S.s === 2026 ? "this season's likely" : "that season's"} playoff teams, and against everyone else. Beating bad teams is easy; this is the part of the schedule that looks like January.`;
  }

  function dumb() {
    const box = $("#dumb"); box.innerHTML = "";
    const R = rows().sort((a, b) => (S.sort === "gap" ? b.f.epa - b.o.epa - (a.f.epa - a.o.epa) : b.f.epa - a.f.epa));
    const ax = document.createElement("div"); ax.className = "ah-row ah-axis"; ax.innerHTML = `<span></span><svg></svg><span class="ah-rh">Field</span><span class="ah-rh">Rest</span>`; box.appendChild(ax);
    const W = Math.max(120, Math.round(ax.querySelector("svg").getBoundingClientRect().width)), P = 10, lo = -0.35, hi = 0.45, H = 36, cy = 18;
    const X = (v) => P + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (W - 2 * P);
    const ticks = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4];
    const axs = ax.querySelector("svg"); axs.setAttribute("viewBox", `0 0 ${W} 22`); axs.setAttribute("width", W); axs.setAttribute("height", 22);
    axs.innerHTML = ticks.map((t) => `<text x="${X(t)}" y="15" text-anchor="middle" class="na-ax">${t > 0 ? "+" : t < 0 ? "\u2212" : ""}${Math.abs(t).toFixed(1)}</text>`).join("");
    R.forEach((r) => {
      const a = X(r.f.epa), b = X(r.o.epa), row = document.createElement("div"); row.className = "ah-row ah-drow";
      row.innerHTML = `<span class="ah-name">${r.name}<span>${r.team}</span></span><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${ticks.map((t) => `<line x1="${X(t)}" x2="${X(t)}" y1="0" y2="${H}" class="${t === 0 ? "ah-zero" : "ah-grid"}"/>`).join("")}
        <line x1="${a}" x2="${b}" y1="${cy}" y2="${cy}" class="vp-conn"/><circle cx="${b}" cy="${cy}" r="7" fill="${OC}" class="ah-c"/><circle cx="${a}" cy="${cy}" r="7" fill="${FC}" class="ah-c"/></svg>
        <span class="ah-rec">${rec(r.fr)} <small>${f3(r.f.epa)}</small></span><span class="ah-rec">${rec(r.orr)} <small>${f3(r.o.epa)}</small></span>`;
      row.querySelector("svg").addEventListener("mousemove", (e) => tip(e, `<b>${r.name}</b>, ${r.team} ${r.s}<br>Against the field: ${f3(r.f.epa)} EPA per dropback on ${r.f.db}, ${rec(r.fr)}; ANY/A ${f2(r.f.anya)}<br>Against the rest: ${f3(r.o.epa)} on ${r.o.db}, ${rec(r.orr)}; ANY/A ${f2(r.o.anya)}`));
      row.querySelector("svg").addEventListener("mouseleave", untip);
      box.appendChild(row);
    });
    $("#fig-hint").textContent = `${R.length} quarterbacks with at least ${S.min} dropbacks against the field. Records are in games he started.`;
    $("#m-n").textContent = R.length;
  }

  function table(id, R, sortKey, sortDir, onSort, withSeason) {
    const C = [["fdb", "Dropbacks"], ["fe", "EPA/db"], ["fsr", "Success"], ["fa", "ANY/A"], ["fc", "CPOE"], ["fw", "Record"], ["odb", "Dropbacks"], ["oe", "EPA/db"], ["oa", "ANY/A"], ["ow", "Record"], ["gap", "Field minus rest"]];
    const v = (r, k) => ({ fdb: r.f.db, fe: r.f.epa, fsr: r.f.sr, fa: r.f.anya, fc: r.f.cpoe, fw: r.fr[0] / Math.max(1, r.fr[0] + r.fr[1]), odb: r.o.db, oe: r.o.epa, oa: r.o.anya, ow: r.orr[0] / Math.max(1, r.orr[0] + r.orr[1]), gap: r.f.epa - r.o.epa, s: r.s }[k]);
    R = R.slice().sort((a, b) => sortDir * ((v(a, sortKey) ?? -99) - (v(b, sortKey) ?? -99)));
    const th = (k, l) => `<th><button type="button" class="comp-link" data-k="${k}">${l}${sortKey === k ? (sortDir < 0 ? " \u2193" : " \u2191") : ""}</button></th>`;
    $(id).innerHTML = `<thead><tr class="bands"><th colspan="${withSeason ? 3 : 2}"></th><th colspan="6" class="band">Against the playoff field</th><th colspan="4" class="band">Against everyone else</th><th></th></tr>
      <tr class="cols"><th class="left">QB</th>${withSeason ? th("s", "Season") : ""}<th class="left">In the field</th>${C.map(([k, l]) => th(k, l)).join("")}</tr></thead>
      <tbody>${R.map((r) => `<tr><td class="left tmn">${r.name}<span class="tm">${r.team}</span></td>${withSeason ? `<td>${r.s}</td>` : ""}<td class="left">${r.inf ? "Yes" : ""}</td>
        <td>${r.f.db}</td><td class="heat"><span style="background:${heat(r.f.epa, 0.2)}">${f3(r.f.epa)}</span></td><td>${Math.round(r.f.sr * 100)}%</td><td>${f2(r.f.anya)}</td><td>${r.f.cpoe == null ? "\u2013" : (r.f.cpoe >= 0 ? "+" : "\u2212") + Math.abs(r.f.cpoe).toFixed(1)}</td><td>${rec(r.fr)}</td>
        <td>${r.o.db}</td><td>${f3(r.o.epa)}</td><td>${f2(r.o.anya)}</td><td>${rec(r.orr)}</td><td class="heat"><span style="background:${heat(r.f.epa - r.o.epa, 0.2)}">${f3(r.f.epa - r.o.epa)}</span></td></tr>`).join("")}</tbody>`;
    document.querySelectorAll(`${id} .comp-link`).forEach((b) => b.addEventListener("click", () => onSort(b.dataset.k)));
  }
  function board() {
    $("#board-h").textContent = `Every quarterback, ${S.s}`;
    table("#board", rows(), S.bs, S.bd, (k) => { if (S.bs === k) S.bd *= -1; else { S.bs = k; S.bd = -1; } board(); }, false);
  }
  function best() {
    const R = D.rows.filter((r) => r.f.db >= 150).sort((a, b) => b.f.epa - a.f.epa).slice(0, 25);
    table("#best", R, S.bb, S.bbd, (k) => { if (S.bb === k) S.bbd *= -1; else { S.bb = k; S.bbd = -1; } best(); }, true);
  }
  function render() { text(); dumb(); board(); setURL(); }

  const tog = (id, key, fn) => { const b = $(id); b.querySelectorAll("button").forEach((x) => { x.setAttribute("aria-pressed", String(String(S[key]) === x.dataset.v)); x.addEventListener("click", () => { S[key] = isNaN(+x.dataset.v) ? x.dataset.v : +x.dataset.v; b.querySelectorAll("button").forEach((y) => y.setAttribute("aria-pressed", String(y === x))); fn(); }); }); };
  fetch("/data/vs_playoff.json?v=1").then((r) => r.json()).then((d) => {
    D = d;
    const sel = $("#season"); sel.innerHTML = Object.keys(d.fields).sort((a, b) => b - a).map((y) => `<option${+y === S.s ? " selected" : ""}>${y}</option>`).join("");
    sel.addEventListener("change", () => { S.s = +sel.value; render(); });
    tog("#min", "min", render); tog("#sort", "sort", dumb);
    render(); best();
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(dumb, 150); });
  });
})();
