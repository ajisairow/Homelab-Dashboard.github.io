/* common.js - shared helpers and the simulated data store. Loaded on every page.
   All data lives in localStorage (key prefix "hl:"), so nothing leaves the browser. */
"use strict";

const HL = (() => {
  const PREFIX = "hl:";
  const cache = {};

  /* ---------- seed data (first visit, or after a reset) ---------- */
  const vm = (id, name, mem, running) => ({ id, name, mem, running });
  const server = (name, ip, type, status, cpu, mem, temp, uptime, conn, speed, vms = []) =>
    ({ id: name, name, ip, type, port: 22, status, cpu, mem, temp, uptime, conn, speed, vms });
  const SEED = {
    servers: [
      server("proxmox-01", "192.168.1.10", "Proxmox host", "online", 31, 64, 54, 47, "Ethernet", "2.5 Gbps",
        [vm(101, "media-vm", 8, true), vm(102, "home-assistant", 4, true), vm(104, "test-lab", 2, false)]),
      server("nas-main", "192.168.1.20", "NAS", "warning", 12, 38, 61, 112, "Ethernet", "1 Gbps"),
      server("pi-hole", "192.168.1.2", "Raspberry Pi", "online", 6, 22, 48, 90, "Ethernet", "1 Gbps"),
      server("backup-pi", "192.168.1.31", "Raspberry Pi", "offline", 0, 0, 0, 0, "Wi-Fi", "Offline")
    ],
    containers: [
      { name: "plex", image: "plexinc/pms-docker", cpu: 8, state: "running" },
      { name: "homeassistant", image: "home-assistant:stable", cpu: 3, state: "running" },
      { name: "grafana", image: "grafana/grafana", cpu: 0, state: "stopped" }
    ],
    services: [
      ["Plex", "Media", "192.168.1.10:32400", "online"], ["Jellyfin", "Media", "192.168.1.10:8096", "online"],
      ["Pi-hole", "Network", "192.168.1.2/admin", "online"], ["WireGuard", "Network", "192.168.1.2:51820", "online"],
      ["Home Assistant", "Automation", "192.168.1.12:8123", "online"], ["Node-RED", "Automation", "192.168.1.12:1880", "online"],
      ["Proxmox", "Network", "192.168.1.10:8006", "online"], ["Grafana", "Automation", "192.168.1.10:3000", "offline"]
    ].map(([name, category, address, status]) => ({ name, category, address, status })),
    activity: [
      { text: "Backup finished", time: "Today, 3:00 AM" },
      { text: "Plex updated to 1.41", time: "Yesterday, 9:12 PM" },
      { text: "NAS disk temperature high", time: "2 days ago" }
    ],
    settings: { emailOffline: true, storageWarn: true, autoUpdate: false, theme: "auto", refresh: 1000 }
  };

  /* ---------- storage ---------- */
  function save(name, value) {
    cache[name] = value;
    try { localStorage.setItem(PREFIX + name, JSON.stringify(value)); } catch (err) { /* storage blocked: keep in memory */ }
  }
  function load(name) {
    if (name in cache) return cache[name];
    try {
      const raw = localStorage.getItem(PREFIX + name);
      if (raw) { cache[name] = JSON.parse(raw); return cache[name]; }
    } catch (err) { /* fall through to seed */ }
    save(name, structuredClone(SEED[name]));
    return cache[name];
  }
  function resetAll() {
    try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch (err) { /* ignore */ }
    Object.keys(cache).forEach((k) => delete cache[k]);
  }

  /* ---------- small utilities ---------- */
  const RE = {
    ip: /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/,
    name: /^[a-z0-9][a-z0-9-]{1,23}$/i,
    user: /^[a-z0-9_.-]{3,20}$/i
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const rand = (lo, hi) => Math.floor(lo + Math.random() * (hi - lo + 1));

  const STATUS = {
    online: ["Online", ""], running: ["Running", ""], warning: ["Warning", "warn"], offline: ["Offline", "bad"],
    stopped: ["Stopped", "bad"], starting: ["Starting…", "warn"], restarting: ["Restarting…", "warn"]
  };
  const pill = (s) => { const [text, cls] = STATUS[s] || [s, ""]; return `<span class="pill ${cls}">${text}</span>`; };

  const table = (headers, rows) =>
    `<table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>` +
    rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") + "</tbody></table>";

  const statCard = (label, value, pct) =>
    `<div class="stat"><span>${label}</span><strong>${value}</strong><div class="bar"><span style="width:${clamp(pct, 0, 100)}%"></span></div></div>`;

  function logActivity(text) {
    const list = load("activity");
    list.unshift({ text, time: "Today, " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) });
    save("activity", list.slice(0, 8));
  }

  /* Header status pill, shared by the dashboard and network pages */
  function overallPill(list) {
    const el = document.querySelector(".pagehead .pill");
    if (!el) return;
    const off = list.filter((s) => s.status === "offline").length;
    const warn = list.filter((s) => s.status === "warning").length;
    const n = off + warn;
    el.className = "pill" + (off ? " bad" : warn ? " warn" : "");
    el.textContent = n ? `${n} device${n > 1 ? "s" : ""} need${n > 1 ? "" : "s"} attention` : "All systems online";
  }

  /* ---------- in-page feedback: toasts and dialogs ---------- */
  function toast(message, kind = "ok") {
    let box = document.getElementById("toasts");
    if (!box) {
      box = document.createElement("div");
      box.id = "toasts";
      box.setAttribute("role", "status");
      box.setAttribute("aria-live", "polite");
      document.body.append(box);
    }
    const t = document.createElement("p");
    t.className = "toast " + kind;
    t.textContent = message;
    box.append(t);
    setTimeout(() => t.remove(), 3500);
  }

  function dialog(title, bodyHtml, buttons = [{ label: "Close", value: true }]) {
    return new Promise((resolve) => {
      const d = document.createElement("dialog");
      d.className = "dlg";
      d.setAttribute("aria-label", title);
      d.innerHTML = `<h2>${esc(title)}</h2><div>${bodyHtml}</div><div class="row">` +
        buttons.map((b, i) => `<button type="button" class="btn ${b.style || ""}" data-i="${i}">${esc(b.label)}</button>`).join("") + "</div>";
      let result = null;
      d.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-i]");
        if (b) { result = buttons[b.dataset.i].value; d.close(); }
      });
      d.addEventListener("close", () => { d.remove(); resolve(result); });
      document.body.append(d);
      d.showModal();
    });
  }
  const confirm = (title, message, okLabel = "Confirm") =>
    dialog(title, `<p>${esc(message)}</p>`, [{ label: "Cancel", value: false, style: "ghost" }, { label: okLabel, value: true }]);

  /* ---------- form validation messages ---------- */
  function clearError(input) {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
    document.getElementById(input.id + "-err")?.remove();
  }
  function setError(input, message) {
    clearError(input);
    const p = document.createElement("p");
    p.className = "err";
    p.id = input.id + "-err";
    p.setAttribute("role", "alert");
    p.textContent = message;
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", p.id);
    input.insertAdjacentElement("afterend", p);
  }

  /* ---------- service tiles (used on the dashboard and the services page) ---------- */
  const LOG_MESSAGES = ["Health check passed", "Connection accepted from 192.168.1.50", "Cache refreshed",
    "Scheduled task completed", "Configuration reloaded", "Disk usage at 72%", "Update check: up to date"];
  function logLines(svc) {
    return Array.from({ length: 8 }, (_, i) => {
      const time = new Date(Date.now() - (7 - i) * 61000).toLocaleTimeString();
      const down = svc.status === "offline" && i > 4;
      return `${time}  ${svc.name}: ${down ? "No response from service" : LOG_MESSAGES[(i * 3 + svc.name.length) % LOG_MESSAGES.length]}`;
    }).join("\n");
  }

  function tiles(list) {
    if (!list.length) return '<p class="empty">No services match your search.</p>';
    return '<div class="grid">' + list.map((s) =>
      `<article class="tile"><h3>${esc(s.name)}</h3><p class="sub">${esc(s.category)} · <span class="mono">${esc(s.address)}</span></p>` +
      `<p>${pill(s.status)}</p><p><button type="button" class="btn" data-act="open" data-name="${esc(s.name)}" ${s.status === "starting" ? "disabled" : ""}>Open service</button> ` +
      `<button type="button" class="btn ghost" data-act="logs" data-name="${esc(s.name)}">View logs</button></p></article>`).join("") + "</div>";
  }

  /* Renders tiles into `root`, wires the buttons, and returns a redraw function */
  function mountTiles(root, getList) {
    const services = load("services");
    let keep = null;
    const draw = () => {
      root.innerHTML = tiles(getList());
      if (keep) { root.querySelector(keep)?.focus(); keep = null; }
    };
    root.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-act]");
      const svc = btn && services.find((s) => s.name === btn.dataset.name);
      if (!svc) return;
      keep = `[data-act="${btn.dataset.act}"][data-name="${CSS.escape(svc.name)}"]`;
      if (btn.dataset.act === "logs") {
        await dialog(`${svc.name} logs`, `<pre class="log-out">${esc(logLines(svc))}</pre><p class="sub">Simulated log output.</p>`);
      } else if (svc.status === "offline") {
        if (await confirm(`${svc.name} is offline`, "Start this service now?", "Start service")) {
          svc.status = "starting";
          save("services", services);
          setTimeout(() => {
            svc.status = "online";
            save("services", services);
            logActivity(`${svc.name} started`);
            toast(`${svc.name} is now online`);
            draw();
          }, 1500);
        }
      } else if (await dialog(`Open ${svc.name}`,
        `<p>Address: <span class="mono">${esc(svc.address)}</span></p><p class="sub">Opening services is simulated in this demo.</p>`,
        [{ label: "Cancel", value: false, style: "ghost" }, { label: "Launch", value: true }])) {
        toast(`Opening ${svc.name} (simulated)`);
      }
      draw();
    });
    draw();
    return draw;
  }

  /* ---------- theme + page setup ---------- */
  function applyTheme() {
    const theme = load("settings").theme;
    if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
  }

  /* A page can be closed mid-action, so settle any half-finished states */
  function settle() {
    load("servers").forEach((s) => { if (s.status === "starting") s.status = "online"; });
    load("services").forEach((s) => { if (s.status === "starting") s.status = "online"; });
    load("containers").forEach((c) => { if (c.state === "starting" || c.state === "restarting") c.state = "running"; });
  }

  settle();
  applyTheme();
  document.querySelector("footer p")?.append(" · Simulated data and actions");

  return { RE, load, save, resetAll, esc, clamp, rand, pill, table, statCard, logActivity, overallPill,
    toast, dialog, confirm, setError, clearError, tiles, mountTiles, applyTheme };
})();
