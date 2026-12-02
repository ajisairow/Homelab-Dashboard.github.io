/* login.js - sign-in form (simulated: nothing is sent anywhere) */
"use strict";
(() => {
  const form = document.getElementById("login-form");
  const user = form.elements.username;
  const pass = form.elements.password;

  // Show or hide the password
  document.getElementById("showpw").addEventListener("change", (e) => {
    pass.type = e.target.checked ? "text" : "password";
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    [user, pass].forEach(HL.clearError);
    let first = null;
    if (!HL.RE.user.test(user.value.trim())) {
      HL.setError(user, "Use 3-20 letters, numbers, dots, dashes or underscores.");
      first = user;
    }
    if (pass.value.length < 6) {
      HL.setError(pass, "Password must be at least 6 characters.");
      first = first || pass;
    }
    if (first) { first.focus(); return; }
    HL.toast(`Signed in as ${user.value.trim()} (simulated). Redirecting…`);
    setTimeout(() => { location.href = "dashboard.html"; }, 700);
  });
})();
