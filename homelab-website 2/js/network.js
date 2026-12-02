/* network.js - topology drawn from your servers, device table, and a simulated ping tool */
"use strict";
(() => {
  const servers = HL.load("servers");
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function topology() {
    const n = servers.length;
    if (!n) return '<p class="empty">No devices to draw yet.</p>';
    const width = Math.min(110, 600 / n - 10);
    const xs = servers.map((_, i) => ((i + 0.5) * 600) / n);
    const lines = xs.map((x) => `M300 45V95H${x}V135`).join("");
    const boxes = servers.map((s, i) => {
      const color = s.status === "offline" ? "bad" : s.status === "warning" ? "warn" : "acc";
      return `<rect x="${xs[i] - width / 2}" y="135" width="${width}" height="30" rx="8" fill="none" style="stroke:var(--${color})" stroke-width="2"/>` +
        `<text x="${xs[i]}" y="155" text-anchor="middle" font-size="12" style="fill:var(--text)">${HL.esc(s.name)}</text>`;
    }).join("");
    return `<svg viewBox="0 0 600 190" width="100%" role="img" aria-label="Network topology: router connected to ${n} devices">` +
      `<path d="${lines}" fill="none" style="stroke:var(--line)" stroke-width="2"/>` +
      '<rect x="250" y="15" width="100" height="30" rx="8" fill="none" style="stroke:var(--acc)" stroke-width="2"/>' +
      `<text x="300" y="35" text-anchor="middle" font-size="13" style="fill:var(--text)">Router</text>${boxes}</svg>`;
  }

  $("topology").innerHTML = topology();
  $("net-devices").innerHTML = servers.length
    ? HL.table(["Device", "IP address", "Connection", "Speed"], servers.map((s) =>
      [HL.esc(s.name), `<span class="mono">${HL.esc(s.ip)}</span>`, HL.esc(s.conn || "Ethernet"), s.status === "offline" ? "Offline" : HL.esc(s.speed || "1 Gbps")]))
    : '<p class="empty">No devices connected.</p>';
  HL.overallPill(servers);

  // Simulated ping: known online hosts reply, known offline hosts time out, unknown hosts are unreachable
  const form = $("ping-form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const target = $("target");
    HL.clearError(target);
    const ip = target.value.trim();
    if (!HL.RE.ip.test(ip)) {
      HL.setError(target, "Enter a valid IPv4 address, for example 192.168.1.10.");
      target.focus();
      return;
    }
    const button = $("ping-btn");
    const out = $("ping-out");
    const host = servers.find((s) => s.ip === ip);
    const times = [];
    button.disabled = true;
    out.textContent = `Pinging ${ip} (simulated)…\n`;
    for (let i = 0; i < 4; i++) {
      await sleep(500);
      if (host && host.status !== "offline") {
        const ms = HL.rand(1, 9);
        times.push(ms);
        out.textContent += `Reply from ${ip}: time=${ms} ms\n`;
      } else {
        out.textContent += host ? "Request timed out.\n" : "Destination host unreachable.\n";
      }
    }
    const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
    out.textContent += `\n${times.length} of 4 replies` + (times.length ? `, average ${avg} ms` : "");
    button.disabled = false;
  });
})();
