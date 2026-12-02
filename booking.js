
$(function () {
  "use strict";

  var BOOKINGS_KEY = "kora_bookings";
  var DRAFT_KEY = "kora_booking_draft";
  var $form = $("#booking-form");

  function todayISO() {
    var d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }
  $("#date").attr("min", todayISO());

  var validators = {
    name: function (v) {
      if (!v) return "Please enter your full name.";
      if (!/^[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ\s'\-]{1,59}$/.test(v)) return "Use letters only (2–60 characters).";
      return "";
    },
    email: function (v) {
      if (!v) return "Please enter your email address.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "Enter a valid email, e.g. name@example.com.";
      return "";
    },
    phone: function (v) {
      if (!v) return "Please enter a phone number.";
      var digits = v.replace(/[\s\-()]/g, "");
      if (!/^\+?\d{10,14}$/.test(digits)) return "Enter 10–14 digits, e.g. 07123 456789.";
      return "";
    },
    date: function (v) {
      if (!v) return "Please choose a date.";
      if (v < todayISO()) return "The date cannot be in the past.";
      return "";
    },
    time: function (v) {
      if (!v) return "Please choose a time.";
      if (v < "08:00" || v > "20:30") return "We take bookings between 08:00 and 20:30.";
      var chosen = $("#date").val();
      if (chosen === todayISO()) {
        var now = new Date();
        var hhmm = ("0" + now.getHours()).slice(-2) + ":" + ("0" + now.getMinutes()).slice(-2);
        if (v <= hhmm) return "That time has already passed today.";
      }
      return "";
    },
    guests: function (v) {
      var n = parseInt(v, 10);
      if (!v) return "Please enter the number of guests.";
      if (isNaN(n) || n < 1 || n > 12) return "Guests must be between 1 and 12.";
      return "";
    },
    occasion: function (v) {
      return v ? "" : "Please select an option.";
    },
    message: function (v) {
      return v.length > 300 ? "Please keep notes under 300 characters." : "";
    },
    consent: function () {
      return $("#consent").is(":checked") ? "" : "You must agree before booking.";
    }
  };

  function validateField(id) {
    var $input = $("#" + id);
    var $field = $input.closest(".field");
    var value = $.trim($input.val() || "");
    var msg = validators[id](value);
    $field.toggleClass("invalid", !!msg).toggleClass("valid", !msg && !!value);
    $("#" + id + "-error").text(msg);
    $input.attr("aria-invalid", !!msg);
    return !msg;
  }

  var fieldIds = Object.keys(validators);

  $.each(fieldIds, function (_, id) {
    $("#" + id).on("blur change", function () { validateField(id); });
    $("#" + id).on("input", function () {
      if ($(this).closest(".field").hasClass("invalid")) validateField(id);
    });
  });
  $("#date").on("change", function () { if ($("#time").val()) validateField("time"); });

  $("#message").on("input", function () {
    var len = $(this).val().length;
    $("#char-count").text(len + "/300");
  });

  function saveDraft() {
    var draft = {};
    $.each(fieldIds, function (_, id) {
      draft[id] = id === "consent" ? $("#consent").is(":checked") : $("#" + id).val();
    });
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) {  }
  }
  function restoreDraft() {
    var draft;
    try { draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY)); } catch (e) { draft = null; }
    if (!draft) return;
    $.each(draft, function (id, val) {
      if (id === "consent") $("#consent").prop("checked", !!val);
      else $("#" + id).val(val);
    });
    $("#char-count").text($("#message").val().length + "/300");
    $("#draft-note").prop("hidden", false);
  }
  $form.on("input change", saveDraft);
  restoreDraft();

  function getBookings() {
    try { return JSON.parse(localStorage.getItem(BOOKINGS_KEY)) || []; }
    catch (e) { return []; }
  }
  function setBookings(list) {
    try { localStorage.setItem(BOOKINGS_KEY, JSON.stringify(list)); return true; }
    catch (e) { return false; }
  }

  function escapeText(s) { return $("<div>").text(s).html(); }

  function renderBookings() {
    var list = getBookings();
    var $body = $("#bookings-body").empty();
    $("#bookings-section").prop("hidden", list.length === 0);
    $.each(list, function (_, b) {
      $body.append(
        "<tr>" +
          "<td>" + escapeText(b.name) + "</td>" +
          "<td>" + escapeText(b.date) + " at " + escapeText(b.time) + "</td>" +
          "<td>" + escapeText(String(b.guests)) + "</td>" +
          "<td>" + escapeText(b.occasion) + "</td>" +
          '<td><button type="button" class="btn btn-outline btn-small cancel-btn" data-ref="' + escapeText(b.ref) + '">Cancel</button></td>' +
        "</tr>"
      );
    });
  }

  $("#bookings-body").on("click", ".cancel-btn", function () {
    var ref = $(this).data("ref");
    if (!window.confirm("Cancel booking " + ref + "?")) return;
    setBookings(getBookings().filter(function (b) { return b.ref !== ref; }));
    renderBookings();
    $("#form-status").text("Booking " + ref + " cancelled.");
  });

  $("#clear-all").on("click", function () {
    if (window.confirm("Remove all saved bookings from this device?")) {
      setBookings([]);
      renderBookings();
    }
  });

  $form.on("submit", function (e) {
    e.preventDefault();
    $("#success-box").prop("hidden", true);

    var allValid = true;
    var firstInvalid = null;
    $.each(fieldIds, function (_, id) {
      if (!validateField(id)) {
        allValid = false;
        if (!firstInvalid) firstInvalid = id;
      }
    });

    if (!allValid) {
      $("#error-box").prop("hidden", false)
        .text("Please fix the highlighted fields and try again.");
      $("#" + firstInvalid).trigger("focus");
      return;
    }
    $("#error-box").prop("hidden", true);

    var booking = {
      ref: "KC-" + Date.now().toString(36).toUpperCase(),
      name: $.trim($("#name").val()),
      email: $.trim($("#email").val()),
      phone: $.trim($("#phone").val()),
      date: $("#date").val(),
      time: $("#time").val(),
      guests: parseInt($("#guests").val(), 10),
      occasion: $("#occasion").val(),
      message: $.trim($("#message").val()),
      created: new Date().toISOString()
    };

    var list = getBookings();
    list.push(booking);
    if (!setBookings(list)) {
      $("#error-box").prop("hidden", false)
        .text("Sorry, we couldn't save your booking in this browser (storage is blocked).");
      return;
    }

    try { sessionStorage.removeItem(DRAFT_KEY); } catch (err) {  }
    $form[0].reset();
    $(".field").removeClass("valid invalid");
    $(".error-msg").text("");
    $("#char-count").text("0/300");
    $("#draft-note").prop("hidden", true);

    $("#success-box")
      .prop("hidden", false)
      .html("<strong>Thank you, " + escapeText(booking.name) + "!</strong> Your table for " +
        booking.guests + " on " + escapeText(booking.date) + " at " + escapeText(booking.time) +
        " is requested. Reference: <strong>" + escapeText(booking.ref) + "</strong>.")
      .attr("tabindex", "-1").trigger("focus");

    renderBookings();
    renderSlots();
    if (window.Kora) window.Kora.toast("Table requested for " + booking.guests + " · ref " + booking.ref, "🪑");
  });

  $form.on("reset", function () {
    setTimeout(function () {
      $(".field").removeClass("valid invalid");
      $(".error-msg").text("");
      $("#char-count").text("0/300");
      try { sessionStorage.removeItem(DRAFT_KEY); } catch (e) {  }
      if (typeof renderSlots === "function") renderSlots();
    }, 0);
  });

  var SLOTS = ["08:30", "10:00", "11:30", "13:00", "14:30", "16:00", "17:30", "19:00", "20:00"];
  function renderSlots() {
    var $s = $("#slots").empty(), chosen = $("#time").val(), isToday = $("#date").val() === todayISO(), now = new Date();
    var hhmm = ("0" + now.getHours()).slice(-2) + ":" + ("0" + now.getMinutes()).slice(-2);
    $.each(SLOTS, function (_, t) {
      var past = isToday && t <= hhmm;
      $s.append($('<button type="button" class="slot"></button>').text(t).attr({ "data-t": t, "aria-pressed": chosen === t }).prop("disabled", past));
    });
  }
  $("#slots").on("click", ".slot", function () {
    $("#time").val($(this).data("t")).trigger("change"); saveDraft(); renderSlots();
  });
  $("#date, #time").on("change", renderSlots);
  renderSlots();

  $(".stepper button").on("click", function () {
    var n = parseInt($("#guests").val(), 10) || 1;
    n += $(this).data("step") === "up" ? 1 : -1;
    $("#guests").val(Math.min(12, Math.max(1, n))).trigger("change"); saveDraft();
  });

  renderBookings();
});
