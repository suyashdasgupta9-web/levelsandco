(function () {
  "use strict";
  const COMPS = window.RVA_COMPONENTS;
  const ADJ = COMPS.filter((c) => c.adjustable !== false);
  const SUM = COMPS.filter((c) => !c.ref);
  const GROUPS = [
    ["Ref", "For comparison"],
    ["Run", "Running"],
    ["Line", "Blocking taken out"],
    ["Rec", "Receiving"],
    ["Luck", "Ball security"],
    ["Context", "Schedule"],
  ];
  const POS = "#3b93e6", NEG = "#e46f3a", NEUTRAL = "#202327", DOT = "#4a4f57", INK = "#eceae4", RULE = "#2d3137", MUTE = "#70757d", PAPER = "#1c1e22";
  const SVGNS = "http://www.w3.org/2000/svg";

  // Slider scales. Thirds components sit on the raw scale (1 = full value) and start at the model's share.
  const SEVEN = { stops: [0, 0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1], labels: ["0", "¼", "⅓", "½", "⅔", "¾", "1"], out: ["0", "0.25", "0.33", "0.5", "0.67", "0.75", "1"] };
  const SCALE = { int: { ...SEVEN, model: 2 }, big: { ...SEVEN, model: 2 }, vol: { ...SEVEN, model: 3 } };
  const NOTE = { int: "Share of the interception's extra cost he keeps.", big: "Share of the full value. Long runs already count in full in the rushing column.", vol: "Share of the full value. Carries are partly the coach's call." };
  // "Break the scale" adds stops past 1, up to 3x the play's full value.
  const EXTRA = { stops: [1.5, 2, 2.5, 3], labels: ["1.5", "2", "2.5", "3"], out: ["1.5", "2", "2.5", "3"] };
  let broken = false;
  const baseScale = (k) => SCALE[k] || { ...SEVEN, model: 6 };
  const scaleOf = (k) => {
    const b = baseScale(k);
    return broken ? { ...b, stops: b.stops.concat(EXTRA.stops), labels: b.labels.concat(EXTRA.labels), out: b.out.concat(EXTRA.out) } : b;
  };

  let all = [], rows = [], FLOOR = 10;
  let view = "p17", pos = "RB";
  let sortKey = "pva";
  let sortDir = -1;
  let openQBName = null;
  let openCompKey = null;
  const idx = {};
  const w = {};
  ADJ.forEach((c) => { idx[c.key] = scaleOf(c.key).model; w[c.key] = 1; });
  const modelW = Object.fromEntries(ADJ.map((c) => [c.key, 1]));

  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  const sign = (v, d) => (v > 0.00049 ? "+" : v < -0.00049 ? "\u2212" : "") + Math.abs(v).toFixed(d);
  const dec = () => (view === "tgt" ? 3 : 1);
  const per = (r, x) => (view === "tgt" ? x / r.touches : view === "p17" ? (x / Math.max(r.games, FLOOR)) * 17 : x);
  const viewWord = () => (view === "tgt" ? "per touch" : view === "p17" ? "per 17 games" : "season total");
  const comp = (k) => COMPS.find((c) => c.key === k);
  const ordinal = (n) => { const m = n % 100; if (m >= 11 && m <= 13) return n + "th"; return n + (["th", "st", "nd", "rd"][n % 10] || "th"); };

  const weightOf = (key, weights) => (comp(key).adjustable === false ? 1 : weights[key]);
  const pvaOf = (r, weights) => SUM.reduce((s, c) => s + r[c.key] * weightOf(c.key, weights), 0);
  function value(r, key, weights = w) {
    if (key === "name") return r.name;
    if (key === "db") return r.touches;
    if (key === "games") return r.games;
    if (key === "pva") return per(r, pvaOf(r, weights));
    return per(r, r[key] * weightOf(key, weights));
  }

  // ---------- Color ----------
  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) {
    const A = hexRgb(a), B = hexRgb(b);
    return "rgb(" + A.map((x, i) => Math.round(x + (B[i] - x) * t)).join(",") + ")";
  }
  function colStats(key) {
    const v = rows.map((r) => value(r, key));
    const m = v.reduce((s, x) => s + x, 0) / v.length;
    const sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length) || 1;
    return { m, sd };
  }
  function heat(x, st, strength = 0.7) {
    const z = (x - st.m) / st.sd;
    const t = Math.min(Math.abs(z) / 2.2, 1);
    const pole = z >= 0 ? POS : NEG;
    // ease so mid values stay light and extremes get deep
    const e = Math.pow(t, 1.15) * strength;
    return mix(NEUTRAL, pole, e);
  }

  // ---------- Sliders ----------
  function buildSliders() {
    const box = $("#sliders");
    box.innerHTML = "";
    GROUPS.filter(([g]) => g !== "Ref").forEach(([g, label]) => {
      const grp = document.createElement("div");
      grp.className = "sgroup";
      grp.innerHTML = `<h3>${label}</h3>`;
      ADJ.filter((c) => c.group === g).forEach((c) => {
        const sc = scaleOf(c.key);
        const id = "w-" + c.key;
        const div = document.createElement("div");
        div.className = "slider";
        const note = SCALE[c.key] ? `<span class="slider-note">${NOTE[c.key]} The model uses ${sc.out[sc.model]}${c.why ? `: ${c.why.basis === "Tested" ? "set from data" : "a judgment call"}. Select the name for why` : ""}.</span>` : "";
        div.innerHTML =
          `<div class="slider-top"><button type="button" class="comp-link" data-comp="${c.key}">${esc(c.label)}</button>` +
          `<output for="${id}" id="${id}-out">${sc.out[sc.model]}</output></div>${note}` +
          `<div class="range"><input type="range" id="${id}" min="0" max="${sc.stops.length - 1}" step="1" value="${sc.model}" aria-label="Weight for ${esc(c.label)}" aria-valuetext="${sc.out[sc.model]}"></div>` +
          `<div class="ticks" aria-hidden="true">${sc.labels.map((l, i) => `<span class="${i === sc.model ? "model" : sc.stops[i] > 1 ? "x" : ""}">${l}</span>`).join("")}</div>`;
        grp.appendChild(div);
        const input = $("input", div);
        const paint = () => {
          input.style.setProperty("--fill", (idx[c.key] / (sc.stops.length - 1)) * 100 + "%");
          $("output", div).textContent = sc.out[idx[c.key]];
          input.setAttribute("aria-valuetext", sc.out[idx[c.key]]);
          div.classList.toggle("off", idx[c.key] === 0);
          div.classList.toggle("over", sc.stops[idx[c.key]] > 1);
        };
        input.addEventListener("input", () => {
          idx[c.key] = +input.value;
          w[c.key] = sc.stops[idx[c.key]] / sc.stops[sc.model];
          paint();
          render();
        });
        input._paint = paint;
        paint();
      });
      box.appendChild(grp);
    });
  }

  const breakBtn = $("#break");
  breakBtn.addEventListener("click", () => {
    broken = !broken;
    if (!broken) ADJ.forEach((c) => {
      const sc = scaleOf(c.key);
      if (idx[c.key] > sc.stops.length - 1) { idx[c.key] = sc.stops.length - 1; w[c.key] = sc.stops[idx[c.key]] / sc.stops[sc.model]; }
    });
    breakBtn.setAttribute("aria-pressed", String(broken));
    $(".bk-label", breakBtn).textContent = broken ? "Scale broken: up to 3" : "Break the scale";
    $("#sliders").classList.toggle("broken", broken);
    buildSliders();
    render();
    if (broken && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      [breakBtn, $("#sliders")].forEach((el) => { el.classList.remove("flare"); void el.offsetWidth; el.classList.add("flare"); });
      const burst = document.createElement("span");
      burst.className = "sparks";
      burst.innerHTML = Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4, d = 26 + Math.random() * 22;
        return `<i style="--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d).toFixed(1)}px;--dl:${(Math.random() * 80) | 0}ms"></i>`;
      }).join("");
      breakBtn.appendChild(burst);
      setTimeout(() => burst.remove(), 900);
    }
  });

  $("#reset").addEventListener("click", () => {
    ADJ.forEach((c) => {
      const sc = scaleOf(c.key);
      idx[c.key] = sc.model;
      w[c.key] = 1;
      const i = $("#w-" + c.key);
      i.value = sc.model;
      i._paint();
    });
    render();
  });

  // ---------- Table head ----------
  function buildHead() {
    const head = $("#board-head");
    const sortBtn = (key, label) => `<button type="button" class="sort" data-sort="${key}" aria-label="Sort by ${esc(label)}"></button>`;
    const bands =
      `<tr class="bands"><th class="s1 sticky blank"></th><th class="s2 sticky blank"></th><th class="blank"></th><th class="blank"></th><th class="blank"></th>` +
      GROUPS.map(([g, label]) => `<th colspan="${COMPS.filter((c) => c.group === g).length}" class="band gapb" scope="colgroup">${label}</th>`).join("") +
      `</tr>`;
    const cols =
      `<tr class="cols">` +
      `<th class="s1 sticky" scope="col">Rk</th>` +
      `<th class="s2 sticky left" scope="col">Back ${sortBtn("name", "back")}</th>` +
      `<th class="pva-head" scope="col">BVA ${sortBtn("pva", "BVA")}</th>` +
      `<th scope="col">Touch&shy;es ${sortBtn("db", "touches")}</th><th scope="col">Games ${sortBtn("games", "games")}</th>` +
      COMPS.map((c, i) => {
        const first = i > 0 && COMPS[i - 1].group !== c.group;
        return `<th scope="col" data-col="${c.key}" class="${first ? "gap" : ""}"><button type="button" class="comp-link" data-comp="${c.key}">${esc(c.short)}</button>${sortBtn(c.key, c.label)}</th>`;
      }).join("") +
      `</tr>`;
    head.innerHTML = bands + cols;
    head.querySelectorAll("button.sort").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const k = b.dataset.sort;
        if (sortKey === k) sortDir = -sortDir;
        else { sortKey = k; sortDir = k === "name" ? 1 : -1; }
        renderTable();
      })
    );
  }

  // ---------- Ranks ----------
  function rankMap(key, weights) {
    return new Map(rows.slice().sort((a, b) => value(b, key, weights) - value(a, key, weights)).map((r, i) => [r.id, i + 1]));
  }

  // ---------- Table ----------
  function renderTable() {
    const d = dec();
    const modelRank = rankMap("pva", modelW);
    const curRank = rankMap("pva", w);
    const stats = Object.fromEntries(["pva", ...COMPS.map((c) => c.key)].map((k) => [k, colStats(k)]));
    // Columns that barely move BVA get quieter shading, so a tiny spread doesn't look dramatic.
    const ref = stats.pva.sd;
    const damp = (k) => Math.min(1, Math.max(0.62, Math.sqrt(stats[k].sd / ref)));
    const sorted = rows.slice().sort((a, b) => {
      const x = value(a, sortKey), y = value(b, sortKey);
      return sortDir * (typeof x === "string" ? x.localeCompare(y) : x - y);
    });
    document.querySelectorAll("#board-head th").forEach((th) => th.removeAttribute("aria-sort"));
    const active = document.querySelector(`#board-head button.sort[data-sort="${sortKey}"]`);
    if (active) active.closest("th").setAttribute("aria-sort", sortDir === -1 ? "descending" : "ascending");

    const pvs = rows.map((r) => value(r, "pva"));
    const lo = Math.min(0, ...pvs), hi = Math.max(0, ...pvs);
    const at = (v) => ((v - lo) / (hi - lo || 1)) * 100;
    const bar = (v) => `<span class="bar" style="--z:${at(0)}%"><i class="${v < 0 ? "neg" : ""}" style="left:${at(Math.min(0, v))}%;width:${Math.abs(at(v) - at(0))}%"></i></span>`;
    const tierOn = sortKey === "pva" && sortDir === -1;
    const tiers = tierOn ? tierMap() : null;
    const ncol = 5 + COMPS.length;
    let lastTier = 0;
    $("#board tbody").innerHTML = sorted.map((r) => {
      let sep = "";
      if (tierOn) { const tr_ = tiers.get(r.id); if (tr_ !== lastTier) { sep = `<tr class="tier-row"><td colspan="${ncol}"><span>Tier ${tr_}</span></td></tr>`; lastTier = tr_; } }
      const rk = curRank.get(r.id);
      const ch = modelRank.get(r.id) - rk;
      const chg = ch > 0 ? `<span class="chg up" title="Up ${ch} from the model's ranking">\u25B2${ch}</span>` : ch < 0 ? `<span class="chg down" title="Down ${-ch} from the model's ranking">\u25BC${-ch}</span>` : "";
      const pv = value(r, "pva");
      const cells = COMPS.map((c, i) => {
        const first = i > 0 && COMPS[i - 1].group !== c.group;
        const off = c.adjustable !== false && w[c.key] === 0;
        if (off) return `<td class="heat off${first ? " gap" : ""}"><span>\u2013</span></td>`;
        const x = value(r, c.key);
        return `<td class="heat${first ? " gap" : ""}"><span style="background:${heat(x, stats[c.key], 0.72 * damp(c.key))}">${sign(x, d)}</span></td>`;
      }).join("");
      return sep + `<tr data-qb="${esc(r.id)}" tabindex="0">` +
        `<td class="s1 sticky">${rk}</td>` +
        `<td class="s2 sticky left"><span class="qb">${esc(r.name)}</span><span class="tm">${esc(r.team)}${pos === "ALL" ? " " + esc(r.pos) : ""}</span>${chg}</td>` +
        `<td class="pva-cell"><div class="pv"><span class="num" style="background:${heat(pv, stats.pva, 0.85)}">${sign(pv, d)}</span>${bar(pv)}</div></td>` +
        `<td class="db plain">${r.touches}</td><td class="db plain">${r.games}</td>` + cells + `</tr>`;
    }).join("");

    ADJ.forEach((c) => {
      const th = document.querySelector(`#board-head th[data-col="${c.key}"]`);
      if (th) th.style.opacity = w[c.key] === 0 ? 0.45 : 1;
    });
  }

  // ---------- Tiers ----------
  // A new tier starts when a player sits more than one combined standard error below the tier's leader.
  // Standard errors come from game-to-game variation at the model's weights, scaled to the current view.
  const Z = 1;
  const seOf = (r) => (r.se || 0) * (view === "tgt" ? 1 / r.touches : view === "p17" ? 17 / Math.max(r.games, FLOOR) : 1);
  function tierMap() {
    const s = rows.slice().sort((a, b) => value(b, "pva") - value(a, "pva"));
    const m = new Map(); let tier = 0, lead = null;
    s.forEach((r) => {
      if (!lead || value(lead, "pva") - value(r, "pva") > Z * Math.hypot(seOf(lead), seOf(r))) { tier++; lead = r; }
      m.set(r.id, tier);
    });
    return m;
  }

  // ---------- Callouts ----------
  function renderCallouts() {
    const raw = rankMap("raw", w), pva = rankMap("pva", w);
    const moves = rows.map((r) => ({ r, a: raw.get(r.id), b: pva.get(r.id), m: raw.get(r.id) - pva.get(r.id) }));
    const up = moves.slice().sort((x, y) => y.m - x.m)[0];
    const dn = moves.slice().sort((x, y) => x.m - y.m)[0];
    const moved = moves.filter((o) => Math.abs(o.m) >= 5).length;
    $("#callouts").innerHTML =
      `<div><b class="up">↑${up.m}</b><span>Biggest climb: ${esc(up.r.name)}, ${ordinal(up.a)} on raw EPA to ${ordinal(up.b)} on BVA</span></div>` +
      `<div><b class="down">↓${-dn.m}</b><span>Biggest fall: ${esc(dn.r.name)}, ${ordinal(dn.a)} to ${ordinal(dn.b)}</span></div>` +
      `<div><b>${moved}</b><span>of ${rows.length} ${posWord()} move five or more places</span></div>`;
  }
  const posWord = () => "backs";

  // ---------- Slope chart ----------
  function svg(tag, attrs, parent) {
    const el = document.createElementNS(SVGNS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  const SLOPE_N = 30;
  function renderSlope() {
    const box = $("#slope");
    const W = Math.max(320, box.clientWidth || 900);
    const narrow = W < 640;
    const rowH = narrow ? 19 : 21;
    const top = 40;
    const curR = rankMap("pva", w), rawR = rankMap("raw", w);
    // the top of either list, ranked within that group so both sides line up
    const pick = rows.filter((r) => curR.get(r.id) <= SLOPE_N || rawR.get(r.id) <= SLOPE_N);
    const N = pick.length;
    const rk = (key) => new Map(pick.slice().sort((a, b) => value(b, key, w) - value(a, key, w)).map((r, i) => [r.id, i + 1]));
    const rawRank = rk("raw"), pvaRank = rk("pva");
    const H = top + N * rowH + 8;
    const labW = narrow ? 118 : 190;
    const x1 = labW, x2 = W - labW - (narrow ? 0 : 10);
    const y = (n) => top + (n - 0.5) * rowH;
    const d = dec();
    box.innerHTML = "";
    const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": "Slope chart from raw EPA rank to BVA rank" }, box);
    for (let i = 0; i <= 10; i++) { const x = x1 + ((x2 - x1) * i) / 10; svg("line", { x1: x, x2: x, y1: top - 8, y2: H - 4, class: "yard" }, s); }
    const t1 = svg("text", { x: x1, y: 18, "text-anchor": "end", class: "axis-title" }, s); t1.textContent = "Raw EPA rank";
    const t2 = svg("text", { x: x2, y: 18, "text-anchor": "start", class: "axis-title" }, s); t2.textContent = "BVA rank";
    const order = pick.slice().sort((a, b) => Math.abs(rawRank.get(a.id) - pvaRank.get(a.id)) - Math.abs(rawRank.get(b.id) - pvaRank.get(b.id)));
    order.forEach((r) => {
      const a = rawRank.get(r.id), b = pvaRank.get(r.id), mv = a - b;
      const col = mv >= 3 ? POS : mv <= -3 ? NEG : "#4f545c";
      const g = svg("g", { class: "qb", tabindex: "0", role: "button", "aria-label": `${r.name}: raw EPA rank ${a}, BVA rank ${b}` }, s);
      const ya = y(a), yb = y(b), cx = (x2 - x1) * 0.42;
      const path = `M${x1 + 6},${ya} C${x1 + cx},${ya} ${x2 - cx},${yb} ${x2 - 6},${yb}`;
      svg("path", { d: path, class: "line", stroke: col }, g);
      svg("path", { d: path, class: "hit" }, g);
      svg("circle", { cx: x1 + 6, cy: ya, r: 4, fill: col, class: "node" }, g);
      svg("circle", { cx: x2 - 6, cy: yb, r: 4, fill: col, class: "node" }, g);
      const short = narrow ? r.name.replace(/^(\S)\S*\.?\S*\s/, "$1. ") : r.name;
      const L = svg("text", { x: x1 - 8, y: ya + 4, "text-anchor": "end", class: "lbl" }, g);
      L.innerHTML = `<tspan>${esc(short)}</tspan><tspan class="rk" dx="6">${a}</tspan>`;
      const R = svg("text", { x: x2 + 8, y: yb + 4, "text-anchor": "start", class: "lbl" }, g);
      R.innerHTML = `<tspan class="rk">${b}</tspan><tspan dx="6">${esc(short)}</tspan>` + (narrow ? "" : `<tspan class="val" dx="8">${sign(value(r, "pva"), d)}</tspan>`);
      const on = (e) => {
        box.classList.add("dim"); g.classList.add("on"); s.appendChild(g);
        showTip(e, `<b>${esc(r.name)}</b> ${esc(r.team)}<br>Raw EPA ${ordinal(rawR.get(r.id))} \u2192 BVA ${ordinal(curR.get(r.id))} of ${rows.length}<br>BVA ${sign(value(r, "pva"), d)} ${viewWord()}`);
      };
      const off = () => { box.classList.remove("dim"); g.classList.remove("on"); hideTip(); };
      g.addEventListener("mouseenter", on); g.addEventListener("mousemove", moveTip); g.addEventListener("mouseleave", off);
      g.addEventListener("focus", () => on({ clientX: g.getBoundingClientRect().left + W / 2, clientY: g.getBoundingClientRect().top }));
      g.addEventListener("blur", off);
      g.addEventListener("click", () => { off(); openQB(r.id); });
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openQB(r.id); } });
    });
  }

  // ---------- Tooltip ----------
  const tip = $("#tip");
  function showTip(e, html) {
    const host = document.querySelector("dialog[open]") || document.body;
    if (tip.parentNode !== host) host.appendChild(tip);
    tip.innerHTML = html; tip.hidden = false; moveTip(e);
  }
  function moveTip(e) {
    if (tip.hidden) return;
    const pad = 14, r = tip.getBoundingClientRect();
    let x = e.clientX + pad, yy = e.clientY + pad;
    if (x + r.width > window.innerWidth - 8) x = e.clientX - r.width - pad;
    if (yy + r.height > window.innerHeight - 8) yy = e.clientY - r.height - pad;
    tip.style.left = x + "px"; tip.style.top = yy + "px";
  }
  function hideTip() { tip.hidden = true; }

  // ---------- Distribution strip ----------
  function strip(key, highlight, opts = {}) {
    const W = opts.width || 500, H = opts.height || 64, padL = opts.padL || 8, padR = opts.padR || 8;
    const vals = rows.map((r) => ({ r, v: value(r, key) }));
    let lo = Math.min(...vals.map((o) => o.v), 0), hi = Math.max(...vals.map((o) => o.v), 0);
    if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
    const xs = (v) => padL + ((v - lo) / (hi - lo)) * (W - padL - padR);
    const mid = opts.mid || H / 2;
    const g = document.createElementNS(SVGNS, "g");
    svg("line", { x1: padL, x2: W - padR, y1: mid, y2: mid, stroke: RULE, "stroke-width": 1 }, g);
    svg("line", { x1: xs(0), x2: xs(0), y1: mid - 12, y2: mid + 12, stroke: MUTE, "stroke-width": 1, "stroke-dasharray": "2 2" }, g);
    const st = colStats(key);
    const ranks = rankMap(key, w);
    const dotHover = (c, o, rk, r0) => {
      c.addEventListener("mouseenter", (e) => { c.setAttribute("r", r0 + 2.5); c.parentNode.appendChild(c); showTip(e, `<b>${esc(o.r.name)}</b> ${esc(o.r.team)}<br>${sign(o.v, dec())} ${viewWord()}, ${ordinal(rk)} of ${rows.length}`); });
      c.addEventListener("mousemove", moveTip);
      c.addEventListener("mouseleave", () => { c.setAttribute("r", r0); hideTip(); });
    };
    const sorted = vals.slice().sort((a, b) => a.v - b.v);
    let lastX = -99, lane = 0;
    sorted.forEach((o) => {
      const x = xs(o.v);
      lane = x - lastX < 6 ? (lane + 1) % 3 : 0; lastX = x;
      const yy = mid + [0, -6, 6][lane];
      if (highlight && o.r.id === highlight) return;
      const c = svg("circle", { cx: x, cy: yy, r: 4, fill: opts.colorAll ? heat(o.v, st, 1) : DOT, stroke: PAPER, "stroke-width": 1.5, class: "sdot" }, g);
      dotHover(c, o, ranks.get(o.r.id), 4);
    });
    if (highlight) {
      const o = vals.find((q) => q.r.id === highlight);
      const c = svg("circle", { cx: xs(o.v), cy: mid, r: 7.5, fill: o.v >= 0 ? POS : NEG, stroke: PAPER, "stroke-width": 2, class: "sdot" }, g);
      dotHover(c, o, ranks.get(o.r.id), 7.5);
    }
    return { g, xs, lo, hi, vals };
  }

  // ---------- Component drawer ----------
  const compDrawer = $("#comp-drawer");
  function openComp(key) {
    openCompKey = key;
    const c = comp(key);
    $("#comp-group").textContent = GROUPS.find((g) => g[0] === c.group)[1];
    $("#comp-title").textContent = c.label;
    $("#comp-simple").innerHTML = c.simple.map((p) => `<p>${p}</p>`).join("") + (c.why ? `<div class="why-w"><p class="why-h">Why it counts at ${c.why.w}<span class="why-b why-${c.why.basis.toLowerCase()}">${c.why.basis === "Tested" ? "Tested on data" : "Judgment call"}</span></p><p>${c.why.text}</p></div>` : "");
    $("#comp-detail").innerHTML = c.detail.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
    $("#comp-detail-wrap").open = false;
    renderCompDist();
    if (!compDrawer.open) compDrawer.showModal();
  }
  function renderCompDist() {
    if (!openCompKey) return;
    const key = openCompKey, W = 480, H = 112;
    const { g, xs, vals } = strip(key, null, { width: W, height: H, mid: 52, padL: 10, padR: 10, colorAll: true });
    const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Distribution of ${comp(key).label}` });
    s.appendChild(g);
    const sorted = vals.slice().sort((a, b) => b.v - a.v), d = dec();
    const label = (o, above) => {
      const x = xs(o.v), anchor = x < 70 ? "start" : x > W - 70 ? "end" : "middle";
      const t = svg("text", { x: anchor === "start" ? Math.max(4, x - 6) : anchor === "end" ? Math.min(W - 4, x + 6) : x, y: above ? 24 : 92, "text-anchor": anchor, class: "cmp-name" }, s);
      t.textContent = `${o.r.name.split(" ").slice(-1)[0]} ${sign(o.v, d)}`;
      svg("line", { x1: x, x2: x, y1: above ? 30 : 70, y2: above ? 44 : 60, stroke: DOT }, s);
    };
    label(sorted[0], true); label(sorted[sorted.length - 1], false);
    const lo = svg("text", { x: 10, y: 110, class: "cmp-rank" }, s); lo.textContent = "Takes value away";
    const hi = svg("text", { x: W - 10, y: 110, "text-anchor": "end", class: "cmp-rank" }, s); hi.textContent = "Adds value";
    $("#comp-dist").innerHTML = ""; $("#comp-dist").appendChild(s);
    const off = comp(key).adjustable !== false && w[key] === 0;
    const ends = comp(key).ends, top = sorted[0], bot = sorted[sorted.length - 1];
    const endRow = (o, txt, cls) => `<li class="${cls}"><span class="who">${o.r.name} <b>${sign(o.v, d)}</b></span><span class="what">${txt}</span></li>`;
    $("#comp-ends").innerHTML = off || !ends || top.v === bot.v ? "" :
      `<p class="ends-h">At the extremes</p><ul>${endRow(top, ends.hi, "hi")}${endRow(bot, ends.lo, "lo")}</ul>`;
    $("#comp-dist-cap").textContent = off ? "Switched off at your weights" : `Where the ${posWord()} land, ${viewWord()}, at your weights`;
  }

  // ---------- Player drawer ----------
  const qbDrawer = $("#qb-drawer");
  function openQB(id) { openQBName = id; renderQB(); if (!qbDrawer.open) qbDrawer.showModal(); }
  function renderQB() {
    if (!openQBName) return;
    const r = rows.find((x) => x.id === openQBName) || all.find((x) => x.id === openQBName);
    if (!r) return;
    const d = dec();
    const rk = rankMap("pva", w).get(r.id), rawRk = rankMap("raw", w).get(r.id);
    $("#qb-team").textContent = `${r.team} RB, ${season}, ${r.att} carries and ${r.tgt} targets in ${r.games} games`;
    $("#qb-title").textContent = r.name;
    $("#qb-summary").innerHTML =
      `<div><b>${sign(value(r, "pva"), d)}</b><span>BVA ${viewWord()}</span></div>` +
      (rk ? `<div><b>${ordinal(rk)}</b><span>of ${rows.length} ${posWord()} (raw EPA ${ordinal(rawRk)})</span></div>` : "") +
      `<div><b>Tier ${tierMap().get(r.id) || "\u2013"}</b><span>\u00b1${seOf(r).toFixed(1)} standard error</span></div>`;
    // Waterfall from zero through the building blocks
    let run = 0;
    const segs = SUM.map((c) => { const v = value(r, c.key); const a = run; run += v; return { key: c.key, label: c.label, v, a, b: run, off: w[c.key] === 0 }; });
    const total = run;
    const W = 600, rowH = 30, labW = 210, valW = 66, top = 6;
    const H = top + (segs.length + 1) * rowH + 22;
    const allv = segs.flatMap((q) => [q.a, q.b]).concat([0, total]);
    const lo = Math.min(...allv), hi = Math.max(...allv);
    const xs = (v) => labW + ((v - lo) / (hi - lo || 1)) * (W - labW - valW - 10);
    const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `How ${r.name}'s BVA is built` });
    svg("line", { x1: xs(0), x2: xs(0), y1: top, y2: H - 18, stroke: MUTE, "stroke-dasharray": "2 3" }, s);
    const z = svg("text", { x: xs(0), y: H - 4, "text-anchor": "middle", class: "cmp-rank" }, s); z.textContent = "0";
    segs.forEach((sg, i) => {
      const yy = top + i * rowH;
      const lbl = svg("text", { x: 0, y: yy + 19, class: "wf-lbl" }, s); lbl.textContent = sg.label;
      const xa = xs(Math.min(sg.a, sg.b)), xb = xs(Math.max(sg.a, sg.b));
      svg("rect", { x: xa, y: yy + 7, width: Math.max(xb - xa, 2), height: rowH - 13, rx: 3, fill: sg.off ? RULE : sg.v >= 0 ? POS : NEG }, s);
      if (i < segs.length - 1) svg("line", { x1: xs(sg.b), x2: xs(sg.b), y1: yy + rowH - 6, y2: yy + rowH + 7, stroke: "#4a4f57", "stroke-width": 1 }, s);
      const val = svg("text", { x: W, y: yy + 19, "text-anchor": "end", class: "wf-val" }, s); val.textContent = sg.off ? "off" : sign(sg.v, d);
    });
    const yy = top + segs.length * rowH;
    svg("line", { x1: 0, x2: W, y1: yy + 2, y2: yy + 2, stroke: RULE }, s);
    const pl = svg("text", { x: 0, y: yy + 21, class: "wf-lbl strong" }, s); pl.textContent = "BVA";
    svg("rect", { x: xs(Math.min(0, total)), y: yy + 8, width: Math.max(Math.abs(xs(total) - xs(0)), 2), height: rowH - 12, rx: 3, fill: INK }, s);
    const pv = svg("text", { x: W, y: yy + 21, "text-anchor": "end", class: "wf-val", "font-weight": "700" }, s); pv.textContent = sign(total, d);
    $("#qb-waterfall").innerHTML = ""; $("#qb-waterfall").appendChild(s);
    $("#raw-note").textContent = `Raw EPA on the same carries and targets: ${sign(value(r, "raw"), d)} ${viewWord()}.`;
    // Compare strips (only if he's in the current group)
    const inGroup = rows.some((x) => x.id === r.id);
    const CW = 600, cRow = 44, nameW = 170, rightW = 92;
    const list = [{ key: "pva", label: "BVA" }, ...SUM.map((c) => ({ key: c.key, label: c.label }))];
    const cs = svg("svg", { viewBox: `0 0 ${CW} ${list.length * cRow}`, role: "img", "aria-label": `${r.name} against the other ${posWord()}` });
    if (inGroup) list.forEach((it, i) => {
      const off = it.key !== "pva" && w[it.key] === 0, gy = i * cRow;
      const nm = svg("text", { x: 0, y: gy + 26, class: "cmp-name", "font-weight": it.key === "pva" ? 600 : 400 }, cs); nm.textContent = it.label;
      if (off) { const t = svg("text", { x: CW, y: gy + 26, "text-anchor": "end", class: "cmp-rank" }, cs); t.textContent = "switched off"; return; }
      const st = strip(it.key, r.id, { width: CW - rightW, height: cRow, mid: 22, padL: nameW, padR: 8 });
      st.g.setAttribute("transform", `translate(0, ${gy})`); cs.appendChild(st.g);
      const rkc = rankMap(it.key, w).get(r.id);
      const v = svg("text", { x: CW, y: gy + 20, "text-anchor": "end", class: "cmp-val" }, cs); v.textContent = sign(value(r, it.key), d);
      const rr = svg("text", { x: CW, y: gy + 35, "text-anchor": "end", class: "cmp-rank" }, cs); rr.textContent = `${ordinal(rkc)} of ${rows.length}`;
    });
    $("#qb-compare").innerHTML = ""; $("#qb-compare").appendChild(cs);
    $("#qb-compare-wrap").hidden = !inGroup;
    const f = r.inf || {}, pct = (x) => (x == null ? "\u2013" : (x * 100).toFixed(1) + "%");
    const src = { ngs: "Next Gen Stats", team: "his team's average (too few carries for weekly tracking rows)", league: "league average" }[f.xry_src] || "";
    $("#qb-line").innerHTML = `<table class="line-inputs"><tbody>
      <tr><td>Carries, yards, touchdowns<small>Designed runs, garbage time left out</small></td><td>${r.att}, ${f.yds.toLocaleString()}, ${f.td} (${f.ypc != null ? f.ypc.toFixed(1) : "\u2013"} a carry)</td></tr>
      <tr><td>Yards before contact, actual<small>Pro Football Reference charting, per carry</small></td><td>${f.ybc != null ? f.ybc.toFixed(2) : "\u2013"}</td></tr>
      <tr><td>Yards before contact, expected<small>What his blocking, fronts and line predict for a typical back (league ${META.lg_ybc.toFixed(2)})</small></td><td>${f.xybc != null ? f.xybc.toFixed(2) : "\u2013"}</td></tr>
      <tr><td>Yards after contact<small>Per carry</small></td><td>${f.yac != null ? f.yac.toFixed(2) : "\u2013"}</td></tr>
      <tr><td>Expected rushing yards per carry<small>From ${src} (league ${META.lg_xry.toFixed(2)})</small></td><td>${f.xry != null ? f.xry.toFixed(2) : "\u2013"}</td></tr>
      <tr><td>Carries against light boxes (6 or fewer)<small>FTN charting</small></td><td>${f.light != null ? f.light + "%" : "\u2013"}</td></tr>
      <tr><td>Carries against heavy boxes (8 or more)<small>FTN charting</small></td><td>${f.heavy != null ? f.heavy + "%" : "\u2013"}</td></tr>
      <tr><td>Box count's effect on his carries<small>EPA a typical back would gain or lose from his boxes</small></td><td>${f.boxsum != null ? (f.boxsum > 0 ? "+" : f.boxsum < 0 ? "\u2212" : "") + Math.abs(f.boxsum).toFixed(1) : "\u2013"}</td></tr>
      <tr><td>Team run block win rate<small>ESPN Analytics${season === 2026 ? ", through Week 15" : ""}</small></td><td>${f.rbwr != null ? f.rbwr + "%" : "\u2013"}</td></tr>
      <tr><td>Runs of 15+ yards<small>Replacement is ${META.rep_big.toFixed(2)} a game</small></td><td>${f.big_n} (${(f.big_n / r.games).toFixed(2)} a game)</td></tr>
      <tr><td>Fumbles on carries<small>Each charged ${META.fum_cost.toFixed(1)} EPA, lost or not</small></td><td>${f.fum_n} (${f.fum_lost} lost)</td></tr>
      <tr><td>Targets, catches, yards, touchdowns<small>Garbage time left out</small></td><td>${r.tgt}, ${f.rec}, ${f.ryds}, ${f.rtd}</td></tr>
      <tr><td>Estimated routes, targets per route<small>RB replacement level ${META.rep_tprr.toFixed(3)}</small></td><td>${f.routes}, ${f.tprr != null ? f.tprr.toFixed(3) : "\u2013"}</td></tr>
      <tr><td>Average catch chance<small>Catchable-ball model</small></td><td>${pct(f.cp)}</td></tr>
      <tr><td>Drops and created catches<small>FTN charting${season === 2026 ? ", through Week 15" : ""}</small></td><td>${f.drops} drops, ${f.created} created</td></tr>
      <tr><td>Fumbles after the catch, interceptions on his targets</td><td>${f.rfum_n}, ${f.ints}</td></tr>
    </tbody></table>`;
  }

  // ---------- Shared ----------
  function changedList() { return ADJ.filter((c) => idx[c.key] !== scaleOf(c.key).model); }
  function setRows() {
    rows = all.slice();
  }
  function render() {
    renderTable();
    renderCallouts();
    renderSlope();
    if (qbDrawer.open) renderQB();
    if (compDrawer.open) renderCompDist();
    const ch = changedList();
    const hint = $("#changed");
    hint.textContent = ch.length ? `Custom weights: ${ch.map((c) => `${c.label} ${scaleOf(c.key).out[idx[c.key]]}`).join(", ")}.` : "Showing the model's weights.";
    tuneBtn.textContent = ch.length ? `Adjust weights (${ch.length} changed)` : "Adjust weights";
    hint.classList.toggle("custom", ch.length > 0);
  }

  document.addEventListener("click", (e) => {
    const b = e.target.closest(".comp-link");
    if (b) { e.stopPropagation(); openComp(b.dataset.comp); return; }
    const tr = e.target.closest("tr[data-qb]");
    if (tr) openQB(tr.dataset.qb);
  });
  document.addEventListener("keydown", (e) => {
    const tr = e.target.closest && e.target.closest("tr[data-qb]");
    if (tr && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openQB(tr.dataset.qb); }
  });
  [compDrawer, qbDrawer].forEach((dlg) => {
    dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-close]")) dlg.close(); });
    dlg.addEventListener("close", () => { if (dlg === qbDrawer) openQBName = null; else openCompKey = null; });
  });
  const bindToggle = (sel, fn) => document.querySelectorAll(sel + " button").forEach((b) =>
    b.addEventListener("click", () => { document.querySelectorAll(sel + " button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); fn(b.dataset.v); }));
  bindToggle("#view", (v) => { view = v; render(); });
  bindToggle("#season", (v) => load(+v));
  const tuneBtn = $("#tune-btn");
  tuneBtn.addEventListener("click", () => {
    const open = tuneBtn.getAttribute("aria-expanded") !== "true";
    tuneBtn.setAttribute("aria-expanded", String(open));
    $("#tuner").hidden = !open;
  });
  let rz;
  window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => rows.length && renderSlope(), 120); });

  buildSliders();
  buildHead();
  let season = 2026, META = {};
  function load(y) {
  season = y;
  fetch(`/data/bva_${y}.json?v=2`)
    .then((r) => r.json())
    .then((j) => {
      all = j.rows; FLOOR = j.meta.games_floor || 10; META = j.meta;
      setRows();
      $("#meta-season").textContent = `${y} regular season`;
      const upd = new Date(j.meta.updated + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
      $("#meta-through").textContent = j.meta.through;
      $("#meta-updated").textContent = upd;
      $("#stamp").textContent = j.meta.note;
      render();
    })
    .catch((err) => {
      console.error(err);
      $("#board tbody").innerHTML = `<tr><td colspan="18" class="left">The rankings file didn't load. Refresh the page to try again.</td></tr>`;
    });
  }
  load(2026);
})();
