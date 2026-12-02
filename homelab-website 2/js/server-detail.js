/* server-detail.js - one server: live stats, VMs, power actions, remove */
"use strict";
(() => {
  const servers = HL.load("servers");
  const $ = (id) => document.getElementById(id);
  const detail = $("detail");
  const title = document.querySelector(".pagehead h1");
  const sub = document.querySelector(".pagehead .sub");
  const id = new URLSearchParams(location.search).get("id") || (servers[0] && servers[0].id);
  const srv = servers.find((s) => s.id === id);

  // Unknown or missing server: show a helpful message instead of a broken page
  if (!srv) {
    title.textContent = "Server not found";
    sub.textContent = "";
    document.querySelector(".pagehead .pill")?.remove();
    detail.innerHTML = `<p class="card">No server matches "${HL.esc(id || "")}". <a href="servers.html">Back to servers</a></p>`;
    return;
  }

  const POINTS = 30;
  const isUp = () => srv.status === "online" || srv.status === "warning";
  let history = Array.from({ length: POINTS }, () => (isUp() ? HL.clamp(srv.cpu + (Math.random() - 0.5) * 20, 3, 95) : 0));
  let focusSelector = null;
  let timer = null;

  function liveStats() {
    const up = isUp();
    const cpu = Math.round(history[POINTS - 1]);
    $("live-stats").innerHTML =
      HL.statCard("CPU", up ? cpu + "%" : "—", up ? cpu : 0) +
      HL.statCard("Memory", up ? srv.mem + "%" : "—", up ? srv.mem : 0) +
      HL.statCard("Temperature", up ? srv.temp + " °C" : "—", up ? srv.temp : 0) +
      HL.statCard("Uptime", up ? srv.uptime + " days" : "—", up ? 100 : 0);
    $("cpu-bars").innerHTML = history.map((v, i) => {
      const h = (v / 100) * 140;
      return `<rect class="${v > 80 ? "hot" : ""}" x="${i * 20 + 2}" y="${150 - h}" width="16" height="${h}" rx="2"/>`;
    }).join("");
  }

  function vmTable() {
    if (!srv.vms.length) return '<p class="empty">No virtual machines on this server.</p>';
    return HL.table(["Name", "ID", "Memory", "Status", "Action"], srv.vms.map((v) => [
      HL.esc(v.name), v.id, v.mem + " GB", HL.pill(v.running ? "running" : "stopped"),
      `<button type="button" class="btn ghost" data-vm="${v.id}" ${isUp() ? "" : "disabled"}>${v.running ? "Stop" : "Start"}</button>`]));
  }

  function powerButtons() {
    const busy = srv.status === "starting";
    const power = srv.status === "offline"
      ? '<button type="button" class="btn" data-act="start">Start server</button>'
      : `<button type="button" class="btn" data-act="restart" ${busy ? "disabled" : ""}>Restart server</button> ` +
        `<button type="button" class="btn ghost" data-act="shutdown" ${busy ? "disabled" : ""}>Shut down</button>`;
    return power + ' <button type="button" class="btn ghost danger" data-act="remove">Remove server</button>';
  }

  function renderAll() {
    document.title = `${srv.name} - Homelab Dashboard`;
    title.textContent = srv.name;
    sub.textContent = `${srv.ip} · ${srv.type} · SSH port ${srv.port}`;
    document.querySelector(".pagehead .pill").outerHTML = HL.pill(srv.status);
    const activity = HL.load("activity").slice(0, 5)
      .map((a) => `<li>${HL.esc(a.text)}<time>${HL.esc(a.time)}</time></li>`).join("");
    detail.innerHTML =
      '<p><a href="servers.html">&larr; Back to servers</a></p><div class="stats" id="live-stats"></div>' +
      '<div class="cols"><section class="card"><h2>CPU history (live, simulated)</h2>' +
      '<svg viewBox="0 0 600 160" width="100%" role="img" aria-label="CPU usage bar graph"><path d="M0 40H600M0 80H600M0 120H600" style="stroke:var(--line)"/><g id="cpu-bars" class="cpu-bars"></g></svg></section>' +
      `<section class="card"><h2>Activity</h2><ul class="log">${activity}</ul></section></div>` +
      `<section class="card"><h2>Virtual machines</h2><div class="scroll">${vmTable()}</div></section>` +
      `<p class="row actions">${powerButtons()}</p>`;
    liveStats();
    if (focusSelector) { detail.querySelector(focusSelector)?.focus(); focusSelector = null; }
  }

  // Simulated boot: status shows "Starting…" for two seconds, then the server is online
  function boot(logText) {
    srv.status = "starting";
    HL.save("servers", servers);
    renderAll();
    setTimeout(() => {
      srv.status = "online";
      srv.uptime = 0;
      srv.cpu = HL.rand(5, 30);
      history = history.map(() => srv.cpu);
      HL.save("servers", servers);
      HL.logActivity(logText);
      HL.toast(`${srv.name} is online`);
      renderAll();
    }, 2000);
  }

  detail.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-act], button[data-vm]");
    if (!btn) return;

    if (btn.dataset.vm) {                                  // toggle a virtual machine
      const v = srv.vms.find((x) => String(x.id) === btn.dataset.vm);
      v.running = !v.running;
      HL.save("servers", servers);
      HL.logActivity(`${v.running ? "Started" : "Stopped"} VM ${v.name}`);
      HL.toast(`${v.name} ${v.running ? "started" : "stopped"}`);
      focusSelector = `[data-vm="${v.id}"]`;
      renderAll();
      return;
    }

    const act = btn.dataset.act;
    focusSelector = `[data-act="${act}"]`;
    if (act === "start") { boot(`Started ${srv.name}`); return; }
    if (act === "restart" && await HL.confirm(`Restart ${srv.name}?`, "Running services will be interrupted.", "Restart")) {
      boot(`Restarted ${srv.name}`);
    } else if (act === "shutdown" && await HL.confirm(`Shut down ${srv.name}?`, "The server will go offline.", "Shut down")) {
      srv.status = "offline";
      srv.vms.forEach((v) => { v.running = false; });
      history = history.map(() => 0);
      HL.save("servers", servers);
      HL.logActivity(`Shut down ${srv.name}`);
      HL.toast(`${srv.name} is offline`, "error");
      renderAll();
    } else if (act === "remove" && await HL.confirm(`Remove ${srv.name}?`, "It will be deleted from your dashboard.", "Remove")) {
      servers.splice(servers.indexOf(srv), 1);
      HL.save("servers", servers);
      HL.logActivity(`Removed server ${srv.name}`);
      HL.toast(`${srv.name} removed`);
      setTimeout(() => { location.href = "servers.html"; }, 700);
    }
  });

  // Live CPU graph only moves while the server is up
  timer = setInterval(() => {
    if (!isUp()) return;
    history.push(HL.clamp(history[POINTS - 1] + (Math.random() - 0.5) * 20, 3, 95));
    history.shift();
    liveStats();
  }, HL.load("settings").refresh || 1000);

  renderAll();
})();
