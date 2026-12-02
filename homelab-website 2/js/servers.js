/* servers.js - searchable, sortable machine list and Docker container controls */
"use strict";
(() => {
  const servers = HL.load("servers");
  const containers = HL.load("containers");
  const $ = (id) => document.getElementById(id);
  const ORDER = { online: 0, warning: 1, offline: 2 };
  const ipNumber = (ip) => ip.split(".").reduce((n, octet) => n * 256 + Number(octet), 0);
  const detailUrl = (s) => `server-detail.html?id=${encodeURIComponent(s.id)}`;

  function visibleServers() {
    const text = $("q").value.trim().toLowerCase();
    const status = $("f").value;
    const list = servers.filter((s) =>
      (status === "all" || s.status === status) && `${s.name} ${s.ip} ${s.type}`.toLowerCase().includes(text));
    const by = $("s").value;
    return list.sort((a, b) =>
      by === "status" ? ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name)
        : by === "ip" ? ipNumber(a.ip) - ipNumber(b.ip)
        : a.name.localeCompare(b.name));
  }

  function renderMachines() {
    const list = visibleServers();
    $("count").textContent = `Showing ${list.length} of ${servers.length} machines`;
    $("machines").innerHTML = list.length
      ? HL.table(["Name", "IP address", "Type", "Status", "Details"], list.map((s) => [
        `<a href="${detailUrl(s)}">${HL.esc(s.name)}</a>`, `<span class="mono">${HL.esc(s.ip)}</span>`,
        HL.esc(s.type), HL.pill(s.status), `<a href="${detailUrl(s)}">View</a>`]))
      : '<p class="empty">No machines match your filters.</p>';
  }

  function containerButtons(c) {
    const b = (act, label, style = "ghost") =>
      `<button type="button" class="btn ${style}" data-act="${act}" data-name="${HL.esc(c.name)}">${label}</button>`;
    if (c.state === "running") return b("restart", "Restart") + " " + b("stop", "Stop");
    if (c.state === "stopped") return b("start", "Start", "");
    return '<button type="button" class="btn ghost" disabled>Working…</button>';
  }

  function renderContainers() {
    $("containers").innerHTML = HL.table(["Container", "Image", "CPU", "Status", "Action"],
      containers.map((c) => [HL.esc(c.name), `<span class="mono">${HL.esc(c.image)}</span>`, c.cpu + "%", HL.pill(c.state), containerButtons(c)]));
  }

  $("containers").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-act]");
    const c = btn && containers.find((x) => x.name === btn.dataset.name);
    if (!c) return;
    if (btn.dataset.act === "stop") {
      c.state = "stopped";
      c.cpu = 0;
      HL.logActivity(`Stopped ${c.name}`);
      HL.toast(`${c.name} stopped`);
    } else {
      const label = btn.dataset.act === "start" ? "Started" : "Restarted";
      c.state = btn.dataset.act === "start" ? "starting" : "restarting";
      setTimeout(() => {
        c.state = "running";
        c.cpu = HL.rand(1, 12);
        HL.save("containers", containers);
        HL.logActivity(`${label} ${c.name}`);
        HL.toast(`${label} ${c.name}`);
        renderContainers();
      }, 1500);
    }
    HL.save("containers", containers);
    renderContainers();
  });

  $("filters").addEventListener("input", renderMachines);
  $("filters").addEventListener("change", renderMachines);
  $("filters").addEventListener("submit", (e) => e.preventDefault());
  renderMachines();
  renderContainers();
})();
