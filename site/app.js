(function () {
  const PARTS = [
    ["raw", "Raw EPA"],
    ["yac", "Yards after catch"],
    ["drops", "Receiver drops"],
    ["dint", "Dropped interceptions"],
    ["fum", "Fumbles"],
    ["erased", "Erased plays"],
    ["dpi", "Pass interference drawn"],
    ["base", "Situation baseline"],
    ["sched", "Schedule"],
    ["line", "Line credit"],
  ];

  let rows = [];
  let view = "db";
  let sortKey = "main";
  let sortDir = -1;
  let open = null;

  const tbody = document.querySelector("#board tbody");
  const fmt = (v, d) => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(d);

  function value(r, key) {
    if (key === "main") return view === "db" ? r.pva_db : r.pva;
    if (key === "raw") return view === "db" ? r.raw_db : r.raw;
    if (key === "line") return view === "db" ? r.line / r.db : r.line;
    return r[key];
  }

  function render() {
    const sorted = rows.slice().sort((a, b) => {
      const x = value(a, sortKey), y = value(b, sortKey);
      const c = typeof x === "string" ? x.localeCompare(y) : x - y;
      return sortDir * c;
    });
    const max = Math.max(...rows.map((r) => Math.abs(value(r, "main"))));
    const scale = view === "db" ? 0.25 : Math.ceil(max / 25) * 25;
    const byPva = rows.slice().sort((a, b) => value(b, "main") - value(a, "main"));
    const d = view === "db" ? 3 : 1;

    tbody.innerHTML = "";
    sorted.forEach((r) => {
      const rank = byPva.indexOf(r) + 1;
      const v = value(r, "main");
      const w = Math.min(Math.abs(v) / scale, 1) * 50;
      const tr = document.createElement("tr");
      tr.className = "row";
      tr.tabIndex = 0;
      tr.setAttribute("aria-expanded", open === r.name ? "true" : "false");
      tr.innerHTML =
        `<td class="left rk">${rank}</td>` +
        `<td class="left"><span class="qb">${r.name}</span><span class="tm">${r.team}</span></td>` +
        `<td class="big">${fmt(v, d)}</td>` +
        `<td class="route"><div class="route-field"><div class="route-line ${v >= 0 ? "pos" : "neg"}" style="${v >= 0 ? `left:50%;width:${w}%` : `left:${50 - w}%;width:${w}%`}"></div></div></td>` +
        `<td class="hide-sm">${fmt(value(r, "raw"), d)}</td>` +
        `<td class="hide-sm">${fmt(value(r, "line"), d)}</td>` +
        `<td class="hide-sm">${r.db}</td>`;
      const toggle = () => { open = open === r.name ? null : r.name; render(); };
      tr.addEventListener("click", toggle);
      tr.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
      tbody.appendChild(tr);

      if (open === r.name) {
        const det = document.createElement("tr");
        det.className = "detail";
        const cells = PARTS.map(([k, label]) => {
          const x = view === "db" ? r[k] / r.db : r[k];
          const tiny = view === "db" ? 0.001 : 0.5;
          const cls = k === "raw" ? "" : x > tiny ? "up" : x < -tiny ? "down" : "";
          return `<div class="part ${cls}"><b>${fmt(x, d)}</b><span>${label}</span></div>`;
        }).join("");
        det.innerHTML = `<td colspan="7"><div class="detail-inner">${cells}<div class="part"><b>${fmt(value(r, "main"), d)}</b><span>Passer Value Added</span></div></div></td>`;
        tbody.appendChild(det);
      }
    });
  }

  document.querySelectorAll(".toggle button").forEach((b) =>
    b.addEventListener("click", () => {
      view = b.dataset.view;
      document.querySelectorAll(".toggle button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      render();
    })
  );

  document.querySelectorAll("th button[data-sort]").forEach((b) =>
    b.addEventListener("click", () => {
      const k = b.dataset.sort;
      if (sortKey === k) sortDir = -sortDir;
      else { sortKey = k; sortDir = k === "name" ? 1 : -1; }
      document.querySelectorAll(".board th").forEach((th) => th.removeAttribute("aria-sort"));
      b.parentElement.setAttribute("aria-sort", sortDir === -1 ? "descending" : "ascending");
      render();
    })
  );

  fetch("/data/pva_2026.json")
    .then((r) => r.json())
    .then((j) => {
      rows = j.rows;
      document.getElementById("stamp").textContent =
        `2026 regular season through ${j.meta.through}. Updated ${new Date(j.meta.updated + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}. ${j.meta.note}`;
      render();
    })
    .catch(() => {
      tbody.innerHTML = `<tr><td colspan="7" class="left">The rankings file didn't load. Refresh the page to try again.</td></tr>`;
    });
})();
