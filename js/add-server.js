/* add-server.js - validates the form, runs a simulated connection test, saves the server */
"use strict";
(() => {
  const servers = HL.load("servers");
  const form = document.getElementById("add-form");
  const f = { name: form.elements.name, ip: form.elements.ip, type: form.elements.type, port: form.elements.port };
  const submit = document.getElementById("save-btn");
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Clear a field error as soon as the visitor edits it
  [f.name, f.ip, f.port].forEach((input) => input.addEventListener("input", () => HL.clearError(input)));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    [f.name, f.ip, f.port].forEach(HL.clearError);
    const name = f.name.value.trim();
    const ip = f.ip.value.trim();
    const port = f.port.value.trim();
    let first = null;
    const fail = (input, message) => { HL.setError(input, message); first = first || input; };

    if (!HL.RE.name.test(name)) fail(f.name, "Use 2-24 letters, numbers or dashes, starting with a letter or number.");
    else if (servers.some((s) => s.name.toLowerCase() === name.toLowerCase())) fail(f.name, "A server with this name already exists.");

    if (!HL.RE.ip.test(ip)) fail(f.ip, "Enter a valid IPv4 address, for example 192.168.1.40.");
    else if (servers.some((s) => s.ip === ip)) fail(f.ip, "That IP address is already in use.");

    if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) fail(f.port, "Port must be a whole number from 1 to 65535.");

    if (first) { first.focus(); HL.toast("Please fix the highlighted fields.", "error"); return; }

    submit.disabled = true;
    submit.textContent = "Testing connection (simulated)…";
    await sleep(1200);

    servers.push({
      id: name, name, ip, type: f.type.value, port: Number(port), status: "online",
      cpu: HL.rand(5, 25), mem: HL.rand(20, 50), temp: HL.rand(40, 55), uptime: 0,
      conn: "Ethernet", speed: "1 Gbps", vms: []
    });
    HL.save("servers", servers);
    HL.logActivity(`Added server ${name}`);
    HL.toast(`${name} added and online (simulated)`);
    setTimeout(() => { location.href = "servers.html"; }, 800);
  });
})();
