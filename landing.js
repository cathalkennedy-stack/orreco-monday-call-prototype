/* The Monday Call — landing page behaviour.
   Loaded with `defer` AND wrapped in DOMContentLoaded so every later section exists before we query it. */
(function () {
  "use strict";

  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  ready(function () {
    initGifToggle();
    initForm();
  });

  /* ---------- Offer GIF: pause/play + prefers-reduced-motion ---------- */
  function initGifToggle() {
    var img = document.getElementById("offer-gif");
    var src = document.getElementById("gif-source");
    var btn = document.getElementById("gif-toggle");
    var label = document.getElementById("gif-label");
    var icon = document.getElementById("gif-icon");
    if (!img || !btn) return;

    var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    // IBM Carbon: pause--filled and play--filled (32px viewBox)
    var PAUSE_ICON = '<path d="M12,6H10A2,2,0,0,0,8,8V24a2,2,0,0,0,2,2h2a2,2,0,0,0,2-2V8a2,2,0,0,0-2-2Z"/><path d="M22,6H20a2,2,0,0,0-2,2V24a2,2,0,0,0,2,2h2a2,2,0,0,0,2-2V8a2,2,0,0,0-2-2Z"/>';
    var PLAY_ICON = '<path d="M16,2A14,14,0,1,0,30,16,14,14,0,0,0,16,2Zm7.4473,14.8945-12,6A1,1,0,0,1,10,22V10a1,1,0,0,1,1.4473-.8945l12,6a1,1,0,0,1,0,1.789Z"/>';

    function setPaused(paused) {
      // A GIF cannot be paused, so "paused" shows the fully-resolved static frame instead.
      var file = paused ? img.dataset.poster : img.dataset.gif;
      if (src) src.srcset = file; // the <picture> source would otherwise override an explicit "Play"
      img.src = file;
      btn.setAttribute("aria-pressed", String(paused));
      label.textContent = paused ? "Play animation" : "Pause animation";
      icon.innerHTML = paused ? PLAY_ICON : PAUSE_ICON;
    }

    // Start paused when the OS asks for reduced motion; follow changes to that setting.
    setPaused(mq.matches);
    if (mq.addEventListener) mq.addEventListener("change", function (e) { setPaused(e.matches); });

    btn.addEventListener("click", function () {
      setPaused(btn.getAttribute("aria-pressed") !== "true");
    });
  }

  /* ---------- Lead form: role-segmented, low friction, accessible errors ---------- */
  var PERSONAL = ["gmail.com", "googlemail.com", "hotmail.com", "outlook.com", "live.com", "yahoo.com", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com"];
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function initForm() {
    var form = document.getElementById("lead-form");
    if (!form) return;
    var roleGroup = document.getElementById("role-group");
    var email = document.getElementById("email");
    var club = document.getElementById("club");
    var summary = document.getElementById("error-summary");
    var summaryTitle = document.getElementById("error-summary-title");
    var list = document.getElementById("error-list");
    var btn = document.getElementById("submit-btn");
    var status = document.getElementById("form-status");

    var validators = {
      role: function () {
        return form.querySelector('input[name="role"]:checked') ? "" : "Choose your role so we can tailor the report.";
      },
      email: function () {
        var v = email.value.trim();
        if (!v) return "Enter your work email so we can send the report.";
        if (!EMAIL_RE.test(v)) return "That email doesn't look complete. Check it includes an @ and a domain, e.g. name@club.com.";
        return "";
      },
      club: function () {
        return club.value.trim() ? "" : "Enter your club or organisation.";
      }
    };
    var targets = { role: roleGroup, email: email, club: club };
    var focusTargets = { role: document.getElementById("role-performance"), email: email, club: club };
    var touched = {};

    function show(field, msg) {
      var el = document.getElementById(field + "-error");
      el.querySelector("span").textContent = msg;
      el.classList.toggle("show", !!msg);
      targets[field].setAttribute("aria-invalid", msg ? "true" : "false");
    }

    function warnPersonal() {
      var warn = document.getElementById("email-warn");
      var v = email.value.trim().toLowerCase();
      var domain = v.split("@")[1] || "";
      var isPersonal = EMAIL_RE.test(v) && PERSONAL.indexOf(domain) !== -1;
      warn.querySelector("span").textContent = isPersonal
        ? "This looks like a personal address. A work email helps us match benchmarks to your club. You can still continue."
        : "";
      warn.classList.toggle("show", isPersonal);
    }

    // Validate on blur (after first interaction), not on every keystroke.
    email.addEventListener("blur", function () { touched.email = true; show("email", validators.email()); warnPersonal(); });
    email.addEventListener("input", function () { if (touched.email) show("email", validators.email()); });
    club.addEventListener("blur", function () { touched.club = true; show("club", validators.club()); });
    club.addEventListener("input", function () { if (touched.club) show("club", validators.club()); });
    form.querySelectorAll('input[name="role"]').forEach(function (r) {
      r.addEventListener("change", function () { show("role", ""); });
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var errors = [];
      ["role", "email", "club"].forEach(function (f) {
        var msg = validators[f]();
        show(f, msg);
        if (msg) errors.push({ f: f, msg: msg });
      });
      warnPersonal();

      list.innerHTML = "";
      if (errors.length) {
        summaryTitle.textContent = errors.length === 1
          ? "1 field needs attention before we can send your report."
          : errors.length + " fields need attention before we can send your report.";
        errors.forEach(function (err) {
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.href = "#" + focusTargets[err.f].id;
          a.textContent = err.msg;
          a.addEventListener("click", function (ev) { ev.preventDefault(); focusTargets[err.f].focus(); });
          li.appendChild(a);
          list.appendChild(li);
        });
        summary.classList.add("show");
        summary.focus();
        return;
      }
      summary.classList.remove("show");

      // Prototype: no backend. Keep personal data out of the URL; hand it to the Thank You page via sessionStorage.
      var role = form.querySelector('input[name="role"]:checked').value;
      try {
        sessionStorage.setItem("mc_lead", JSON.stringify({ role: role, email: email.value.trim(), club: club.value.trim() }));
      } catch (err) { /* storage blocked: Thank You page falls back to generic copy */ }

      btn.disabled = true;
      btn.textContent = "Preparing your report…";
      status.textContent = "Preparing your report…";
      setTimeout(function () { window.location.href = "thank-you.html"; }, 700);
    });
  }
})();
