// Shared helpers for the reads, off-script and blitz pages.
window.QS = (function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const POS = "#3b93e6", NEG = "#e46f3a", MID = "#2a2e34", INK = "#eceae4", MUTE = "#70757d";
  const cache = {};
  const el = (tag, a, p) => { const e = document.createElementNS(NS, tag); for (const k in a || {}) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const $ = (s, r = document) => r.querySelector(s);
  const sign = (v, d = 3) => (v == null || isNaN(v) ? "\u2013" : (v > 0.0004 ? "+" : v < -0.0004 ? "\u2212" : "") + Math.abs(v).toFixed(d));
  const pct = (v, d = 0) => (v == null ? "\u2013" : (v * 100).toFixed(d) + "%");
  const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  function mix(a, b, t) { const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); const A = h(a), B = h(b); return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * t)).join(",")})`; }
  // Diverging color for a difference from the league, saturating at +-scale.
  function heat(diff, scale = 0.2) { if (diff == null || isNaN(diff)) return MID; const t = Math.max(-1, Math.min(1, diff / scale)); return t >= 0 ? mix(MID, POS, Math.pow(t, 0.8)) : mix(MID, NEG, Math.pow(-t, 0.8)); }
  // Shrink a small-sample rate toward the league value: k plays of league average are added.
  const shrink = (o, lg, key = "epa", k = 30) => (!o || !o.n ? lg[key] : (o.n * o[key] + k * lg[key]) / (o.n + k));
  function load(y) { if (!cache[y]) cache[y] = fetch(`/data/qbstyle_${y}.json?v=1`).then((r) => r.json()); return cache[y]; }
  function seasonToggle(box, seasons, cur, fn) {
    box.innerHTML = seasons.map((y) => `<button type="button" data-v="${y}" aria-pressed="${y === cur}">${y}</button>`).join("");
    box.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); fn(+b.dataset.v); }));
  }
  function fillSelect(sel, rows, cur, withLeague = true) {
    const byLast = rows.slice().sort((a, b) => a.name.split(" ").slice(-1)[0].localeCompare(b.name.split(" ").slice(-1)[0]));
    sel.innerHTML = (withLeague ? `<option value="__nfl">Whole NFL</option>` : "") + byLast.map((r) => `<option value="${r.id}">${r.name} (${r.team})</option>`).join("");
    if (cur && [...sel.options].some((o) => o.value === cur)) sel.value = cur;
  }
  const tipEl = () => document.getElementById("tip");
  function tip(e, html) { const t = tipEl(); if (!t) return; t.innerHTML = html; t.hidden = false; const x = Math.min(e.clientX + 14, window.innerWidth - t.offsetWidth - 8), y = Math.min(e.clientY + 14, window.innerHeight - t.offsetHeight - 8); t.style.left = x + "px"; t.style.top = y + "px"; }
  function untip() { const t = tipEl(); if (t) t.hidden = true; }
  const reduce = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Draw a stroke in over dur ms, after delay.
  function drawIn(path, dur, delay) {
    if (reduce()) return;
    const L = path.getTotalLength(); path.style.strokeDasharray = L; path.style.strokeDashoffset = L;
    path.getBoundingClientRect();
    path.style.transition = `stroke-dashoffset ${dur}ms cubic-bezier(.4,.1,.3,1) ${delay}ms`;
    requestAnimationFrame(() => { path.style.strokeDashoffset = 0; });
  }
  // Field background shared by the pages: LOS at y = los, yards every 5.
  function field(svg, { W = 540, H = 600, los = 450, ypx = 12, labels = true } = {}) {
    el("rect", { x: 0, y: 0, width: W, height: H, class: "zn-turf" }, svg);
    for (let yd = -10; yd <= 40; yd += 5) {
      const y = los - yd * ypx; if (y < 0 || y > H) continue;
      el("line", { x1: 0, x2: W, y1: y, y2: y, class: yd === 0 ? "zn-los" : "zn-yard" }, svg);
      if (labels && yd > 0 && yd % 10 === 0) { const t = el("text", { x: 10, y: y - 5, class: "zn-ylab" }, svg); t.textContent = `+${yd}`; }
    }
    for (let yd = -10; yd <= 40; yd++) { const y = los - yd * ypx; if (y < 0 || y > H) continue; [W * 0.38, W * 0.62].forEach((x) => el("line", { x1: x - 4, x2: x + 4, y1: y, y2: y, class: "zn-hash" }, svg)); }
  }
  return { el, $, sign, pct, ord, mix, heat, shrink, load, seasonToggle, fillSelect, tip, untip, drawIn, field, reduce, POS, NEG, MID, INK, MUTE, SEASONS: [2026, 2025, 2024] };
})();
