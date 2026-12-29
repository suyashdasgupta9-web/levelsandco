(function () {
  const COMPS = window.PVA_COMPONENTS;
  const ADJ = COMPS.filter((c) => c.adjustable !== false);
  const GROUPS = [
    ["Start", "Starting point"],
    ["Receivers", "Receivers"],
    ["Luck", "Luck and officiating"],
    ["Context", "Context"],
  ];
  // Thirds components: slider is on the raw scale (1 = full EPA value), model sits at 1/3 or 2/3.
  // Other components: slider multiplies the model's fitted setting (1 = model).
  const QUART = { stops: [0, 0.25, 0.5, 0.75, 1], labels: ["0", "0.25", "0.5", "0.75", "1"], model: 4 };
  const THIRDS = { stops: [0, 1 / 3, 2 / 3, 1], labels: ["0", "1/3", "2/3", "1"] };
  const SCALE = {
    yac: { ...THIRDS, model: 1 },
    erased: { ...THIRDS, model: 2 },
    dpi: { ...THIRDS, model: 1 },
  };
  const scaleOf = (key) => SCALE[key] || QUART;
  const idx = {};
  const multFor = (key, i) => { const sc = scaleOf(key); return sc.stops[i] / sc.stops[sc.model]; };

  let rows = [];
  let view = "db";
  let sortKey = "pva";
  let sortDir = -1;
  const w = Object.fromEntries(ADJ.map((c) => [c.key, 1]));
  ADJ.forEach((c) => { idx[c.key] = scaleOf(c.key).model; });

  const $ = (s) => document.querySelector(s);
  const sign = (v, d) => (v > 0 ? "+" : v < 0 ? "\u2212" : "") + Math.abs(v).toFixed(d);
  const dec = () => (view === "db" ? 3 : 1);
  const per = (r, x) => (view === "db" ? x / r.db : x);

  function pvaTotal(r, weights) {
    return COMPS.reduce((s, c) => s + r[c.key] * (c.adjustable === false ? 1 : weights[c.key]), 0);
  }
  const modelW = Object.fromEntries(ADJ.map((c) => [c.key, 1]));

  function cellValue(r, key) {
    if (key === "name") return r.name;
    if (key === "db") return r.db;
    if (key === "pva") return per(r, pvaTotal(r, w));
    const c = COMPS.find((x) => x.key === key);
    const wt = c.adjustable === false ? 1 : w[key];
    return per(r, r[key] * wt);
  }

  // Sliders
  function buildSliders() {
    const box = $("#sliders");
    box.innerHTML = "";
    ADJ.forEach((c) => {
      const id = "w-" + c.key;
      const sc = scaleOf(c.key);
      const div = document.createElement("div");
      div.className = "slider";
      const note = SCALE[c.key]
        ? `<span class="slider-note">Model: ${sc.labels[sc.model]} of full value</span>`
        : "";
      div.innerHTML =
        `<div class="slider-top"><button type="button" class="comp-link" data-comp="${c.key}">${c.label}</button>` +
        `<output for="${id}" id="${id}-out">${sc.labels[sc.model]}</output></div>` +
        `<input type="range" id="${id}" min="0" max="${sc.stops.length - 1}" step="1" value="${sc.model}" aria-label="Weight for ${c.label}" list="ticks-${sc.stops.length}">` +
        note;
      box.appendChild(div);
      const input = div.querySelector("input");
      input.addEventListener("input", () => {
        idx[c.key] = +input.value;
        w[c.key] = multFor(c.key, idx[c.key]);
        div.querySelector("output").textContent = sc.labels[idx[c.key]];
        div.classList.toggle("off", w[c.key] === 0);
        render();
      });
    });
    [4, 5].forEach((n) => {
      const dl = document.createElement("datalist");
      dl.id = "ticks-" + n;
      dl.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i}"></option>`).join("");
      box.appendChild(dl);
    });
  }

  $("#reset").addEventListener("click", () => {
    ADJ.forEach((c) => {
      const sc = scaleOf(c.key);
      idx[c.key] = sc.model;
      w[c.key] = 1;
      const i = $("#w-" + c.key);
      i.value = sc.model;
      $("#w-" + c.key + "-out").textContent = sc.labels[sc.model];
      i.closest(".slider").classList.remove("off");
    });
    render();
  });

  // Table head
  function buildHead() {
    const head = $("#board-head");
    const band =
      `<tr class="bands"><th colspan="3" class="band-blank"></th><th colspan="2" class="band result" scope="colgroup">Result</th><th class="band-blank"></th>` +
      GROUPS.map(([g, label]) => {
        const n = COMPS.filter((c) => c.group === g).length;
        return `<th colspan="${n}" class="band" scope="colgroup">${label}</th>`;
      }).join("") + `</tr>`;
    const sortBtn = (key, label) =>
      `<button type="button" class="sort" data-sort="${key}" aria-label="Sort by ${label}"></button>`;
    const cols =
      `<tr class="cols">` +
      `<th class="left sticky s1" scope="col">Rk</th>` +
      `<th class="left sticky s2" scope="col">Change</th>` +
      `<th class="left sticky s3" scope="col"><span>Quarterback</span>${sortBtn("name", "quarterback")}</th>` +
      `<th scope="col" class="pva-col" data-col="pva"><span>PVA</span>${sortBtn("pva", "PVA")}</th>` +
      `<th scope="col" class="bar-col"><span class="visually-hidden">PVA relative to average</span></th>` +
      `<th scope="col"><span>Dropbacks</span>${sortBtn("db", "dropbacks")}</th>` +
      COMPS.map(
        (c) =>
          `<th scope="col" class="${c.group === "Receivers" || c.group === "Luck" || c.group === "Context" ? "" : ""}" data-col="${c.key}">` +
          `<button type="button" class="comp-link" data-comp="${c.key}" title="${c.label}">${c.short}</button>${sortBtn(c.key, c.label)}</th>`
      ).join("") +
      `</tr>`;
    head.innerHTML = band + cols;
    head.querySelectorAll("button.sort").forEach((b) =>
      b.addEventListener("click", () => {
        const k = b.dataset.sort;
        if (sortKey === k) sortDir = -sortDir;
        else {
          sortKey = k;
          sortDir = k === "name" ? 1 : -1;
        }
        render();
      })
    );
  }

  function render() {
    const d = dec();
    const modelRank = new Map(
      rows.slice().sort((a, b) => per(b, pvaTotal(b, modelW)) - per(a, pvaTotal(a, modelW))).map((r, i) => [r.name, i + 1])
    );
    const curRankArr = rows.slice().sort((a, b) => cellValue(b, "pva") - cellValue(a, "pva"));
    const curRank = new Map(curRankArr.map((r, i) => [r.name, i + 1]));
    const sorted = rows.slice().sort((a, b) => {
      const x = cellValue(a, sortKey), y = cellValue(b, sortKey);
      return sortDir * (typeof x === "string" ? x.localeCompare(y) : x - y);
    });

    document.querySelectorAll("#board-head th").forEach((th) => th.removeAttribute("aria-sort"));
    const active = document.querySelector(`#board-head button.sort[data-sort="${sortKey}"]`);
    if (active) active.closest("th").setAttribute("aria-sort", sortDir === -1 ? "descending" : "ascending");
    ADJ.forEach((c) => {
      const th = document.querySelector(`#board-head th[data-col="${c.key}"]`);
      if (th) th.classList.toggle("muted-col", w[c.key] === 0);
    });

    const maxAbs = Math.max(...rows.map((r) => Math.abs(cellValue(r, "pva"))), 0.0001);
    const tbody = $("#board tbody");
    tbody.innerHTML = "";
    sorted.forEach((r) => {
      const rk = curRank.get(r.name);
      const ch = modelRank.get(r.name) - rk;
      const v = cellValue(r, "pva");
      const width = (Math.abs(v) / maxAbs) * 50;
      const tr = document.createElement("tr");
      tr.innerHTML =
        `<td class="left sticky s1 rk">${rk}</td>` +
        `<td class="left sticky s2 chg ${ch > 0 ? "up" : ch < 0 ? "down" : ""}">${ch > 0 ? "\u25B2" + ch : ch < 0 ? "\u25BC" + -ch : "\u2013"}</td>` +
        `<td class="left sticky s3"><span class="qb">${r.name}</span><span class="tm">${r.team}</span></td>` +
        `<td class="pva-col big">${sign(v, d)}</td>` +
        `<td class="bar-col"><div class="route-field"><div class="route-line ${v >= 0 ? "pos" : "neg"}" style="${v >= 0 ? `left:50%;width:${width}%` : `left:${50 - width}%;width:${width}%`}"></div></div></td>` +
        `<td>${r.db}</td>` +
        COMPS.map((c) => {
          const x = cellValue(r, c.key);
          const off = c.adjustable !== false && w[c.key] === 0;
          const tint = c.key === "raw" || off ? "" : x > 0 ? "pos" : x < 0 ? "neg" : "";
          return `<td class="${tint}${off ? " muted-col" : ""}">${off ? "\u2013" : sign(x, d)}</td>`;
        }).join("");
      tbody.appendChild(tr);
    });

    const changed = ADJ.filter((c) => idx[c.key] !== scaleOf(c.key).model);
    $("#changed").textContent = changed.length
      ? `Custom weights: ${changed.map((c) => `${c.label} ${scaleOf(c.key).labels[idx[c.key]]}`).join(", ")}.`
      : "Showing the model's weights.";
  }

  // Explanation drawer
  const drawer = $("#drawer");
  function openDrawer(key) {
    const c = COMPS.find((x) => x.key === key);
    $("#drawer-group").textContent = GROUPS.find((g) => g[0] === c.group)[1];
    $("#drawer-title").textContent = c.label;
    $("#drawer-simple").innerHTML = c.simple.map((p) => `<p>${p}</p>`).join("");
    $("#drawer-detail").innerHTML = c.detail.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
    $("#drawer-detail-wrap").open = false;
    if (typeof drawer.showModal === "function") drawer.showModal();
    else drawer.setAttribute("open", "");
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".comp-link");
    if (b) openDrawer(b.dataset.comp);
  });
  $("#drawer-close").addEventListener("click", () => drawer.close());
  drawer.addEventListener("click", (e) => {
    if (e.target === drawer) drawer.close();
  });

  document.querySelectorAll(".toggle button").forEach((b) =>
    b.addEventListener("click", () => {
      view = b.dataset.view;
      document.querySelectorAll(".toggle button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      render();
    })
  );

  buildSliders();
  buildHead();
  fetch("/data/pva_2026.json")
    .then((r) => r.json())
    .then((j) => {
      rows = j.rows;
      const upd = new Date(j.meta.updated + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
      $("#stamp").textContent = `2026 regular season through ${j.meta.through}. Updated ${upd}. ${j.meta.note}`;
      render();
    })
    .catch(() => {
      $("#board tbody").innerHTML = `<tr><td colspan="17" class="left">The rankings file didn't load. Refresh the page to try again.</td></tr>`;
    });
})();
