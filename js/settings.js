/* settings.js - loads, previews and saves preferences; can reset the demo data */
"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const settings = HL.load("settings");
  const toggles = { n1: "emailOffline", n2: "storageWarn", n3: "autoUpdate" };

  // Fill the form from saved settings
  Object.entries(toggles).forEach(([id, key]) => { $(id).checked = Boolean(settings[key]); });
  $("th").value = settings.theme;
  $("rf").value = String(settings.refresh);

  // Preview the theme straight away (it is only saved when the form is submitted)
  $("th").addEventListener("change", () => {
    const t = $("th").value;
    if (t === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  });

  $("settings-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const refresh = Number($("rf").value);
    if (![1000, 5000, 30000].includes(refresh)) { HL.setError($("rf"), "Choose one of the listed refresh rates."); return; }
    HL.clearError($("rf"));
    Object.entries(toggles).forEach(([id, key]) => { settings[key] = $(id).checked; });
    settings.theme = $("th").value;
    settings.refresh = refresh;
    HL.save("settings", settings);
    HL.toast("Settings saved");
  });

  $("reset-data").addEventListener("click", async () => {
    if (await HL.confirm("Reset demo data?", "Servers, services, activity and settings return to their defaults.", "Reset")) {
      HL.resetAll();
      location.reload();
    }
  });
})();
