/* The Monday Call — Thank You page behaviour. Deferred + DOMContentLoaded-guarded. */
(function () {
  "use strict";
  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  var ROLE_COPY = {
    performance: {
      who: "Who should join: you and your Head of Medical",
      detail: "Add your nutritionist if you like. With medical in the room, data questions get answered on the call.",
      note: "Bring last weekend's availability numbers. We'll show where the report fits your Monday meeting."
    },
    medical: {
      who: "Who should join: you and your Head of Performance",
      detail: "You hold the data decisions, so we start with your questions.",
      note: "Bring your governance questions. We'll walk through access rules and data retention."
    },
    nutrition: {
      who: "Who should join: you and your Head of Performance",
      detail: "Add your Head of Medical if they'd like to see how access rules work.",
      note: "Ask about our learning resources on iron and recovery for your CPD."
    },
    other: {
      who: "Who should join: your Head of Performance and Head of Medical",
      detail: "They make the Monday call, so the walkthrough is most useful with them in the room.",
      note: "Share the report with your performance or medical lead and invite them to the call."
    }
  };

  ready(function () {
    personalise();
    initPlaceholders();
    initBooking();
    initListen();
    var h1 = document.getElementById("ty-title");
    if (h1) h1.focus({ preventScroll: true }); // announce the confirmation to screen-reader users on arrival
  });

  function personalise() {
    var lead = null;
    try { lead = JSON.parse(sessionStorage.getItem("mc_lead") || "null"); } catch (e) {}
    if (!lead) return;
    if (lead.email) {
      var p = document.getElementById("ty-lead");
      p.textContent = "";
      p.append("We've also sent the link to ");
      var b = document.createElement("strong");
      b.style.color = "var(--text)"; b.style.fontWeight = "500";
      b.textContent = lead.email;
      p.append(b, ". It's yours to keep and share with your manager or board.");
    }
    var c = ROLE_COPY[lead.role];
    if (c) {
      document.getElementById("who-join").textContent = c.who;
      document.getElementById("who-join-detail").textContent = c.detail;
      document.getElementById("role-note").textContent = c.note;
    }
  }

  function initPlaceholders() {
    var note = document.getElementById("proto-note");
    [["open-calc", "In production this opens the Squad Availability Calculator (not built in this prototype)."],
     ["dl-report", "In production this downloads the Benchmark Report PDF (not built in this prototype)."]]
      .forEach(function (pair) {
        var el = document.getElementById(pair[0]);
        if (el) el.addEventListener("click", function (e) { e.preventDefault(); note.textContent = pair[1]; });
      });
  }

  /* Listen: one optional question. Answer is acknowledged in the visitor's own terms,
     then (in production) written to the CRM as a segment property that drives the Day 7 follow-up. */
  var BLOCKER_REPLY = {
    time: "Time it is. Your Day 7 email will show how staff fit the report into a short Monday review.",
    reading: "Reading the data it is. Your Day 7 email will walk through one player's CK and ferritin against their baseline.",
    medical: "Getting medical on board it is. Your Day 7 email will cover how access rules and anonymised data work.",
    players: "Player buy-in it is. Your Day 7 email will cover how staff explain the blood data to players."
  };
  function initListen() {
    var form = document.getElementById("listen-form");
    if (!form) return;
    var err = document.getElementById("listen-error");
    var thanks = document.getElementById("listen-thanks");
    form.querySelectorAll('input[name="blocker"]').forEach(function (r) {
      r.addEventListener("change", function () { err.classList.remove("show"); });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var picked = form.querySelector('input[name="blocker"]:checked');
      if (!picked) {
        err.querySelector("span").textContent = "Pick one option, or skip this. It's optional.";
        err.classList.add("show");
        form.querySelector('input[name="blocker"]').focus();
        return;
      }
      try { sessionStorage.setItem("mc_blocker", picked.value); } catch (x) {}
      form.querySelector("fieldset").hidden = true;
      form.querySelector(".field").hidden = true;
      document.getElementById("listen-btn").hidden = true;
      thanks.textContent = "Thanks. " + BLOCKER_REPLY[picked.value];
      thanks.focus();
    });
  }

  /* Booking: day buttons are a toggle group (aria-pressed); arrow keys move between days as a shortcut.
     Next four weekdays, Tuesday–Thursday heavy (Monday is match review day). */
  function initBooking() {
    var tabs = document.getElementById("day-tabs");
    var grid = document.getElementById("time-grid");
    var legend = document.getElementById("time-legend");
    var err = document.getElementById("slot-error");
    var btn = document.getElementById("book-btn");
    var formBox = document.getElementById("booking-form");
    var booked = document.getElementById("booked");
    var detail = document.getElementById("booked-detail");
    if (!tabs) return;

    var TIMES = ["09:30", "11:00", "13:30", "15:00", "16:30", "18:00"];
    var days = [];
    var d = new Date(); d.setHours(12, 0, 0, 0);
    while (days.length < 4) {
      d.setDate(d.getDate() + 1);
      var wd = d.getDay();
      if (wd !== 0 && wd !== 6 && wd !== 1) days.push(new Date(d)); // skip weekends (match days) and Monday (review day)
    }
    var fmtTab = { weekday: "short", day: "numeric", month: "short" };
    var fmtLong = { weekday: "long", day: "numeric", month: "long" };
    var active = 0, chosen = null;

    days.forEach(function (day, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.id = "day-" + i;
      b.textContent = day.toLocaleDateString("en-GB", fmtTab);
      b.addEventListener("click", function () { select(i, true); });
      b.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          var n = (i + (e.key === "ArrowRight" ? 1 : days.length - 1)) % days.length;
          select(n, true); document.getElementById("day-" + n).focus();
        }
      });
      tabs.appendChild(b);
    });

    function select(i) {
      active = i; chosen = null;
      Array.prototype.forEach.call(tabs.children, function (t, j) {
        t.setAttribute("aria-pressed", String(j === i));
      });
      legend.textContent = "Available times on " + days[i].toLocaleDateString("en-GB", fmtLong);
      grid.innerHTML = "";
      TIMES.forEach(function (t, k) {
        if ((i + k) % 4 === 3) return; // some slots taken, so the picker looks real
        var lab = document.createElement("label"); lab.className = "opt";
        var inp = document.createElement("input"); inp.type = "radio"; inp.name = "slot"; inp.value = t;
        inp.addEventListener("change", function () { chosen = t; err.classList.remove("show"); });
        var sp = document.createElement("span"); sp.style.justifyContent = "center"; sp.textContent = t;
        lab.append(inp, sp); grid.appendChild(lab);
      });
    }
    select(0);

    btn.addEventListener("click", function () {
      if (!chosen) {
        err.querySelector("span").textContent = "Choose a time to book your walkthrough.";
        err.classList.add("show");
        var first = grid.querySelector("input"); if (first) first.focus();
        return;
      }
      detail.textContent = days[active].toLocaleDateString("en-GB", fmtLong) + " at " + chosen + " (UK time), 30 minutes, with an Orreco sports scientist.";
      formBox.hidden = true;
      booked.classList.add("show");
      booked.focus();
    });
    document.getElementById("change-slot").addEventListener("click", function () {
      booked.classList.remove("show");
      formBox.hidden = false;
      select(active);
      document.getElementById("day-" + active).focus();
    });
  }
})();
