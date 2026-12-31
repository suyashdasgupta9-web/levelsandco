(function () {
  "use strict";
  const { el, $, tip, untip, heat, POS, NEG } = window.QS;
  const U = new URLSearchParams(location.search);
  const S = { metric: "epa", sort: "drop", cur: U.get("qb"), bs: "starts", bd: -1 };
  const FULL = "#3b93e6", MISS = "#e46f3a", NONE = "#70757d";
  let D;
  const rec = (r) => `${r.w}\u2013${r.l}${r.t ? "\u2013" + r.t : ""}`;
  const wp = (r) => (r.n ? (r.w + 0.5 * r.t) / r.n : null);
  const f3 = (v) => (v == null ? "\u2013" : (v >= 0 ? "+" : "\u2212") + Math.abs(v).toFixed(3));
  const pct = (v) => (v == null ? "\u2013" : Math.round(v * 100) + "%");
  const val = (r) => (S.metric === "epa" ? r.epa : wp(r));
  const fmt = (v) => (S.metric === "epa" ? f3(v) : pct(v));
  const qual = (q) => q.full.n >= 8 && q.miss.n >= 8;
  const last = (n) => n.split(" ").slice(-1)[0];

  function setURL() { const p = new URLSearchParams(); if (S.cur) p.set("qb", S.cur); history.replaceState(null, "", p.toString() ? "?" + p : location.pathname); }

  function dumb() {
    const box = $("#dumb"); box.innerHTML = "";
    let Q = D.qbs.filter(qual);
    const key = { drop: (q) => val(q.full) - val(q.miss), full: (q) => val(q.full), miss: (q) => val(q.miss) }[S.sort];
    Q.sort((a, b) => key(b) - key(a));
    const lo = S.metric === "epa" ? -0.25 : 0, hi = S.metric === "epa" ? 0.35 : 1;
    const W = 560, L = 12, R = 12, X = (v) => L + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (W - L - R);
    const ticks = S.metric === "epa" ? [-0.2, -0.1, 0, 0.1, 0.2, 0.3] : [0, 0.25, 0.5, 0.75, 1];
    const ax = document.createElement("div"); ax.className = "ah-row ah-axis";
    ax.innerHTML = `<span></span><svg viewBox="0 0 ${W} 20" preserveAspectRatio="none">${ticks.map((t) => `<text x="${X(t)}" y="14" text-anchor="middle" class="na-ax">${S.metric === "epa" ? (t > 0 ? "+" : t < 0 ? "\u2212" : "") + Math.abs(t).toFixed(1) : Math.round(t * 100) + "%"}</text>`).join("")}</svg><span class="ah-rh">Full group</span><span class="ah-rh">One missing</span>`;
    box.appendChild(ax);
    Q.forEach((q) => {
      const row = document.createElement("div"); row.className = "ah-row" + (q.id === S.cur ? " sel" : ""); row.setAttribute("role", "listitem");
      const a = X(val(q.full)), b = X(val(q.miss));
      row.innerHTML = `<button type="button" class="ah-name">${q.name}<span>${q.team}</span></button>
        <svg viewBox="0 0 ${W} 26" preserveAspectRatio="none">${ticks.map((t) => `<line x1="${X(t)}" x2="${X(t)}" y1="0" y2="26" class="${t === 0 && S.metric === "epa" ? "na-diag0" : "na-grid"}"/>`).join("")}
          <line x1="${a}" x2="${b}" y1="13" y2="13" class="ah-conn"/><circle cx="${b}" cy="13" r="6" fill="${MISS}" class="ah-c"/><circle cx="${a}" cy="13" r="6" fill="${FULL}" class="ah-c"/></svg>
        <span class="ah-rec">${rec(q.full)} <small>${fmt(val(q.full))}</small></span><span class="ah-rec">${rec(q.miss)} <small>${fmt(val(q.miss))}</small></span>`;
      row.querySelector("button").addEventListener("click", () => pick(q.id));
      row.querySelector("svg").addEventListener("mousemove", (e) => tip(e, `<b>${q.name}</b><br>Full group: ${rec(q.full)}, ${f3(q.full.epa)} EPA per dropback<br>At least one missing: ${rec(q.miss)}, ${f3(q.miss.epa)}`));
      row.querySelector("svg").addEventListener("mouseleave", untip);
      box.appendChild(row);
    });
    $("#fig-hint").textContent = `${Q.length} quarterbacks with at least 8 starts each way. ${S.metric === "epa" ? "EPA per dropback" : "Win percentage"}, regular season. Select a name for his breakdown.`;
  }

  function pick(id) { S.cur = id; dumb(); detail(); board(); setURL(); $("#detail-wrap").scrollIntoView({ behavior: "smooth", block: "start" }); }

  function card(label, r, col) {
    return `<div class="ah-card" style="border-top-color:${col}"><p class="ah-cl">${label}</p><p class="ah-cr">${r.n ? rec(r) : "\u2013"}</p><p class="ah-cs">${r.n ? `${pct(wp(r))} wins, ${f3(r.epa)} EPA per dropback` : "No starts"}</p><p class="ah-cn">${r.n} start${r.n === 1 ? "" : "s"}</p></div>`;
  }

  function story(q) {
    if (!q.grp.n) return `${q.name} has never started with an offensive All-Pro teammate in the window. Every one of his ${q.starts} starts is on his own terms: ${rec(q.all)}, ${f3(q.all.epa)} EPA per dropback.`;
    if (!q.miss.n) return `Every time ${last(q.name)} has had an All-Pro group, all of it has played: ${rec(q.full)} with ${f3(q.full.epa)} EPA per dropback.`;
    const d = q.full.epa - q.miss.epa, dw = wp(q.full) - wp(q.miss);
    const worst = q.mates.filter((m) => m.off.n >= 3 && m.on.n >= 3).sort((a, b) => (b.on.epa - b.off.epa) - (a.on.epa - a.off.epa))[0];
    let s = `With his full group, ${last(q.name)} is ${rec(q.full)} (${f3(q.full.epa)}); with at least one missing, ${rec(q.miss)} (${f3(q.miss.epa)}).`;
    s += d > 0.08 ? ` That is one of the bigger drops among 2026 starters.` : d < -0.03 ? ` He has been better with someone out, which is rare.` : ` His efficiency barely moves.`;
    if (worst && worst.on.epa - worst.off.epa > 0.05) s += ` The absence that has hurt most is ${worst.name}: ${rec(worst.on)} with him, ${rec(worst.off)} without.`;
    return s;
  }

  function detail() {
    const q = D.qbs.find((x) => x.id === S.cur) || D.qbs.find((x) => x.name === "Brock Purdy");
    S.cur = q.id;
    const bm = ["None missing", "One missing", "Two or more"];
    const mx = Math.max(0.35, ...q.mates.flatMap((m) => [Math.abs(m.on.epa || 0), Math.abs(m.off.epa || 0)]));
    const bar = (v, col) => (v == null ? "" : `<i style="${v >= 0 ? `left:50%;width:${(v / mx) * 50}%` : `left:${50 - (-v / mx) * 50}%;width:${(-v / mx) * 50}%`};background:${col}"></i>`);
    const mates = q.mates.slice().sort((a, b) => (b.on.n + b.off.n) - (a.on.n + a.off.n));
    $("#detail").innerHTML = `
      <div class="ah-dh"><div><h2>${q.name}</h2><p class="hint">${q.team}, starts ${q.seasons}. ${q.starts} regular-season starts, ${rec(q.all)}.</p></div>
        <label class="zn-pick"><span class="sr">Quarterback</span><select id="pick">${D.qbs.slice().sort((a, b) => last(a.name).localeCompare(last(b.name))).map((x) => `<option value="${x.id}"${x.id === q.id ? " selected" : ""}>${x.name} (${x.team})</option>`).join("")}</select></label></div>
      <p class="ah-story">${story(q)}</p>
      <div class="ah-cards${q.none.n ? "" : " ah-cards2"}">${card("Full All-Pro group", q.full, FULL)}${card("At least one missing", q.miss, MISS)}${q.none.n ? card("No All-Pro group that season", q.none, NONE) : ""}</div>
      ${q.grp.n ? `<div class="ah-two">
        <div><h3 class="na-h3">By how many were missing</h3>${q.bym.map((r, i) => `<div class="ah-bm"><span>${bm[i]}</span><span class="ah-bmr">${r.n ? rec(r) : "\u2013"}</span><span class="na-bar ah-bb">${r.n ? bar(r.epa, i ? MISS : FULL) : ""}</span><span class="na-pv">${r.n ? f3(r.epa) : ""}</span></div>`).join("")}</div>
        <div><h3 class="na-h3">Teammate by teammate</h3><p class="hint">Only seasons when he was in the group. Bars are EPA per dropback with him (blue) and without (orange).</p>
          <table class="ah-mates"><thead><tr><th class="left">Teammate</th><th>With him</th><th>Without</th><th class="ah-bh"></th></tr></thead><tbody>
          ${mates.map((m) => `<tr><td class="left"><b>${m.name}</b><small>${m.pos ? m.pos + ", " : ""}All-Pro ${m.sel.join(", ")}</small></td><td>${rec(m.on)}<small>${f3(m.on.epa)}</small></td><td>${m.off.n ? rec(m.off) : "never out"}<small>${m.off.n ? f3(m.off.epa) : ""}</small></td>
            <td class="ah-pair"><span class="na-bar ah-bb">${bar(m.on.epa, FULL)}</span><span class="na-bar ah-bb">${m.off.n ? bar(m.off.epa, MISS) : ""}</span></td></tr>`).join("")}</tbody></table></div></div>` : ""}
      <h3 class="na-h3">Every start</h3><p class="hint">One square per game, a row per season. Filled is a win, hollow a loss. Blue: full group playing; orange: at least one missing; gray: no All-Pro group that season.</p>
      <div class="ah-strip" id="strip"></div>`;
    $("#pick").addEventListener("change", (e) => pick(e.target.value));
    strip(q);
  }

  function strip(q) {
    const box = $("#strip"); box.innerHTML = "";
    const bySeason = {}; q.games.forEach((g) => (bySeason[g[0]] = bySeason[g[0]] || []).push(g));
    Object.keys(bySeason).sort().forEach((s) => {
      const row = document.createElement("div"); row.className = "ah-srow";
      const gs = bySeason[s]; const nf = gs.filter((g) => g[7] && !g[8].length), nm = gs.filter((g) => g[8].length);
      row.innerHTML = `<span class="ah-sy">${s}</span><span class="ah-sq"></span><span class="ah-ss">${gs.filter((g) => g[4] === 1).length}\u2013${gs.filter((g) => g[4] === 0).length}</span>`;
      const sq = row.querySelector(".ah-sq");
      gs.forEach((g) => {
        const col = !g[7] ? NONE : g[8].length ? MISS : FULL;
        const c = document.createElement("i"); c.className = "ah-g"; c.style.borderColor = col; if (g[4] === 1) c.style.background = col; else if (g[4] === 0.5) c.style.background = `linear-gradient(135deg, ${col} 50%, transparent 50%)`;
        c.addEventListener("mousemove", (e) => tip(e, `<b>${g[0]} week ${g[1]}</b>, ${g[2]} vs ${g[3]}<br>${g[4] === 1 ? "Win" : g[4] === 0 ? "Loss" : "Tie"}, ${f3(g[5])} EPA per dropback on ${g[6]} dropbacks<br>${!g[7] ? "No All-Pro group" : g[8].length ? "Missing: " + g[8].join(", ") : "Full group played"}`));
        c.addEventListener("mouseleave", untip);
        sq.appendChild(c);
      });
      box.appendChild(row);
    });
  }

  function board() {
    const tb = $("#board");
    const cols = [["starts", "Starts"], ["fn", "Full group"], ["fe", "EPA"], ["mn", "One missing"], ["me", "EPA"], ["drop", "Drop"], ["nn", "No group"], ["ne", "EPA"]];
    const v = (q, k) => ({ starts: q.starts, fn: q.full.n, fe: q.full.epa, mn: q.miss.n, me: q.miss.epa, drop: q.full.n && q.miss.n ? q.full.epa - q.miss.epa : null, nn: q.none.n, ne: q.none.epa }[k]);
    const rows = D.qbs.slice().sort((a, b) => S.bd * ((v(a, S.bs) ?? -9) - (v(b, S.bs) ?? -9)));
    tb.innerHTML = `<thead><tr class="cols"><th class="left">QB</th>${cols.map(([k, l]) => `<th><button type="button" class="comp-link" data-k="${k}">${l}${S.bs === k ? (S.bd < 0 ? " \u2193" : " \u2191") : ""}</button></th>`).join("")}</tr></thead><tbody>${rows.map((q) => `<tr data-id="${q.id}"${q.id === S.cur ? ' class="sel"' : ""}><td class="left tmn">${q.name}<span class="tm">${q.team}</span></td><td>${q.starts}</td>
      <td>${q.full.n ? rec(q.full) : "\u2013"}</td><td>${f3(q.full.epa)}</td><td>${q.miss.n ? rec(q.miss) : "\u2013"}</td><td>${f3(q.miss.epa)}</td>
      <td class="heat">${v(q, "drop") == null ? "\u2013" : `<span style="background:${heat(-v(q, "drop") * 10, 2)}">${f3(-v(q, "drop"))}</span>`}</td><td>${q.none.n ? rec(q.none) : "\u2013"}</td><td>${f3(q.none.epa)}</td></tr>`).join("")}</tbody>`;
    tb.querySelectorAll(".comp-link").forEach((b) => b.addEventListener("click", () => { const k = b.dataset.k; if (S.bs === k) S.bd *= -1; else { S.bs = k; S.bd = -1; } board(); }));
    tb.querySelectorAll("tbody tr").forEach((tr) => tr.addEventListener("click", () => pick(tr.dataset.id)));
  }

  ["metric", "sort"].forEach((id) => { const b = $("#" + id); b.querySelectorAll("button").forEach((x) => { x.setAttribute("aria-pressed", String(S[id] === x.dataset.v)); x.addEventListener("click", () => { S[id] = x.dataset.v; b.querySelectorAll("button").forEach((y) => y.setAttribute("aria-pressed", String(y === x))); dumb(); }); }); });
  fetch("/data/allpro_help.json?v=1").then((r) => r.json()).then((d) => {
    D = d; $("#m-n").textContent = d.qbs.length; $("#m-s").textContent = d.qbs.reduce((s, q) => s + q.starts, 0).toLocaleString(); $("#m-t").textContent = d.through;
    if (S.cur && !d.qbs.find((q) => q.id === S.cur)) S.cur = null;
    dumb(); detail(); board();
  });
})();
