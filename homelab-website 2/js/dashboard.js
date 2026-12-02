/* dashboard.js - live (simulated) stats, CPU bar graph, alerts, services and devices */
"use strict";
(() => {
  const servers = HL.load("servers");
  const $ = (id) => document.getElementById(id);
  const POINTS = 30;
  const history = Array.from({ length: POINTS }, () => 20 + Math.random() * 30);
  let memory = 41, network = 312, paused = false, timer = null;

  function renderStats() {
    const cpu = Math.round(history[POINTS - 1]);
    const up = servers.filter((s) => s.status !== "offline").length;
    $("stats").innerHTML =
      HL.statCard("CPU", cpu + "%", cpu) +
      HL.statCard("Memory", Math.round(memory) + "%", memory) +
      HL.statCard("Storage used", "7.2 TB", 72) +
      HL.statCard("Devices up", `${up} of ${servers.length}`, servers.length ? (up / servers.length) * 100 : 0) +
      HL.statCard("Network", Math.round(network) + " Mbps", network / 10);
  }

  // Bars above 80% turn red (see .cpu-bars .hot in style.css)
  function drawBars() {
    $("cpu-bars").innerHTML = history.map((v, i) => {
      const h = (v / 100) * 140;
      return `<rect class="${v > 80 ? "hot" : ""}" x="${i * 20 + 2}" y="${150 - h}" width="16" height="${h}" rx="2"/>`;
    }).join("");
  }

  function renderDevices() {
    const link = (s) => `<a href="server-detail.html?id=${encodeURIComponent(s.id)}">${HL.esc(s.name)}</a>`;
    $("devices").innerHTML = servers.length
      ? HL.table(["Name", "IP address", "Status", "Last seen"],
        servers.map((s) => [link(s), `<span class="mono">${HL.esc(s.ip)}</span>`, HL.pill(s.status), s.status === "offline" ? "3 hours ago" : "Just now"]))
      : '<p class="empty">No devices yet. <a href="add-server.html">Add a server</a>.</p>';
  }

  function renderAlerts() {
    $("alerts").innerHTML = '<ul class="log">' +
      HL.load("activity").map((a) => `<li>${HL.esc(a.text)}<time>${HL.esc(a.time)}</time></li>`).join("") + "</ul>";
  }

  function tick() {
    history.push(HL.clamp(history[POINTS - 1] + (Math.random() - 0.5) * 25, 5, 95));
    history.shift();
    memory = HL.clamp(memory + (Math.random() - 0.5) * 3, 30, 90);
    network = HL.clamp(network + (Math.random() - 0.5) * 60, 50, 900);
    renderStats();
    drawBars();
    document.querySelector(".pagehead .sub").textContent = "Live data (simulated) · updated " + new Date().toLocaleTimeString();
  }

  function startTimer() { timer = setInterval(tick, HL.load("settings").refresh || 1000); }

  // Pause / resume button
  $("pause").addEventListener("click", (e) => {
    paused = !paused;
    e.currentTarget.setAttribute("aria-pressed", String(paused));
    e.currentTarget.textContent = paused ? "Resume live updates" : "Pause live updates";
    if (paused) clearInterval(timer); else startTimer();
  });

  HL.overallPill(servers);
  HL.mountTiles($("services-grid"), () => HL.load("services").slice(0, 4));
  renderAlerts();
  renderDevices();
  tick();
  startTimer();
})();
