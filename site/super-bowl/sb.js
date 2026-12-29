(function () {
  "use strict";
  const POS = "#3b93e6", TEXT = "#eceae4", T2 = "#a9adb3", T3 = "#70757d", RULE = "#2d3137", BG = "#16181b";
  const NS = "http://www.w3.org/2000/svg";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ord = (n) => { const m = n % 100; if (m >= 11 && m <= 13) return n + "th"; return n + (["th", "st", "nd", "rd"][n % 10] || "th"); };
  function el(tag, a, p) { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }

  const tip = $("#tip");
  const show = (e, h) => { tip.innerHTML = h; tip.hidden = false; move(e); };
  const move = (e) => { if (tip.hidden) return; const r = tip.getBoundingClientRect(); let x = e.clientX + 14, y = e.clientY + 14; if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14; if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14; tip.style.left = x + "px"; tip.style.top = y + "px"; };
  const hide = () => { tip.hidden = true; };
  function hover(node, html) {
    node.addEventListener("mouseenter", (e) => show(e, html));
    node.addEventListener("mousemove", move);
    node.addEventListener("mouseleave", hide);
  }

  const SETS = [
    { key: "mkt", label: "Vegas point spread", long: "Top 8 in Vegas point spread" },
    { key: "net", label: "Net EPA per play", long: "Top 8 in net EPA per play" },
    { key: "def", label: "Defense ANY/A allowed", long: "Top 8 in defense ANY/A allowed" },
  ];

  fetch("/data/sb_2026.json").then((r) => r.json()).then((d) => {
    $("#m-hist").textContent = d.meta.seasons;
    $("#m-through").textContent = "Through " + d.meta.through;
    $("#m-n").textContent = d.meta.n_champs;
    callouts(d);
    odds(d);
    scorecard(d);
    venn(d);
    pred(d);
    champs(d);
    let t;
    addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { venn(d); pred(d); odds(d); }, 150); });
  });

  function callouts(d) {
    const core = d.teams.filter((t) => t.sets.length === 3).map((t) => t.team);
    $("#sb-callouts").innerHTML =
      `<div><b class="up">${d.meta.champs_in_core} of ${d.meta.n_champs}</b><span>champions since 2000 were top eight in all three stats</span></div>` +
      `<div><b>${d.meta.avg_core}</b><span>teams a season fit all three on average, out of 32</span></div>` +
      `<div><b>${core.length}</b><span>fit all three this season: ${core.join(", ")}</span></div>`;
  }

  const pc = (v) => (v >= 0.995 ? ">99%" : v > 0 && v < 0.005 ? "<1%" : Math.round(v * 100) + "%");
  // ---------- Title odds ----------
  function odds(d) {
    const box = $("#odds");
    const list = d.odds.slice().sort((a, b) => b.win - a.win);
    const max = Math.max(...list.map((o) => Math.max(o.win, o.market)));
    box.innerHTML = `<table class="otab"><thead><tr><th class="l">Team</th><th>Playoffs</th><th>Bye</th><th>Reach SB</th><th>Win SB</th><th class="l wide"><span class="visually-hidden">Model against market</span></th><th>Market</th></tr></thead><tbody>` +
      list.map((o) => `<tr data-t="${esc(o.team)}"><td class="l"><b>${esc(o.team)}</b> <span>${o.rec}</span></td>` +
        `<td>${pc(o.po)}</td><td>${pc(o.bye)}</td><td>${pc(o.sb)}</td>` +
        `<td class="win">${pc(o.win)}</td><td class="l wide"><div class="obar"><i style="width:${(o.win / max) * 100}%"></i>${o.market ? `<s style="left:${(o.market / max) * 100}%"></s>` : ""}</div></td>` +
        `<td class="mk">${o.market ? pc(o.market) : "\u2013"}</td></tr>`).join("") + `</tbody></table>`;
    box.querySelectorAll("tr[data-t]").forEach((tr) => {
      const o = list.find((x) => x.team === tr.dataset.t);
      const gap = o.win - o.market;
      hover(tr, `<b>${esc(o.team)}</b> ${o.rec}<br>Model ${pc(o.win)} to win it all, market ${o.market ? pc(o.market) : "not listed"}<br>${Math.abs(gap) < 0.015 ? "Close to the market" : gap > 0 ? "Model is higher than the market" : "Model is lower than the market"}`);
    });
    const sub = $("#odds-sub");
    if (!sub.dataset.done) { sub.textContent += ` Market prices are from ${d.meta.odds_source}, with the bookmaker's margin removed.`; sub.dataset.done = 1; }
  }

  // ---------- Model scorecard ----------
  function scorecard(d) {
    const nice = { "closing game line (benchmark)": "Vegas line for each game", "spread + net EPA + def ANY/A": "Our model: spread + net EPA + def ANY/A", "Vegas spread": "Season Vegas spread alone",
      "opp-adj net EPA + def ANY/A": "Opponent-adjusted net EPA + def ANY/A", "net EPA": "Net EPA alone", "win %": "Win % alone", "home field only": "Home field only", "all 22 stats": "All 22 stats together", "point diff": "Point differential alone" };
    const keep = Object.keys(nice);
    const rows = d.model.filter((m) => keep.includes(m.name)).sort((a, b) => a.logloss - b.logloss);
    const base = d.model.find((m) => m.name === "home field only").logloss;
    const top = d.model.find((m) => m.name.startsWith("closing")).logloss;
    const skill = (m) => Math.max(0, (base - m.logloss) / (base - top));
    $("#scorecard").innerHTML = rows.map((m) => {
      const ours = m.name.startsWith("spread +");
      const sk = skill(m);
      return `<div class="srow${ours ? " ours" : ""}" title="Log loss ${m.logloss.toFixed(4)}"><span class="sl">${nice[m.name]}</span><span class="sb"><i style="width:${sk * 100}%"></i></span><span class="sv">${Math.round(sk * 100)}%</span></div>`;
    }).join("");
    $("#model-note").textContent = `Home teams won 64% of playoff games since 2000. Win % alone adds almost nothing once home field is known, which is why it isn't in the model. The Vegas line for each game is the bar to beat, since it also knows about injuries and weather. The model gets most of the way there using only the regular season. It was trained on ${d.meta.n_games} playoff games.`;
  }

  // ---------- Venn ----------
  function venn(d) {
    const box = $("#venn");
    const W = Math.min(760, Math.max(320, box.clientWidth || 700));
    const narrow = W < 560;
    const R = W * 0.255, H = W * 0.9;
    const cx = W / 2, cy = H * 0.5;
    const off = R * 0.7;
    const C = [
      { x: cx - off, y: cy - off * 0.58 },
      { x: cx + off, y: cy - off * 0.58 },
      { x: cx, y: cy + off * 0.62 },
    ];
    box.innerHTML = "";
    const s = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": "Venn diagram of 2026 teams by the three champion stats" }, box);
    const colors = ["#3b93e6", "#8fb9e8", "#eceae4"];
    C.forEach((c, i) => {
      el("circle", { cx: c.x, cy: c.y, r: R, fill: colors[i], "fill-opacity": 0.06, stroke: colors[i], "stroke-opacity": 0.7, "stroke-width": 1.2 }, s);
    });
    // set labels outside each circle
    const lab = [
      { x: C[0].x - R * 0.55, y: C[0].y - R - 14, a: "middle" },
      { x: C[1].x + R * 0.55, y: C[1].y - R - 14, a: "middle" },
      { x: C[2].x, y: C[2].y + R + 24, a: "middle" },
    ];
    SETS.forEach((st, i) => {
      const t = el("text", { x: lab[i].x, y: lab[i].y, "text-anchor": lab[i].a, class: "venn-set" }, s);
      t.textContent = st.long;
    });
    // region anchor points
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const away = (p, q, k) => ({ x: p.x + (p.x - q.x) * k, y: p.y + (p.y - q.y) * k });
    const center = { x: (C[0].x + C[1].x + C[2].x) / 3, y: (C[0].y + C[1].y + C[2].y) / 3 };
    const A = {
      "mkt|net|def": center,
      "mkt|net": away(mid(C[0], C[1]), C[2], 0.62),
      "mkt|def": away(mid(C[0], C[2]), C[1], 0.36),
      "net|def": away(mid(C[1], C[2]), C[0], 0.36),
      mkt: away(C[0], center, 0.72),
      net: away(C[1], center, 0.72),
      def: away(C[2], center, 0.72),
    };
    const groups = {};
    d.teams.filter((t) => t.sets.length).forEach((t) => { const k = t.sets.join("|"); (groups[k] = groups[k] || []).push(t); });
    const chipW = narrow ? 40 : 52, chipH = narrow ? 22 : 26, gap = 6;
    Object.entries(groups).forEach(([k, list]) => {
      list.sort((a, b) => a.net - b.net);
      const core = k === "mkt|net|def";
      const cols = Math.min(list.length, 2);
      const rows = Math.ceil(list.length / cols);
      const p = A[k];
      list.forEach((t, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const inRow = Math.min(cols, list.length - r * cols);
        const x = p.x - (inRow * chipW + (inRow - 1) * gap) / 2 + c * (chipW + gap);
        const y = p.y - (rows * chipH + (rows - 1) * gap) / 2 + r * (chipH + gap);
        const g = el("g", { class: "chip" + (core ? " core" : ""), tabindex: 0 }, s);
        el("rect", { x, y, width: chipW, height: chipH, rx: 2, fill: core ? POS : "#23262b", stroke: core ? POS : "#3a3e45" }, g);
        const tx = el("text", { x: x + chipW / 2, y: y + chipH / 2 + 4.5, "text-anchor": "middle", class: "chip-t" }, g);
        tx.textContent = t.team;
        const od = d.odds.find((o) => o.team === t.team);
        hover(g, `<b>${esc(t.team)}</b> ${t.rec}${od ? `, ${pc(od.win)} to win the title` : ""}<br>Vegas spread ${ord(t.mkt)} (favored by ${t.spread.toFixed(1)} on average)<br>Net EPA/play ${ord(t.net)} (${t.net_epa >= 0 ? "+" : ""}${t.net_epa.toFixed(3)})<br>Defense ANY/A allowed ${ord(t.deff)} (${t.def_anya.toFixed(2)})`);
      });
    });
    // side list: near misses
    const near = d.teams.filter((t) => t.sets.length < 3).map((t) => ({ ...t, worst: Math.max(t.mkt, t.net, t.deff) })).sort((a, b) => a.worst - b.worst).slice(0, 6);
    $("#venn-side").innerHTML = `<h3>Closest to the middle</h3><p class="sub">Teams missing at least one circle, by their weakest rank.</p><table class="mini"><thead><tr><th class="l">Team</th><th>Vegas</th><th>Net EPA</th><th>Def ANY/A</th></tr></thead><tbody>` +
      near.map((t) => `<tr><td class="l">${esc(t.team)} <span>${t.rec}</span></td>${[t.mkt, t.net, t.deff].map((v) => `<td class="${v <= d.meta.n ? "in" : "out"}">${ord(v)}</td>`).join("")}</tr>`).join("") +
      `</tbody></table>`;
  }

  // ---------- Predictor chart ----------
  let predAll = false, predData = null;
  document.addEventListener("click", (e) => { if (e.target.id === "pred-more") { predAll = !predAll; pred(predData); } });
  function pred(d) {
    predData = d;
    const box = $("#pred");
    const W = Math.max(320, box.clientWidth || 900);
    const narrow = W < 640;
    const rowH = 24, top = 26, labW = narrow ? 168 : 270, rightW = narrow ? 34 : 170;
    const all = d.metrics.slice().sort((a, b) => b.avg_pct - a.avg_pct);
    const list = predAll ? all : all.slice(0, 25);
    const btn = $("#pred-more");
    btn.textContent = predAll ? "Show top 25" : `Show all ${all.length} stats`;
    const H = top + list.length * rowH + 30;
    const x0 = labW, x1 = W - rightW;
    const xs = (v) => x0 + ((v - 0.3) / (0.9 - 0.3)) * (x1 - x0);
    box.innerHTML = "";
    const s = el("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": "Average percentile of the champion among playoff teams, by stat" }, box);
    const lo = 0.5 - 2 * d.meta.random_sd, hi = 0.5 + 2 * d.meta.random_sd;
    el("rect", { x: xs(lo), y: top - 10, width: xs(hi) - xs(lo), height: list.length * rowH + 6, fill: "#202327" }, s);
    [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].forEach((v) => {
      el("line", { x1: xs(v), x2: xs(v), y1: top - 10, y2: top + list.length * rowH, stroke: v === 0.5 ? "#4a4f57" : RULE, "stroke-dasharray": v === 0.5 ? "3 3" : "" }, s);
      const t = el("text", { x: xs(v), y: H - 8, "text-anchor": "middle", class: "ax" }, s); t.textContent = Math.round(v * 100);
    });
    const rt = el("text", { x: xs(0.5), y: 12, "text-anchor": "middle", class: "ax" }, s); rt.textContent = "Random";
    const PICK = new Set(["mkt_spread", "net_epa", "def_anya"]);
    list.forEach((m, i) => {
      const y = top + i * rowH + rowH / 2;
      const pick = PICK.has(m.key);
      const g = el("g", { class: "prow" }, s);
      el("rect", { x: 0, y: y - rowH / 2, width: W, height: rowH, fill: "transparent" }, g);
      const t = el("text", { x: labW - 12, y: y + 4, "text-anchor": "end", class: "plbl" + (pick ? " pick" : "") }, g); t.textContent = narrow ? (m.label.startsWith("Defense ") ? m.label.replace(" allowed", "") : m.label).replace("Defense ", "Def ").replace("Offense ", "Off ").replace(", opponent adjusted", ", opp adj").replace(" (avg)", "") : m.label;
      const sig = m.q < 0.05;
      el("rect", { x: xs(Math.max(0.3, m.lo)), y: y - 3.5, width: xs(Math.min(0.9, m.hi)) - xs(Math.max(0.3, m.lo)), height: 7, rx: 3.5, fill: pick ? "#1d4166" : "#2c3036" }, g);
      el("circle", { cx: xs(m.avg_pct), cy: y, r: pick ? 5.5 : 4, fill: sig ? (pick ? POS : T2) : BG, stroke: sig ? BG : T2, "stroke-width": sig ? 2 : 1.4 }, g);
      const v = el("text", { x: xs(Math.min(0.9, m.hi)) + 8, y: y + 4, "text-anchor": "start", class: "pval" }, g); v.textContent = Math.round(m.avg_pct * 100);
      if (!narrow) { const r = el("text", { x: W - 2, y: y + 4, "text-anchor": "end", class: "ax" }, g); r.textContent = `best playoff team ${m.best} of 26`; }
      hover(g, `<b>${esc(m.label)}</b><br>Score ${Math.round(m.avg_pct * 100)}, plausible range ${Math.round(m.lo * 100)} to ${Math.round(m.hi * 100)}<br>${m.q < 0.05 ? "Beats chance after accounting for testing 59 stats" : "Not clearly better than chance once 59 stats are tested"}<br>Champion was the best playoff team ${m.best} times and top 3 ${m.top3} times<br>Champion was top 10 in the league ${m.top10} of 26 times`);
    });
  }

  // ---------- Champion grid ----------
  function champs(d) {
    const N = d.meta.n;
    const cell = (v, lab) => `<td class="${v <= N ? "in" : "out"}" style="--a:${v <= N ? 1 - (v - 1) / (N * 1.6) : 0}" data-tip="${lab}: ${ord(v)} in the league">${v}</td>`;
    const rows = d.champs.slice().reverse().map((c) => {
      const all = c.mkt <= N && c.net <= N && c.deff <= N;
      return `<tr><td class="l yr">${c.season}</td><td class="l tm">${esc(c.team)} <span>${c.rec}</span></td>` +
        cell(c.mkt, "Vegas point spread") + cell(c.net, "Net EPA per play") + cell(c.deff, "Defense ANY/A allowed") +
        `<td class="fit">${all ? "All three" : ""}</td></tr>`;
    }).join("");
    $("#champs").innerHTML = `<table class="cgrid"><thead><tr><th class="l">Season</th><th class="l">Champion</th><th>Vegas</th><th>Net EPA</th><th>Def ANY/A</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
    document.querySelectorAll("#champs td[data-tip]").forEach((td) => hover(td, esc(td.dataset.tip)));
  }
})();
