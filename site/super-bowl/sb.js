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
    { key: "def", label: "Defense ANY/A allowed", long: "Top 12 in defense ANY/A allowed" },
  ];

  fetch("/data/sb_2026.json").then((r) => r.json()).then((d) => {
    $("#m-hist").textContent = d.meta.seasons;
    $("#m-through").textContent = "Through " + d.meta.through;
    $("#m-n").textContent = d.meta.n_champs;
    callouts(d);
    venn(d);
    pred(d);
    champs(d);
    let t;
    addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { venn(d); pred(d); }, 150); });
  });

  function callouts(d) {
    const core = d.teams.filter((t) => t.sets.length === 3).map((t) => t.team);
    $("#sb-callouts").innerHTML =
      `<div><b class="up">${d.meta.champs_in_core} of ${d.meta.n_champs}</b><span>champions since 2000 were inside all three circles, and ${d.meta.last15} of the last 15</span></div>` +
      `<div><b>${d.meta.avg_core}</b><span>teams a season fit all three on average, so each has won about 1 time in ${Math.round(d.meta.avg_core * d.meta.n_champs / d.meta.champs_in_core)}</span></div>` +
      `<div><b>${core.length}</b><span>fit all three this season: ${core.join(", ")}</span></div>`;
  }

  const pc = (v) => (v >= 0.995 ? ">99%" : v > 0 && v < 0.005 ? "<1%" : Math.round(v * 100) + "%");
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
                hover(g, `<b>${esc(t.team)}</b> ${t.rec}<br>Vegas spread ${ord(t.mkt)} (favored by ${t.spread.toFixed(1)} on average)<br>Net EPA/play ${ord(t.net)} (${t.net_epa >= 0 ? "+" : ""}${t.net_epa.toFixed(3)})<br>Defense ANY/A allowed ${ord(t.deff)} (${t.def_anya.toFixed(2)})`);
      });
    });
    // side list: near misses
    const near = d.teams.filter((t) => t.sets.length < 3).map((t) => ({ ...t, worst: Math.max(t.mkt / d.meta.ns.mkt, t.net / d.meta.ns.net, t.deff / d.meta.ns.def) })).sort((a, b) => a.worst - b.worst).slice(0, 6);
    $("#venn-side").innerHTML = `<h3>Closest to the middle</h3><p class="sub">Teams missing at least one circle, by their weakest rank.</p><table class="mini"><thead><tr><th class="l">Team</th><th>Vegas</th><th>Net EPA</th><th>Def ANY/A</th></tr></thead><tbody>` +
      near.map((t) => `<tr><td class="l">${esc(t.team)} <span>${t.rec}</span></td>${[[t.mkt, d.meta.ns.mkt], [t.net, d.meta.ns.net], [t.deff, d.meta.ns.def]].map(([v, n]) => `<td class="${v <= n ? "in" : "out"}">${ord(v)}</td>`).join("")}</tr>`).join("") +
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
    const ns = d.meta.ns;
    const cell = (v, lab, N) => `<td class="${v <= N ? "in" : "out"}" style="--a:${v <= N ? 1 - (v - 1) / (N * 1.6) : 0}" data-tip="${lab}: ${ord(v)} in the league">${v}</td>`;
    const rows = d.champs.slice().reverse().map((c) => {
      const all = c.mkt <= ns.mkt && c.net <= ns.net && c.deff <= ns.def;
      return `<tr><td class="l yr">${c.season}</td><td class="l tm">${esc(c.team)} <span>${c.rec}</span></td>` +
        cell(c.mkt, "Vegas point spread", ns.mkt) + cell(c.net, "Net EPA per play", ns.net) + cell(c.deff, "Defense ANY/A allowed", ns.def) +
        `<td class="fit">${all ? "All three" : ""}</td></tr>`;
    }).join("");
    $("#champs").innerHTML = `<table class="cgrid"><thead><tr><th class="l">Season</th><th class="l">Champion</th><th>Vegas</th><th>Net EPA</th><th>Def ANY/A</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
    document.querySelectorAll("#champs td[data-tip]").forEach((td) => hover(td, esc(td.dataset.tip)));
  }
})();
