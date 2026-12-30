(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const POS = "#3b93e6", NEG = "#e46f3a", TEXT = "#eceae4", T3 = "#70757d", BG = "#16181b";
  const K = 15; // shrink each zone toward the league by K throws before colouring

  // Field geometry: 540 x 600 viewBox. Width = 53.3 yards; depth shown from -9 to 45 yards.
  const W = 540, H = 600, YMIN = -9, YMAX = 45, LOS = yToPx(0);
  function yToPx(y) { return H - ((y - YMIN) / (YMAX - YMIN)) * H; }
  const BANDS = [[YMIN, 10], [10, 20], [20, YMAX]];
  const ZONE_RECT = (z) => {
    const d = Math.floor(z / 3), l = z % 3;
    const y0 = d === 0 ? 0 : BANDS[d][0];
    return { x: (l * W) / 3, y: yToPx(BANDS[d][1]), w: W / 3, h: yToPx(y0) - yToPx(BANDS[d][1]) };
  };
  const QB = { x: W / 2, y: yToPx(-6.5) };

  let D, rows, lg, cur, metric = "epa", zoneSel = 4, showThrows = true;
  let anim = null;

  const sign = (v, dp) => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(dp);
  const pct = (v) => Math.round(v * 100) + "%";
  const zname = (z) => D.meta.zones[z].toLowerCase();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- grading ----------
  function grade(zs, z, m) {
    const q = zs[z], L = lg[z];
    if (m === "share") return { diff: q.share - L.share, shown: pct(q.share), sub: `league ${pct(L.share)}`, n: q.att, val: q.share };
    if (!q.att || q[m] == null) return { diff: 0, shown: "\u2013", sub: "", n: 0, val: null };
    const raw = q[m] - L[m];
    const diff = (q.att * raw) / (q.att + K);
    return m === "epa"
      ? { diff, shown: sign(q.epa, 2), sub: `league ${sign(L.epa, 2)}`, n: q.att, val: q.epa }
      : { diff, shown: sign(q.cpoe, 1) + "%", sub: `league ${sign(L.cpoe, 1)}%`, n: q.att, val: q.cpoe };
  }
  const SCALE = { epa: 0.3, cpoe: 9, share: 0.08 };
  function heat(diff, m) {
    const t = Math.max(-1, Math.min(1, diff / SCALE[m]));
    const c = t >= 0 ? POS : m === "share" ? T3 : NEG; // throwing somewhere less often isn't bad, so no orange for share
    return { c, a: 0.05 + Math.abs(t) * 0.4 };
  }

  // ---------- SVG field ----------
  const NS = "http://www.w3.org/2000/svg";
  const svg = $("#zn-svg");
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || svg).appendChild(e); return e; };
  let zoneEls = [];

  function drawField() {
    svg.innerHTML = "";
    el("rect", { x: 0, y: 0, width: W, height: H, class: "zn-turf" });
    // yard lines every 5 yards
    for (let y = -5; y <= 45; y += 5) {
      el("line", { x1: 0, x2: W, y1: yToPx(y), y2: yToPx(y), class: y % 10 === 0 ? "zn-yard ten" : "zn-yard" });
    }
    // hash marks
    for (let y = -9; y <= 45; y++) {
      [W * 0.38, W * 0.62].forEach((x) => el("line", { x1: x - 4, x2: x + 4, y1: yToPx(y), y2: yToPx(y), class: "zn-hash" }));
    }
    const zl = el("g", { class: "zn-zones" });
    zoneEls = [];
    for (let z = 0; z < 9; z++) {
      const r = ZONE_RECT(z);
      const g = el("g", { class: "zn-zone", tabindex: 0, role: "button", "data-z": z }, zl);
      const rect = el("rect", { x: r.x + 3, y: r.y + 3, width: r.w - 6, height: r.h - 6, rx: 6, class: "zn-cell" }, g);
      const big = el("text", { x: r.x + r.w / 2, y: r.y + r.h / 2 - 4, class: "zn-big", "text-anchor": "middle" }, g);
      const sub = el("text", { x: r.x + r.w / 2, y: r.y + r.h / 2 + 18, class: "zn-sub", "text-anchor": "middle" }, g);
      const n = el("text", { x: r.x + r.w / 2, y: r.y + r.h / 2 + 35, class: "zn-n", "text-anchor": "middle" }, g);
      g.addEventListener("click", () => pickZone(z));
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pickZone(z); } });
      zoneEls.push({ g, rect, big, sub, n });
    }
    // depth dividers and labels
    [10, 20].forEach((y) => el("line", { x1: 0, x2: W, y1: yToPx(y), y2: yToPx(y), class: "zn-cut" }));
    [W / 3, (2 * W) / 3].forEach((x) => el("line", { x1: x, x2: x, y1: yToPx(YMAX), y2: LOS, class: "zn-cut" }));
    el("line", { x1: 0, x2: W, y1: LOS, y2: LOS, class: "zn-los" });
    [["10", 10], ["20", 20]].forEach(([t, y]) => { const e = el("text", { x: 8, y: yToPx(y) - 6, class: "zn-ylab" }); e.textContent = t + " yds"; });
    const l = el("text", { x: 8, y: LOS - 6, class: "zn-ylab" }); l.textContent = "Line of scrimmage";
    el("circle", { cx: QB.x, cy: QB.y, r: 9, class: "zn-qb" });
    const qbt = el("text", { x: QB.x, y: QB.y + 4, class: "zn-qbt", "text-anchor": "middle" }); qbt.textContent = "QB";
  }

  function paintZones(countUp) {
    const zs = cur.zones;
    zoneEls.forEach((z, i) => {
      const g = grade(zs, i, metric);
      const h = heat(g.diff, metric);
      z.rect.style.fill = h.c;
      z.rect.style.fillOpacity = h.a;
      z.g.classList.toggle("small", metric !== "share" && g.n < 10);
      z.g.classList.toggle("sel", i === zoneSel);
      z.sub.textContent = g.sub;
      z.n.textContent = metric === "share" ? `${g.n} of ${cur.att} throws` : `${g.n} throw${g.n === 1 ? "" : "s"}`;
      z.g.setAttribute("aria-label", `${D.meta.zones[i]}: ${g.shown}, ${g.sub}, ${g.n} throws`);
      if (countUp && !REDUCE && g.val != null) tween(z.big, g, metric);
      else z.big.textContent = g.shown;
    });
  }
  function tween(node, g, m) {
    const t0 = performance.now(), dur = 700, target = g.val;
    const fmt = m === "epa" ? (v) => sign(v, 2) : m === "cpoe" ? (v) => sign(v, 1) + "%" : (v) => pct(v);
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      node.textContent = fmt(target * e);
      if (k < 1) requestAnimationFrame(step); else node.textContent = g.shown;
    };
    requestAnimationFrame(step);
  }

  // ---------- canvas throws ----------
  const cv = $("#zn-canvas"), ctx = cv.getContext("2d");
  let scale = 1, dpr = 1;
  function sizeCanvas() {
    const box = $("#field").getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    scale = box.width / W;
    cv.width = Math.round(box.width * dpr); cv.height = Math.round(box.width * (H / W) * dpr);
    cv.style.width = box.width + "px"; cv.style.height = box.width * (H / W) + "px";
  }
  // Stable pseudo-random landing spot for each throw (seeded by QB + index)
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function landings(r) {
    let h = 0; for (const c of r.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const R = rng(h);
    return r.throws.map(([z, ay, o, epa]) => {
      const l = z % 3;
      const lo = l === 0 ? 0.04 : l === 1 ? 0.36 : 0.67, hi = l === 0 ? 0.33 : l === 1 ? 0.64 : 0.96;
      const x = (lo + R() * (hi - lo)) * W;
      const yy = Math.max(YMIN + 1, Math.min(YMAX - 1.2, ay + (R() - 0.5) * 0.9));
      return { x, y: yToPx(yy), o, z, epa };
    });
  }
  function dot(p, alpha, s = 1) {
    const x = p.x * scale * dpr, y = p.y * scale * dpr, r = 3.1 * scale * dpr * s;
    ctx.globalAlpha = alpha;
    if (p.o === 2) { // interception: orange x
      ctx.strokeStyle = NEG; ctx.lineWidth = 2 * scale * dpr; const k = r * 1.2;
      ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); ctx.stroke();
    } else if (p.o === 3) { // touchdown
      ctx.fillStyle = POS; ctx.beginPath(); ctx.arc(x, y, r * 1.25, 0, 7); ctx.fill();
    } else if (p.o === 1) {
      ctx.fillStyle = TEXT; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    } else {
      ctx.strokeStyle = T3; ctx.lineWidth = 1.3 * scale * dpr; ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function bez(p, t) { // ball flight from QB, bowed slightly so it reads as an arc
    const cx = (QB.x + p.x) / 2 + (p.x - QB.x) * -0.15, cy = Math.min(QB.y, p.y) - Math.abs(QB.y - p.y) * 0.25 - 20;
    const u = 1 - t;
    return { x: u * u * QB.x + 2 * u * t * cx + t * t * p.x, y: u * u * QB.y + 2 * u * t * cy + t * t * p.y };
  }
  const DIM = 0.38;
  function drawStatic(pts, alpha) {
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (!showThrows) return;
    pts.forEach((p) => dot(p, alpha));
  }
  function play(pts) {
    if (anim) cancelAnimationFrame(anim.raf);
    zoneEls.forEach((z) => z.g.classList.add("hush"));
    if (REDUCE || !showThrows) { drawStatic(pts, DIM); settle(false); return; }
    const total = Math.min(2600, 900 + pts.length * 3.4), flight = 520;
    const gap = (total - flight) / Math.max(1, pts.length - 1);
    const t0 = performance.now();
    anim = { pts, raf: 0 };
    const frame = (t) => {
      const el = t - t0;
      ctx.clearRect(0, 0, cv.width, cv.height);
      let landed = 0;
      for (let i = 0; i < pts.length; i++) {
        const s = i * gap, k = (el - s) / flight;
        if (k < 0) break;
        const p = pts[i];
        if (k >= 1) { dot(p, 0.95); landed++; continue; }
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        // trail
        ctx.strokeStyle = p.o === 2 ? NEG : p.o === 3 ? POS : "rgba(236,234,228,0.55)";
        ctx.lineWidth = 1.2 * scale * dpr; ctx.globalAlpha = 0.5; ctx.beginPath();
        for (let j = 0; j <= 8; j++) { const q = bez(p, Math.max(0, e - 0.25) + (j / 8) * Math.min(e, 0.25)); j ? ctx.lineTo(q.x * scale * dpr, q.y * scale * dpr) : ctx.moveTo(q.x * scale * dpr, q.y * scale * dpr); }
        ctx.stroke(); ctx.globalAlpha = 1;
        const q = bez(p, e);
        ctx.fillStyle = "#c98a5a"; ctx.beginPath(); ctx.ellipse(q.x * scale * dpr, q.y * scale * dpr, 3.6 * scale * dpr, 2.4 * scale * dpr, Math.atan2(p.y - QB.y, p.x - QB.x), 0, 7); ctx.fill();
      }
      if (landed < pts.length) anim.raf = requestAnimationFrame(frame);
      else fadeDown(pts);
    };
    anim.raf = requestAnimationFrame(frame);
  }
  function fadeDown(pts) {
    const t0 = performance.now(), dur = 500;
    const f = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      drawStatic(pts, 0.95 - (0.95 - DIM) * k);
      if (k < 1) anim.raf = requestAnimationFrame(f); else settle(true);
    };
    settle(true);
    anim.raf = requestAnimationFrame(f);
  }
  function settle(count) {
    zoneEls.forEach((z, i) => setTimeout(() => z.g.classList.remove("hush"), REDUCE ? 0 : [6, 7, 8, 3, 4, 5, 0, 1, 2].indexOf(i) * 45));
    paintZones(count);
  }

  // ---------- side panel ----------
  function side() {
    $("#qb-name").textContent = cur.name;
    $("#qb-team").textContent = `${cur.team}  |  ${cur.att} attempts`;
    const t = cur.throws.length, cmp = cur.throws.filter((x) => x[2] === 1 || x[2] === 3).length;
    const deep = (cur.zones[6].att + cur.zones[7].att + cur.zones[8].att) / cur.att;
    const lgDeep = lg[6].share + lg[7].share + lg[8].share;
    $("#qb-stats").innerHTML = [
      ["EPA per throw", sign(cur.epa, 2), `league ${sign(D.meta.league_epa, 2)}`],
      ["Completion over expected", sign(cur.cpoe, 1) + "%", ""],
      ["Average depth", cur.adot.toFixed(1) + " yds", ""],
      ["Thrown 20+ yards", pct(deep), `league ${pct(lgDeep)}`],
    ].map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}${c ? `<span>${c}</span>` : ""}</dd></div>`).join("");
    // where he throws: direction and depth bars vs league
    const dir = [0, 1, 2].map((l) => [l, l + 3, l + 6].reduce((s, z) => s + cur.zones[z].share, 0));
    const ldir = [0, 1, 2].map((l) => [l, l + 3, l + 6].reduce((s, z) => s + lg[z].share, 0));
    const dep = [0, 1, 2].map((d) => [0, 1, 2].reduce((s, l) => s + cur.zones[d * 3 + l].share, 0));
    const ldep = [0, 1, 2].map((d) => [0, 1, 2].reduce((s, l) => s + lg[d * 3 + l].share, 0));
    const bar = (lab, v, L) => `<div class="zs-row"><span class="zs-l">${lab}</span><span class="zs-bar"><i style="--w:${(v * 100).toFixed(1)}%"></i><b style="left:${(L * 100).toFixed(1)}%" title="League"></b></span><span class="zs-v">${pct(v)}</span></div>`;
    $("#qb-shape").innerHTML = `<h3>Where his throws go</h3><p class="zs-key">Bar: his share. Tick: league.</p>` +
      bar("Left", dir[0], ldir[0]) + bar("Middle", dir[1], ldir[1]) + bar("Right", dir[2], ldir[2]) +
      `<div class="zs-gap"></div>` + bar("Short", dep[0], ldep[0]) + bar("Intermediate", dep[1], ldep[1]) + bar("Deep", dep[2], ldep[2]);
    requestAnimationFrame(() => $("#qb-shape").classList.add("grow"));
    // best and worst zones
    const m = metric === "share" ? "epa" : metric;
    const gs = [...Array(9).keys()].filter((z) => cur.zones[z].att >= 10).map((z) => ({ z, ...grade(cur.zones, z, m) }));
    gs.sort((a, b) => b.diff - a.diff);
    const best = gs[0], worst = gs[gs.length - 1];
    const unit = m === "epa" ? "EPA per throw" : "completion over expected";
    const line = (g, hi) => {
      const above = g.diff > 0;
      const what = m === "epa"
        ? (hi ? (above ? "His throws here gain the most against what the league gets from the same zone." : "His best zone, though still below what the league gets here.")
              : (above ? "His least productive zone, though still above what the league gets here." : "His throws here lose the most against what the league gets from the same zone."))
        : (hi ? (above ? "He completes passes here well above what the catch difficulty predicts." : "His best zone, though still below what the catch difficulty predicts.")
              : (above ? "His lowest zone, though still above what the catch difficulty predicts." : "He completes passes here below what the catch difficulty predicts."));
      return `<li class="${hi ? "hi" : "lo"}"><span class="who">${hi ? "Best" : "Weakest"}: ${esc(zname(g.z))} <b>${g.shown}</b></span><span class="what">${what} ${g.n} throws, ${g.sub}.</span></li>`;
    };
    $("#qb-ends").innerHTML = best && worst && best.z !== worst.z ? `<p class="ends-h">By ${unit}</p><ul>${line(best, true)}${line(worst, false)}</ul>` : "";
    $("#zn-fine").textContent = "Colours are pulled toward the league average in zones with few throws, so a hot 6-for-6 doesn't outshine a full season. Zones with fewer than 10 throws are faded.";
  }

  // ---------- zone ranking ----------
  const mini = $("#mini");
  function buildMini() {
    mini.innerHTML = [6, 7, 8, 3, 4, 5, 0, 1, 2].map((z) => `<button type="button" data-z="${z}" aria-label="${D.meta.zones[z]}" aria-pressed="${z === zoneSel}"></button>`).join("");
    mini.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => pickZone(+b.dataset.z)));
  }
  const rankBox = $("#rank");
  const rowEls = new Map();
  function rank(animate) {
    const z = zoneSel, m = metric;
    $("#rank-zone").textContent = zname(z);
    mini.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.z === z)));
    const list = rows.map((r) => ({ r, g: grade(r.zones, z, m) })).filter((x) => m === "share" || x.g.n >= 10);
    list.sort((a, b) => (m === "share" ? b.g.val - a.g.val : b.g.val - a.g.val));
    const L = lg[z];
    $("#rank-note").textContent = m === "share"
      ? `Share of each quarterback's throws that go here. League: ${pct(L.share)}.`
      : `${m === "epa" ? "EPA per throw" : "Completion over expected"} in this zone, minimum 10 throws. League: ${m === "epa" ? sign(L.epa, 2) : sign(L.cpoe, 1) + "%"} on ${L.att.toLocaleString()} throws. ${rows.length - list.length ? `${rows.length - list.length} with fewer throws left off.` : ""}`;
    const vals = list.map((x) => x.g.val);
    const ref = m === "share" ? 0 : L[m];
    const span = Math.max(...vals.map((v) => Math.abs(v - ref)), m === "epa" ? 0.2 : m === "cpoe" ? 5 : 0.05);
    const first = new Map();
    rowEls.forEach((e, id) => first.set(id, e.getBoundingClientRect().top));
    const seen = new Set();
    list.forEach((x, i) => {
      const id = x.r.id; seen.add(id);
      let e = rowEls.get(id);
      if (!e) {
        e = document.createElement("button");
        e.type = "button"; e.className = "zr"; e.setAttribute("role", "listitem");
        e.innerHTML = `<span class="zr-rk"></span><span class="zr-nm"></span><span class="zr-track"><span class="zr-mid"></span><span class="zr-bar"></span></span><span class="zr-v"></span><span class="zr-n"></span>`;
        e.addEventListener("click", () => selectQB(id, true));
        rowEls.set(id, e);
      }
      rankBox.appendChild(e);
      e.hidden = false;
      e.classList.toggle("me", id === cur.id);
      $(".zr-rk", e).textContent = i + 1;
      $(".zr-nm", e).innerHTML = `${esc(x.r.name)} <small>${esc(x.r.team)}</small>`;
      $(".zr-v", e).textContent = x.g.shown;
      $(".zr-n", e).textContent = m === "share" ? `${x.g.n}` : `${x.g.n} att`;
      const bar = $(".zr-bar", e), mid = $(".zr-mid", e);
      if (m === "share") {
        mid.style.left = "0%";
        bar.style.left = "0%"; bar.style.width = (x.g.val / Math.max(...vals)) * 100 + "%"; bar.style.background = POS; bar.style.opacity = 0.75;
      } else {
        const d = (x.g.val - ref) / span; // -1..1
        mid.style.left = "50%";
        bar.style.left = d >= 0 ? "50%" : 50 + d * 50 + "%"; bar.style.width = Math.abs(d) * 50 + "%";
        bar.style.background = d >= 0 ? POS : NEG; bar.style.opacity = 0.85;
      }
    });
    rowEls.forEach((e, id) => { if (!seen.has(id)) e.hidden = true; });
    if (animate && !REDUCE) {
      list.forEach((x) => {
        const e = rowEls.get(x.r.id), f = first.get(x.r.id);
        if (f == null) { e.animate([{ opacity: 0, transform: "translateX(-12px)" }, { opacity: 1, transform: "none" }], { duration: 400, easing: "ease-out" }); return; }
        const dy = f - e.getBoundingClientRect().top;
        if (dy) e.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 550, easing: "cubic-bezier(.3,.8,.3,1)" });
      });
    }
  }

  // ---------- wiring ----------
  function pickZone(z) {
    zoneSel = z;
    zoneEls.forEach((e, i) => e.g.classList.toggle("sel", i === z));
    rank(true);
  }
  let pts = [];
  function selectQB(id, scrollUp) {
    cur = rows.find((r) => r.id === id) || rows[0];
    $("#qb").value = cur.id;
    pts = landings(cur);
    $("#qb-shape").classList.remove("grow");
    side();
    paintZones(false);
    play(pts);
    rank(true);
    if (scrollUp) $("#field").scrollIntoView({ behavior: REDUCE ? "auto" : "smooth", block: "center" });
    try { history.replaceState(null, "", "?qb=" + encodeURIComponent(cur.name.replace(/ /g, "-"))); } catch (e) {}
  }
  function setMetric(m) {
    metric = m;
    document.querySelectorAll("[data-metric]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.metric === m)));
    paintZones(true);
    side();
    rank(true);
  }

  fetch("/data/zones_2026.json?v=1").then((r) => r.json()).then((d) => {
    D = d; rows = d.rows; lg = d.meta.league;
    $("#meta-through").textContent = "Week " + d.meta.through;
    $("#meta-n").textContent = `${rows.length}, with ${d.meta.min_att}+ attempts`;
    const sel = $("#qb");
    [...rows].sort((a, b) => a.name.split(" ").slice(-1)[0].localeCompare(b.name.split(" ").slice(-1)[0])).forEach((r) => {
      const o = document.createElement("option"); o.value = r.id; o.textContent = `${r.name} (${r.team})`; sel.appendChild(o);
    });
    sel.addEventListener("change", () => selectQB(sel.value));
    document.querySelectorAll("[data-metric]").forEach((b) => b.addEventListener("click", () => setMetric(b.dataset.metric)));
    $("#replay").addEventListener("click", () => play(pts));
    $("#show-throws").addEventListener("change", (e) => { showThrows = e.target.checked; drawStatic(pts, DIM); if (showThrows) play(pts); });
    drawField(); sizeCanvas(); buildMini();
    const want = new URLSearchParams(location.search).get("qb");
    const start = want && rows.find((r) => r.name.replace(/ /g, "-").toLowerCase() === want.toLowerCase());
    const love = rows.find((r) => r.name === "Jordan Love");
    // start the animation when the field scrolls into view
    const go = () => selectQB((start || love || rows[0]).id);
    if ("IntersectionObserver" in window && !REDUCE) {
      cur = start || love || rows[0]; side(); paintZones(false); rank(false); $("#qb").value = cur.id;
      zoneEls.forEach((z) => z.g.classList.add("hush"));
      const io = new IntersectionObserver((en) => { if (en[0].isIntersecting) { io.disconnect(); go(); } }, { threshold: 0.35 });
      io.observe($("#field"));
    } else go();
    let rt;
    addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { sizeCanvas(); drawStatic(pts, DIM); }, 120); });
  });
})();
