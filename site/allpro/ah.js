(function () {
  "use strict";
  const { el, $, tip, untip, heat, POS, NEG } = window.QS;
  const U = new URLSearchParams(location.search);
  const S = { all: U.get("all") === "1", more: false, nm: U.get("nm") === "1", metric: "epa", sort: "drop", cur: U.get("qb"), bs: "starts", bd: -1 };
  const FULL = "#3b93e6", MISS = "#e46f3a", NONE = "#70757d";
  let D;
  const rec = (r) => `${r.w}\u2013${r.l}${r.t ? "\u2013" + r.t : ""}`;
  const wp = (r) => (r.n ? (r.w + 0.5 * r.t) / r.n : null);
  const f3 = (v) => (v == null ? "\u2013" : (v >= 0 ? "+" : "\u2212") + Math.abs(v).toFixed(3));
  const pct = (v) => (v == null ? "\u2013" : Math.round(v * 100) + "%");
  const val = (r) => (S.metric !== "win" ? r.epa : wp(r));
  const fmt = (v) => (S.metric !== "win" ? f3(v) : pct(v));
  const qual = (q) => q.full.n >= 8 && q.miss.n >= 8;
  const last = (n) => n.split(" ").slice(-1)[0];

  const T = () => (S.nm ? "All-Pro or near miss" : "All-Pro");
  // near-miss selection: preset on/off and custom additions
  const NMS = { off: new Set((U.get("off") || "").split(",").filter(Boolean).map(Number)), add: (U.get("add") || "").split(",").filter(Boolean).map((x) => { const [p, y] = x.split("."); return { p: +p, years: [+y], why: "your pick", custom: true }; }) };
  const span = (ys, only) => only || [...new Set(ys.flatMap((y) => [y, y + 1, y + 2]))].filter((y) => y <= 2026).sort();
  function eligMap() {
    const E = new Map();
    const put = (p, seasons, info) => { let e = E.get(p); if (!e) { e = { seasons: new Set(), info }; E.set(p, e); } else if (info.nm) { e.info = { ...e.info, nmSel: info.sel, why: info.why }; } seasons.forEach((y) => e.seasons.add(y)); };
    D.ap.forEach((a) => put(a.p, span(a.years), { nm: false, sel: a.years }));
    if (S.nm) nmList().forEach((n) => { if (!NMS.off.has(n.p)) put(n.p, span(n.years, n.only), { nm: true, sel: n.years, why: n.why }); });
    return E;
  }
  function applyURLExtras() { NMS.add = NMS.add.filter((c) => { const pre = D.nm.find((n) => n.p === c.p); if (!pre) return true; c.years.forEach((y) => { if (!pre.years.includes(y)) { pre.years = [...pre.years, y].sort(); pre._extra = [...(pre._extra || []), y]; } }); return false; }); const m = new Map(); NMS.add.forEach((c) => { const e = m.get(c.p); e ? e.years.push(...c.years) : m.set(c.p, c); }); NMS.add = [...m.values()]; }
  const nmList = () => [...D.nm.filter((n) => S.all || !n.hist), ...NMS.add.filter((c) => !D.nm.some((n) => n.p === c.p))];
  const sumG = (gs) => { const w = gs.filter((g) => g[4] === 1).length, l = gs.filter((g) => g[4] === 0).length, t = gs.length - w - l, db = gs.reduce((s, g) => s + g[6], 0); return { w, l, t, n: gs.length, epa: db ? gs.reduce((s, g) => s + g[5] * g[6], 0) / db : null }; };
  function compute() {
    const E = eligMap(), nameOf = (p) => D.players[p][0];
    const grpCache = {};
    const group = (t, s) => { const k = t + "|" + s; if (!(k in grpCache)) grpCache[k] = (D.tsp[k] || []).filter((p) => { const e = E.get(p); return e && e.seasons.has(s); }); return grpCache[k]; };
    D.qbs = D.raw.filter((q) => S.all || q.cur).map((q) => {
      const games = [], mates = new Map();
      q.games.forEach((g) => {
        const grp = group(g[2], g[0]), pres = new Set(g[8]), miss = grp.filter((p) => !pres.has(p));
        games.push([g[0], g[1], g[2], g[3], g[4], S.metric === "adj" ? g[7] : g[5], g[6], grp.length, miss.map(nameOf)]);
        grp.forEach((p) => { const m = mates.get(p) || { on: [], off: [], seasons: new Set() }; (pres.has(p) ? m.on : m.off).push(games[games.length - 1]); m.seasons.add(g[0]); mates.set(p, m); });
      });
      const G = games.filter((g) => g[7]);
      const yrs = games.map((g) => g[0]);
      const tc = {}; games.forEach((g) => (tc[g[2]] = (tc[g[2]] || 0) + 1));
      const main = Object.keys(tc).sort((a, b) => tc[b] - tc[a] || (games.findLast((g) => g[2] === b)[0] - games.findLast((g) => g[2] === a)[0]))[0];
      return { id: q.id, name: q.name, team: S.all ? main : q.team, cur: q.cur, games, starts: games.length, seasons: `${Math.min(...yrs)}-${Math.max(...yrs)}`,
        all: sumG(games), grp: sumG(G), full: sumG(G.filter((g) => !g[8].length)), miss: sumG(G.filter((g) => g[8].length)), none: sumG(games.filter((g) => !g[7])),
        bym: [sumG(G.filter((g) => !g[8].length)), sumG(G.filter((g) => g[8].length === 1)), sumG(G.filter((g) => g[8].length >= 2))],
        mates: [...mates].map(([p, m]) => { const i = E.get(p).info; return { name: nameOf(p), pos: D.players[p][1], sel: i.sel, nm: i.nm, nmSel: i.nmSel, why: i.why, seasons: [...m.seasons].sort(), on: sumG(m.on), off: sumG(m.off) }; }) };
    });
  }
  function nmBox() {
    const nb = $("#nm-box"); nb.hidden = !S.nm; if (!S.nm) return;
    const row = (n) => `<li><label><input type="checkbox" data-p="${n.p}"${NMS.off.has(n.p) ? "" : " checked"}> <b>${D.players[n.p][0]}</b> ${D.players[n.p][1]}</label><small>${(D.ap.find((x) => x.p === n.p) || {}).years ? `All-Pro ${D.ap.find((x) => x.p === n.p).years.join(", ")}; ` : ""}near miss ${n.years.join(", ")}; counts ${span(n.years, n.only).join(", ")}; ${n.why}</small>${n.custom ? `<button type="button" class="ah-x" data-rm="${n.p}" aria-label="Remove ${D.players[n.p][0]}">Remove</button>` : ""}</li>`;
    nb.innerHTML = `<p><b>Near misses.</b> Players who never made AP All-Pro but played at that level. Each counts in his near-miss season and the two after it, the same rule as an All-Pro. Untick anyone you don't buy, or add your own.</p>
      <ul>${nmList().map(row).join("")}</ul>
      <form class="ah-add" id="nm-add"><label>Player <input list="nm-names" id="nm-name" autocomplete="off" placeholder="Start typing a name"></label>
        <label>Near-miss season <select id="nm-year">${Array.from({ length: 27 }, (_, i) => 2026 - i).map((y) => `<option${y === 2025 ? " selected" : ""}>${y}</option>`).join("")}</select></label>
        <button type="submit" class="comp-link">Add player</button><span class="hint" id="nm-msg"></span></form>
      <datalist id="nm-names">${D.labels.map((l) => `<option value="${l}">`).join("")}</datalist>`;
    nb.querySelectorAll("input[type=checkbox]").forEach((c) => c.addEventListener("change", () => { const p = +c.dataset.p; c.checked ? NMS.off.delete(p) : NMS.off.add(p); refresh(); }));
    nb.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => { const p = +b.dataset.rm; NMS.add = NMS.add.filter((c) => c.p !== p); NMS.off.delete(p); refresh(true); }));
    $("#nm-add").addEventListener("submit", (e) => {
      e.preventDefault(); const v = $("#nm-name").value.trim(), y = +$("#nm-year").value, p = D.byLabel.get(v);
      if (p == null) { $("#nm-msg").textContent = "Pick a name from the list. Linemen and skill players from 2000 on."; return; }
      const apy = (D.ap.find((a) => a.p === p) || {}).years;
      if (apy && span([y]).every((s) => span(apy).includes(s))) { $("#nm-msg").textContent = `${D.players[p][0]} already counts in ${span([y]).join(", ")} as an All-Pro.`; return; }
      const ex = nmList().find((n) => n.p === p);
      if (ex) { if (!ex.years.includes(y)) { ex.years = [...ex.years, y].sort(); if (!ex.custom) ex._extra = [...(ex._extra || []), y]; } } else NMS.add.push({ p, years: [y], why: "your pick", custom: true });
      NMS.off.delete(p); refresh(true);
    });
  }
  function refresh(box) { compute(); scopeUI(); if (box) nmBox(); dumb(); never(); detail(); short(); board(); setURL(); }
  function scopeUI() { $("#m-n").textContent = D.qbs.length; $("#m-s").textContent = D.qbs.reduce((s, q) => s + q.starts, 0).toLocaleString(); $("#short-sec").hidden = S.all; $("#board-h").textContent = S.all ? "Every quarterback since 2000" : "Every 2026 starter"; $("#board-p").textContent = S.all ? "Every quarterback who started a regular-season game from 2000 on, including those whose teams never had an All-Pro on offense in the window. Click a column to sort and a name for his breakdown." : "All quarterbacks who started a game in 2026, including those whose teams never had an All-Pro on offense in the window. Click a column to sort and a name for his breakdown."; }
  function render() { compute(); if (S.cur && !D.qbs.find((q) => q.id === S.cur)) S.cur = null; scopeUI(); nmBox(); dumb(); never(); detail(); short(); board(); }
  function setURL() { const p = new URLSearchParams(); if (S.cur) p.set("qb", S.cur); if (S.all) p.set("all", "1"); if (S.nm) { p.set("nm", "1"); if (NMS.off.size) p.set("off", [...NMS.off].join(",")); const ad = []; NMS.add.forEach((c) => c.years.forEach((y) => ad.push(c.p + "." + y))); D.nm.forEach((n) => n._extra && n._extra.forEach((y) => ad.push(n.p + "." + y))); if (ad.length) p.set("add", ad.join(",")); } history.replaceState(null, "", p.toString() ? "?" + p : location.pathname); }

  function dumb() {
    const box = $("#dumb"); box.innerHTML = "";
    let Q = D.qbs.filter(qual);
    const key = { drop: (q) => val(q.full) - val(q.miss), full: (q) => val(q.full), miss: (q) => val(q.miss) }[S.sort];
    Q.sort((a, b) => key(b) - key(a));
    const nQ = Q.length, LIM = 30;
    if (!S.more && Q.length > LIM) Q = Q.slice(0, LIM);
    const epa = S.metric !== "win";
    const lo = epa ? -0.25 : 0, hi = epa ? 0.35 : 1;
    const ticks = epa ? [-0.2, -0.1, 0, 0.1, 0.2, 0.3] : [0, 0.25, 0.5, 0.75, 1];
    const tl = (t) => (epa ? (t > 0 ? "+" : t < 0 ? "\u2212" : "") + Math.abs(t).toFixed(1) : Math.round(t * 100) + "%");
    const ax = document.createElement("div"); ax.className = "ah-row ah-axis";
    ax.innerHTML = `<span></span><svg></svg><span class="ah-rh">Full group</span><span class="ah-rh">One missing</span>`;
    box.appendChild(ax);
    const W = Math.max(120, Math.round(ax.querySelector("svg").getBoundingClientRect().width)), P = 10;
    const X = (v) => P + ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (W - 2 * P);
    const H = 36, cy = H / 2;
    const axs = ax.querySelector("svg"); axs.setAttribute("viewBox", `0 0 ${W} 22`); axs.setAttribute("width", W); axs.setAttribute("height", 22);
    axs.innerHTML = ticks.map((t) => `<text x="${X(t)}" y="15" text-anchor="middle" class="na-ax">${tl(t)}</text>`).join("");
    Q.forEach((q) => {
      const row = document.createElement("div"); row.className = "ah-row ah-drow" + (q.id === S.cur ? " sel" : ""); row.setAttribute("role", "listitem");
      const vf = val(q.full), vm = val(q.miss), a = X(vf), b = X(vm);
      const up = vm > vf;
      row.innerHTML = `<button type="button" class="ah-name">${q.name}<span>${q.team}</span></button>
        <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${ticks.map((t) => `<line x1="${X(t)}" x2="${X(t)}" y1="0" y2="${H}" class="${t === 0 && epa ? "ah-zero" : "ah-grid"}"/>`).join("")}
          <line x1="${a}" x2="${b}" y1="${cy}" y2="${cy}" class="ah-conn${up ? " up" : ""}"/>
          <circle cx="${b}" cy="${cy}" r="7" fill="${MISS}" class="ah-c"/><circle cx="${a}" cy="${cy}" r="7" fill="${FULL}" class="ah-c"/>
          <text x="${(a + b) / 2}" y="${cy - 9}" text-anchor="middle" class="ah-dl">${Math.abs(b - a) > 46 ? (epa ? f3(vm - vf) : (vm - vf > 0 ? "+" : "\u2212") + Math.round(Math.abs(vm - vf) * 100)) : ""}</text></svg>
        <span class="ah-rec">${rec(q.full)} <small>${fmt(vf)}</small></span><span class="ah-rec">${rec(q.miss)} <small>${fmt(vm)}</small></span>`;
      row.addEventListener("click", () => pick(q.id));
      row.querySelector("svg").addEventListener("mousemove", (e) => tip(e, `<b>${q.name}</b><br>Full group: ${rec(q.full)}, ${pct(wp(q.full))} wins, ${f3(q.full.epa)} EPA per dropback<br>At least one missing: ${rec(q.miss)}, ${pct(wp(q.miss))} wins, ${f3(q.miss.epa)}`));
      row.querySelector("svg").addEventListener("mouseleave", untip);
      box.appendChild(row);
    });
    if (nQ > LIM) { const mb = document.createElement("button"); mb.type = "button"; mb.className = "comp-link ah-moreq"; mb.textContent = S.more ? "Show fewer" : `Show all ${nQ}`; mb.addEventListener("click", () => { S.more = !S.more; dumb(); }); box.appendChild(mb); }
    $("#fig-hint").textContent = `${nQ} quarterbacks with at least 8 starts each way${nQ > LIM && !S.more ? `, top ${LIM} shown` : ""}. ${S.metric === "adj" ? "EPA per dropback adjusted for each opponent's pass defense" : epa ? "EPA per dropback" : "Win percentage"}, regular season. The number over each line is the change when someone is missing. Select a row for his breakdown.`;
  }

  const zero = (g) => !g[7] || g[8].length >= g[7];

  function never() {
    const box = $("#never"); box.innerHTML = "";
    const nev = D.qbs.filter((q) => q.starts >= 10 && !q.games.some(zero)).sort((a, b) => b.starts - a.starts);
    const con = ["Josh Allen", "Lamar Jackson"].map((n) => D.qbs.find((q) => q.name === n)).filter(Boolean);
    const line = (q, contrast) => {
      const z = q.games.filter(zero), r = document.createElement("div"); r.className = "ah-nrow" + (contrast ? " con" : "");
      r.innerHTML = `<button type="button" class="ah-name">${q.name}<span>${q.team}</span></button><p class="ah-nst"><b>${q.starts}</b> starts, ${rec(q.all)}<br>${z.length ? `<b>${z.length}</b> with no ${T()} on the field, ${rec(sumG(z))}` : `None without an ${T()}`}</p><span class="ah-nsq"></span>`;
      const sq = r.querySelector(".ah-nsq");
      q.games.forEach((g) => { const col = zero(g) ? NONE : g[8].length ? MISS : FULL; const c = document.createElement("i"); c.className = "ah-n"; c.style.borderColor = col; if (g[4] === 1) c.style.background = col; sq.appendChild(c);
        c.addEventListener("mousemove", (e) => tip(e, `<b>${q.name}</b>, ${g[0]} week ${g[1]} vs ${g[3]}<br>${g[4] === 1 ? "Win" : g[4] === 0 ? "Loss" : "Tie"}, ${f3(g[5])} EPA per dropback<br>${zero(g) ? `No ${T()} on the field` : g[8].length ? "Missing: " + g[8].join(", ") : "Full group"}`)); c.addEventListener("mouseleave", untip); });
      r.querySelector("button").addEventListener("click", () => pick(q.id));
      return r;
    };
    const zc = (q) => (q ? q.games.filter(zero).length : 0), mh = D.qbs.find((q) => q.name === "Patrick Mahomes");
    const nw = ["Zero","One","Two","Three","Four","Five","Six","Seven","Eight"];
    $("#never-l").textContent = `${nw[nev.length] || nev.length} ${S.all ? "quarterback" : "2026 starter"}${nev.length === 1 ? " has" : "s have"} never started a game without at least one ${T()} teammate on the field${nev.length ? `. ${last(nev[0].name)} has done it ${nev[0].starts} times` : ""}. For contrast, Josh Allen has made ${zc(con[0])} starts with none, and Lamar Jackson ${zc(con[1])}.`;
    nev.forEach((q) => box.appendChild(line(q)));
    const h = document.createElement("p"); h.className = "ah-nsep"; h.textContent = "For contrast"; box.appendChild(h);
    con.forEach((q) => box.appendChild(line(q, true)));
  }

  function riser(q) {
    if (!(q.full.n >= 5 && q.miss.n >= 5 && q.miss.epa - q.full.epa > 0.04)) return "";
    const out = {}; q.games.forEach((g) => g[8].forEach((m) => (out[m] = out[m] || []).push(g)));
    const ms = Object.keys(out).map((n) => ({ n, m: q.mates.find((x) => x.name === n), r: sumG(out[n]), yrs: [...new Set(out[n].map((g) => g[0]))] })).sort((a, b) => b.r.n - a.r.n);
    const maxOut = Math.max(...q.games.map((g) => g[8].length));
    const small = q.full.n < 8 || q.miss.n < 8;
    const others = D.qbs.filter((x) => x.full.n >= 8 && x.miss.n >= 8).length;
    const better = D.qbs.filter((x) => x.full.n >= 8 && x.miss.n >= 8 && x.miss.epa > x.full.epa).length;
    return `<div class="ah-rise"><h3>Better with someone out</h3>
      <p>${last(q.name)}'s EPA per dropback goes up when ${maxOut <= 1 ? "one of his" : "any of his"} ${S.nm ? "All-Pros or near misses" : "All-Pros"} sits, from ${f3(q.full.epa)} to ${f3(q.miss.epa)}, and his record goes from ${rec(q.full)} to ${rec(q.miss)}. ${small ? "The sample is small, so treat it with care." : `Only ${better} of the ${others} quarterbacks with eight starts each way have done that.`}${maxOut <= 1 && q.games.every((g) => g[7] && g[8].length < g[7]) ? ` He has never had more than one out at a time, and never started without an ${T()} beside him.` : ""}</p>
      <div class="ah-rl">${ms.map((x) => `<div class="ah-out"><p><b>${x.n}</b><small>${x.m && x.m.pos ? x.m.pos + ", " : ""}out ${x.r.n} start${x.r.n === 1 ? "" : "s"} in ${x.yrs.join(", ")}</small></p><p class="ah-or">${rec(x.r)}<small>${f3(x.r.epa)}</small></p></div>`).join("")}</div></div>`;
  }

  function short() {
    const box = $("#short");
    const rest = D.qbs.filter((q) => !qual(q));
    const groups = [
      ["No All-Pro group yet", "No offensive All-Pro teammate in the two-season window in any of his seasons.", rest.filter((q) => !q.grp.n), (q) => `${q.starts} start${q.starts === 1 ? "" : "s"}, ${rec(q.all)}`],
      ["Everyone has always played", "He has had an All-Pro group, and every member has played in every one of those starts.", rest.filter((q) => q.grp.n && !q.miss.n), (q) => `${rec(q.full)} with the full group, ${f3(q.full.epa)}`],
      ["Too few starts one way", "Fewer than eight starts with the full group or with one missing.", rest.filter((q) => q.grp.n && q.miss.n), (q) => `Full ${rec(q.full)}, missing ${rec(q.miss)}`],
    ];
    box.innerHTML = groups.map(([h, d, qs, f]) => `<div class="ah-sg"><h3 class="na-h3">${h} <span>${qs.length}</span></h3><p class="hint">${d}</p><ul>${qs.sort((a, b) => b.starts - a.starts).map((q) => `<li><button type="button" data-id="${q.id}"><b>${q.name}</b> <span class="tm">${q.team}</span><small>${f(q)}</small></button></li>`).join("")}</ul></div>`).join("");
    box.querySelectorAll("button[data-id]").forEach((b) => b.addEventListener("click", () => pick(b.dataset.id)));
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
    s += d > 0.08 ? ` That is one of the bigger drops among ${S.all ? "quarterbacks since 2000" : "2026 starters"}.` : d < -0.03 ? ` He has been better with someone out, which is rare.` : ` His efficiency barely moves.`;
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
      ${riser(q)}
      <div class="ah-cards${q.none.n ? "" : " ah-cards2"}">${card("Full group", q.full, FULL)}${card("At least one missing", q.miss, MISS)}${q.none.n ? card(S.nm ? "No All-Pro or near miss that season" : "No All-Pro group that season", q.none, NONE) : ""}</div>
      ${q.grp.n ? `<div class="ah-two">
        <div><h3 class="na-h3">By how many were missing</h3>${q.bym.map((r, i) => `<div class="ah-bm"><span>${bm[i]}</span><span class="ah-bmr">${r.n ? rec(r) : "\u2013"}</span><span class="na-bar ah-bb">${r.n ? bar(r.epa, i ? MISS : FULL) : ""}</span><span class="na-pv">${r.n ? f3(r.epa) : ""}</span></div>`).join("")}</div>
        <div><h3 class="na-h3">Teammate by teammate</h3><p class="hint">Only seasons when he was in the group. Bars are EPA per dropback with him (blue) and without (orange).</p>
          <table class="ah-mates"><thead><tr><th class="left">Teammate</th><th>With him</th><th>Without</th><th class="ah-bh"></th></tr></thead><tbody>
          ${mates.map((m) => `<tr><td class="left"><b>${m.name}</b>${m.nm || m.nmSel ? ' <span class="ah-nmt">near miss</span>' : ""}<small>${m.pos ? m.pos + ", " : ""}${m.nm ? `near miss ${m.sel.join(", ")} (${m.why})` : "All-Pro " + m.sel.join(", ") + (m.nmSel ? `; near miss ${m.nmSel.join(", ")} (${m.why})` : "")}</small></td><td>${rec(m.on)}<small>${f3(m.on.epa)}</small></td><td>${m.off.n ? rec(m.off) : "never out"}<small>${m.off.n ? f3(m.off.epa) : ""}</small></td>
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

  ["metric", "sort"].forEach((id) => { const b = $("#" + id); b.querySelectorAll("button").forEach((x) => { x.setAttribute("aria-pressed", String(S[id] === x.dataset.v)); x.addEventListener("click", () => { const was = S.metric; S[id] = x.dataset.v; b.querySelectorAll("button").forEach((y) => y.setAttribute("aria-pressed", String(y === x))); if (id === "metric" && (was === "adj" || S.metric === "adj")) refresh(); else dumb(); }); }); });
  fetch("/data/allpro_help2.json?v=9").then((r) => r.json()).then((d) => {
    D = d; D.raw = d.qbs;
    const cnt = {}; d.players.forEach((p) => (cnt[p[0]] = (cnt[p[0]] || 0) + 1));
    D.labels = []; D.byLabel = new Map();
    d.players.forEach((p, i) => { if (p[1] === "QB" || !p[1]) return; const l = cnt[p[0]] > 1 ? `${p[0]} (${p[1]}, ${i})` : p[0]; D.labels.push(l); D.byLabel.set(l, i); });
    D.labels.sort();
     $("#m-s").textContent = d.qbs.reduce((s, q) => s + q.games.length, 0).toLocaleString(); $("#m-t").textContent = d.through;
    const scb = $("#scope"); scb.querySelectorAll("button").forEach((x) => { x.setAttribute("aria-pressed", String(String(S.all) === x.dataset.v)); x.addEventListener("click", () => { S.all = x.dataset.v === "true"; S.more = false; scb.querySelectorAll("button").forEach((y) => y.setAttribute("aria-pressed", String(y === x))); render(); setURL(); }); });
    const nmb = $("#nmode"); nmb.querySelectorAll("button").forEach((x) => { x.setAttribute("aria-pressed", String(String(S.nm) === x.dataset.v)); x.addEventListener("click", () => { S.nm = x.dataset.v === "true"; nmb.querySelectorAll("button").forEach((y) => y.setAttribute("aria-pressed", String(y === x))); render(); setURL(); }); });
    applyURLExtras(); render();
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(dumb, 150); });
  });
})();
