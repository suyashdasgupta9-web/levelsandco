(function () {
  const groups = [...document.querySelectorAll(".nav-group")];
  const close = (except) => groups.forEach((g) => { if (g !== except) { g.classList.remove("open"); g.querySelector(".nav-top").setAttribute("aria-expanded", "false"); } });
  groups.forEach((g) => {
    const b = g.querySelector(".nav-top");
    b.addEventListener("click", (e) => { e.stopPropagation(); const o = !g.classList.contains("open"); close(g); g.classList.toggle("open", o); b.setAttribute("aria-expanded", String(o)); });
  });
  document.addEventListener("click", () => close());
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
})();
