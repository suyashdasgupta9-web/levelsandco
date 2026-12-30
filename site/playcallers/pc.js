(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sign = (v, dp = 2) => (v == null ? "\u2013" : (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(dp));
  const slug = (n) => n.replace(/[^A-Za-z]+/g, "-").replace(/-+$/, "");
  const POS = "#3b93e6", NEG = "#e46f3a";
  const MET = [
    ["proe", "Early-down pass rate over expected", (v) => sign(v, 1) + " pts"],
    ["gun", "Shotgun rate", (v) => v.toFixed(0) + "%"],
    ["nohud", "No-huddle rate", (v) => v.toFixed(1) + "%"],
    ["adot", "Average depth of throw", (v) => v.toFixed(1) + " yds"],
    ["deep", "Deep throws, 20+ yards", (v) => v.toFixed(1) + "%"],
    ["rb", "Targets to running backs", (v) => v.toFixed(0) + "%"],
    ["te", "Targets to tight ends", (v) => v.toFixed(0) + "%"],
    ["go4", "Goes for it on 4th and short near midfield", (v) => v.toFixed(0) + "%"],
  ];
  let D, C, cur, sortK = "qb_lift", sortDir = -1;

  // ---------- leaderboard ----------
  const COLS = [
    { k: "name", lab: "Playcaller", get: (c) => c.name, fmt: (c) => `<b>${esc(c.name)}</b>`, left: true },
    { k: "nseas", lab: "Seasons", get: (c) => c.seasons.length, fmt: (c) => c.seasons.length },
    { k: "teams", lab: "Teams", get: (c) => teamsOf(c).length, fmt: (c) => teamsOf(c).join(", "), left: true, cls: "pc-teams" },
    { k: "avg_rel", lab: "Offense vs average", get: (c) => c.avg_rel, fmt: (c) => cell(c.avg_rel, 0.08) },
    { k: "top10", lab: "Top-10 offenses", get: (c) => c.seasons.filter((s) => s.rank <= 10).length, fmt: (c) => `${c.seasons.filter((s) => s.rank <= 10).length} of ${c.seasons.length}` },
    { k: "arr", lab: "First-year lift", get: (c) => (c.arrivals.length ? avg(c.arrivals.map((a) => a.lift)) : null), fmt: (c) => (c.arrivals.length ? cell(avg(c.arrivals.map((a) => a.lift)), 0.08) : "\u2013") },
    { k: "qb_lift", lab: "QBs with him vs without", get: (c) => c.qb_lift, fmt: (c) => liftCell(c), wide: true },
  ];
  const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const teamsOf = (c) => [...new Set(c.seasons.map((s) => s.team))];
  function cell(v, scale) {
    if (v == null) return "\u2013";
    const t = Math.max(-1, Math.min(1, v / scale));
    return `<span class="pc-cell" style="--c:${t >= 0 ? POS : NEG};--a:${(0.12 + Math.abs(t) * 0.5).toFixed(2)}">${sign(v, 3)}</span>`;
  }
  function liftCell(c) {
    if (c.qb_lift == null) return `<span class="pc-na">No QB played elsewhere</span>`;
    const S = 0.16, x = (v) => 50 + (Math.max(-S, Math.min(S, v)) / S) * 50;
    const lo = x(c.qb_lift - c.qb_lift_se), hi = x(c.qb_lift + c.qb_lift_se), m = x(c.qb_lift);
    return `<span class="pc-lift"><span class="pc-lift-track"><i class="mid"></i><i class="ci" style="left:${lo}%;width:${hi - lo}%"></i><i class="pt" style="left:${m}%;background:${c.qb_lift >= 0 ? POS : NEG}"></i></span><span class="pc-lift-v">${sign(c.qb_lift, 3)} <small>\u00b1${c.qb_lift_se.toFixed(3)}, ${c.n_pairs} QB${c.n_pairs === 1 ? "" : "s"}</small></span></span>`;
  }
  function board() {
    const t = $("#board");
    const rows = [...C].sort((a, b) => {
      const col = COLS.find((x) => x.k === sortK);
      const va = col.get(a), vb = col.get(b);
      if (va == null) return 1; if (vb == null) return -1;
      return (typeof va === "string" ? va.localeCompare(vb) : va - vb) * sortDir;
    });
    t.innerHTML = `<thead><tr>${COLS.map((c) => `<th class="${c.left ? "l" : ""}${c.wide ? " wide" : ""}"><button type="button" data-k="${c.k}" aria-sort="${sortK === c.k ? (sortDir < 0 ? "descending" : "ascending") : "none"}">${c.lab}${sortK === c.k ? (sortDir < 0 ? " \u2193" : " \u2191") : ""}</button></th>`).join("")}</tr></thead>` +
      `<tbody>${rows.map((c) => `<tr data-n="${esc(c.name)}" class="${cur && cur.name === c.name ? "me" : ""}" tabindex="0">${COLS.map((col) => `<td class="${col.left ? "l" : ""} ${col.cls || ""}">${col.fmt(c)}</td>`).join("")}</tr>`).join("")}</tbody>`;
    t.querySelectorAll("th button").forEach((b) => b.addEventListener("click", () => {
      if (sortK === b.dataset.k) sortDir *= -1; else { sortK = b.dataset.k; sortDir = b.dataset.k === "name" || b.dataset.k === "teams" ? 1 : -1; }
      board();
    }));
    t.querySelectorAll("tbody tr").forEach((r) => {
      const go = () => { select(r.dataset.n); $("#detail").scrollIntoView({ behavior: REDUCE ? "auto" : "smooth", block: "start" }); };
      r.addEventListener("click", go);
      r.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    });
  }

  // ---------- detail ----------
  function stintText(c) {
    const out = []; let s0 = null;
    c.seasons.forEach((s, i) => {
      const prev = c.seasons[i - 1];
      if (!prev || prev.team !== s.team || prev.season !== s.season - 1) { if (s0) out.push(s0); s0 = { team: s.team, a: s.season, b: s.season }; }
      else s0.b = s.season;
    });
    if (s0) out.push(s0);
    return out.map((x) => `${x.team} ${x.a === x.b ? x.a : x.a + "\u2013" + String(x.b).slice(2)}`).join("   ");
  }
  function kpis(c) {
    const best = [...c.seasons].sort((a, b) => a.rank - b.rank)[0];
    $("#d-kpis").innerHTML = [
      ["Seasons calling plays", c.seasons.length, `${teamsOf(c).length} team${teamsOf(c).length === 1 ? "" : "s"}`],
      ["Offense vs average", sign(c.avg_rel, 3), "EPA per play"],
      ["Best offense", best ? `${ordinal(best.rank)}` : "\u2013", best ? `${best.team} ${best.season}` : ""],
      ["QBs with him vs without", c.qb_lift == null ? "\u2013" : sign(c.qb_lift, 3), c.qb_lift == null ? "no QB played elsewhere" : `\u00b1${c.qb_lift_se.toFixed(3)} per dropback`],
    ].map(([a, b, s]) => `<div><dt>${a}</dt><dd>${b}<span>${s}</span></dd></div>`).join("");
  }
  const ordinal = (n) => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");

  function qbs(c) {
    const box = $("#d-qbs");
    const list = c.qbs.filter((q) => q.with_.n >= 100);
    const vals = list.flatMap((q) => [q.with_.rel, q.without.n >= 150 ? q.without.rel : null]).filter((v) => v != null);
    const S = Math.max(0.2, ...vals.map(Math.abs)) * 1.05;
    const x = (v) => 50 + (v / S) * 50;
    box.innerHTML = `<div class="pq-axis"><span>${sign(-S, 2)}</span><span>League average</span><span>${sign(S, 2)}</span></div>` +
      list.map((q, i) => {
        const has = q.without.n >= 150;
        const w = q.with_.rel, o = has ? q.without.rel : null;
        const yrs = (s) => (s.length ? (s[0] === s[s.length - 1] ? s[0] : `${s[0]}\u2013${String(s[s.length - 1]).slice(2)}`) : "");
        const tag = has ? (q.delta >= 0 ? `<b class="up">${sign(q.delta, 3)}</b>` : `<b class="dn">${sign(q.delta, 3)}</b>`) : `<b class="na">only with him</b>`;
        const ba = [q.before.n >= 100 ? `before ${sign(q.before.rel, 3)} (${q.before.n})` : "", q.after.n >= 100 ? `after ${sign(q.after.rel, 3)} (${q.after.n})` : ""].filter(Boolean).join("   ");
        return `<div class="pq" data-q="${q.id}" style="--i:${i}">
          <button type="button" class="pq-row" aria-expanded="false">
            <span class="pq-name">${esc(q.name)}<small>${yrs(q.with_.seasons)} with him, ${q.with_.n} dropbacks</small></span>
            <span class="pq-track"><i class="mid"></i>${has ? `<i class="seg" style="--a:${x(Math.min(w, o))}%;--b:${x(Math.max(w, o))}%;--c:${w >= o ? POS : NEG}"></i><i class="dot o" style="left:${x(o)}%" title="Without him ${sign(o, 3)}"></i>` : ""}<i class="dot w" style="--from:${has ? x(o) : 50}%;left:${x(w)}%;background:${w >= 0 ? POS : NEG}" title="With him ${sign(w, 3)}"></i></span>
            <span class="pq-vals"><span>with ${sign(w, 3)}</span><span>${has ? `without ${sign(o, 3)} <small>(${q.without.n})</small>` : ""}</span></span>
            <span class="pq-d">${tag}${has ? `<small>\u00b1${q.se.toFixed(3)}</small>` : ""}</span>
          </button>
          ${ba ? `<p class="pq-ba">${ba}</p>` : ""}
          <div class="pq-tl" hidden></div>
        </div>`;
      }).join("");
    box.querySelectorAll(".pq-row").forEach((b) => b.addEventListener("click", () => toggleTL(b.closest(".pq"))));
    if (!REDUCE) {
      box.classList.remove("go"); void box.offsetWidth; box.classList.add("go");
    } else box.classList.add("go", "still");
  }
  function toggleTL(el) {
    const tl = $(".pq-tl", el), btn = $(".pq-row", el);
    const open = tl.hidden;
    tl.hidden = !open; btn.setAttribute("aria-expanded", String(open));
    if (!open) return;
    const T = D.qb_tl[el.dataset.q];
    const rows = T.rows.filter((r) => r[3] >= 40);
    const S = Math.max(0.25, ...rows.map((r) => Math.abs(r[5])));
    tl.innerHTML = `<p class="pq-tl-h">${esc(T.name)}, every season (40+ dropbacks). Blue outline: with ${esc(cur.name)}.</p><div class="pq-tl-bars">` +
      rows.map((r, i) => {
        const v = r[5], h = (Math.abs(v) / S) * 46;
        const mine = r[2] === cur.name;
        return `<div class="tb${mine ? " mine" : ""}" style="--i:${i}" title="${r[0]} ${r[1]}, ${r[2] === "Other" ? "other playcaller" : esc(r[2])}: ${sign(v, 3)} age-adjusted (${sign(r[4], 3)} raw), ${r[3]} dropbacks">
          <span class="tb-col"><i style="height:${h}px;${v >= 0 ? "bottom:50%" : "top:50%"};background:${v >= 0 ? POS : NEG}"></i></span>
          <span class="tb-y">${String(r[0]).slice(2)}</span><span class="tb-t">${r[1]}</span><span class="tb-c">${r[2] === "Other" ? "" : esc(r[2].split(" ").slice(-1)[0])}</span></div>`;
      }).join("") + `</div>`;
  }

  function seasons(c) {
    const box = $("#d-seasons");
    const S = Math.max(0.12, ...c.seasons.map((s) => Math.abs(s.rel)));
    box.innerHTML = `<div class="ps-bars">` + c.seasons.map((s, i) => {
      const h = (Math.abs(s.rel) / S) * 56;
      const newTeam = i === 0 || c.seasons[i - 1].team !== s.team;
      return `<div class="ps${newTeam ? " nt" : ""}" style="--i:${i}" title="${s.team} ${s.season}: ${sign(s.rel, 3)} EPA per play, ${ordinal(s.rank)}">
        <span class="ps-col"><i style="--h:${h}px;${s.rel >= 0 ? "bottom:50%" : "top:50%"};background:${s.rel >= 0 ? POS : NEG}"></i></span>
        <span class="ps-r">${s.rank}</span><span class="ps-y">${String(s.season).slice(2)}</span>${newTeam ? `<span class="ps-t">${s.team}</span>` : ""}</div>`;
    }).join("") + `</div>`;
  }
  function arrivals(c) {
    const box = $("#d-arrivals");
    if (!c.arrivals.length) { box.innerHTML = `<p class="pc-na">No arrival with a prior season to compare against.</p>`; return; }
    box.innerHTML = `<table class="pc-arr"><thead><tr><th class="l">Team</th><th>Year before</th><th>Predicted</th><th>His first year</th><th>Lift</th></tr></thead><tbody>` +
      c.arrivals.map((a) => `<tr><td class="l">${a.team} ${a.season}</td><td>${sign(a.prev, 3)}</td><td>${sign(a.pred, 3)}</td><td>${sign(a.actual, 3)}</td><td>${cell(a.lift, 0.1)}</td></tr>`).join("") +
      `</tbody></table><p class="pc-note small">Typical miss for any team: \u00b1${D.meta.resid_sd.toFixed(3)}, so a lift needs to be well past that to stand out.</p>`;
  }
  function finger(c) {
    const box = $("#d-finger"), F = c.finger, S = 2.2;
    const x = (z) => 50 + (Math.max(-S, Math.min(S, z)) / S) * 50;
    box.innerHTML = MET.map(([k, lab, fmt], i) => {
      const z = F.z[k], raw = F.raw[k], lgv = D.meta.lgF[k];
      if (z == null) return "";
      const st = F.stints.map((s) => s.z[k]).filter((v) => v != null);
      const sig = st.length >= 2 && Math.abs(z) >= 0.6 && st.every((v) => Math.sign(v) === Math.sign(z));
      const wide = k === "proe" ? "" : "";
      return `<div class="pf" style="--i:${i}">
        <span class="pf-l">${lab}${sig ? ` <em class="sig">Signature</em>` : ""}</span>
        <span class="pf-track"><i class="mid"></i><i class="bar" style="--a:${Math.min(x(0), x(z))}%;--w:${Math.abs(x(z) - x(0))}%;background:${z >= 0 ? POS : NEG}"></i>${F.stints.map((s) => (s.z[k] == null ? "" : `<i class="tick" style="left:${x(s.z[k])}%" title="${s.team} ${s.seasons[0]}\u2013${String(s.seasons[1]).slice(2)}: ${sign(s.z[k], 2)}"><b>${s.team}</b></i>`)).join("")}</span>
        <span class="pf-v">${raw == null ? "" : fmt(raw)}<small>league ${lgv == null ? "" : fmt(lgv)}</small></span>
      </div>`;
    }).join("") + `<div class="pf-axis"><span>Less than the league</span><span>Average</span><span>More</span></div>`;
  }

  function select(name, push = true) {
    cur = C.find((c) => c.name === name) || cur;
    $("#pick").value = cur.name;
    $("#d-name").textContent = cur.name;
    $("#d-stints").textContent = stintText(cur);
    $("#d-notes").innerHTML = (cur.notes.length ? `<span>${cur.notes.map(esc).join("; ")}.</span>` : "") +
      (cur.unsure.length ? `<span class="unsure">Less certain who called plays: ${cur.unsure.map(esc).join(", ")}.</span>` : "");
    kpis(cur); qbs(cur); seasons(cur); arrivals(cur); finger(cur);
    $("#detail").classList.remove("in"); void $("#detail").offsetWidth; $("#detail").classList.add("in");
    document.querySelectorAll("#board tbody tr").forEach((r) => r.classList.toggle("me", r.dataset.n === cur.name));
    if (push) try { history.replaceState(null, "", "?c=" + slug(cur.name)); } catch (e) {}
  }

  fetch("/data/playcallers.json?v=1").then((r) => r.json()).then((d) => {
    D = d; C = d.callers;
    $("#meta-n").textContent = C.length;
    $("#meta-through").textContent = "Week " + d.meta.through;
    const pick = $("#pick");
    [...C].sort((a, b) => a.name.split(" ").slice(-1)[0].localeCompare(b.name.split(" ").slice(-1)[0])).forEach((c) => {
      const o = document.createElement("option"); o.value = c.name; o.textContent = c.name; pick.appendChild(o);
    });
    pick.addEventListener("change", () => select(pick.value));
    const want = new URLSearchParams(location.search).get("c");
    const start = (want && C.find((c) => slug(c.name).toLowerCase() === want.toLowerCase())) || C.find((c) => c.name === "Kyle Shanahan");
    cur = start;
    board();
    select(start.name, false);
  });
})();
