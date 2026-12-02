/* services.js - live search, category filter and sorting for the service tiles */
"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const ORDER = { online: 0, starting: 1, offline: 2 };

  function visible() {
    const text = $("q").value.trim().toLowerCase();
    const category = $("c").value;
    return HL.load("services")
      .filter((s) => (category === "all" || s.category === category) && `${s.name} ${s.address}`.toLowerCase().includes(text))
      .sort((a, b) => $("s").value === "status"
        ? ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name)
        : a.name.localeCompare(b.name));
  }

  const draw = HL.mountTiles($("tiles"), visible);

  function update() {
    draw();
    const n = visible().length;
    $("count").textContent = `Showing ${n} of ${HL.load("services").length} services`;
  }

  $("filters").addEventListener("input", update);
  $("filters").addEventListener("change", update);
  $("filters").addEventListener("submit", (e) => e.preventDefault());
  $("clear-filters").addEventListener("click", () => { $("filters").reset(); update(); $("q").focus(); });
  update();
})();
