
window.Kora = window.Kora || {};
$(function () {
  "use strict";
  var K = window.Kora;

  function store(key, val) {
    try { if (val === undefined) { return JSON.parse(localStorage.getItem(key)); } localStorage.setItem(key, JSON.stringify(val)); } catch (e) {  }
    return null;
  }
  K.store = store;
  K.money = function (n) { return "£" + n.toFixed(2); };

  function applyTheme(theme) {
    if (theme === "dark") { $("html").attr("data-theme", "dark"); } else { $("html").removeAttr("data-theme"); }
    $("#theme-toggle").attr("aria-pressed", theme === "dark").html(theme === "dark" ? "☀️<span class='theme-label'> Light</span>" : "🌙<span class='theme-label'> Dark</span>");
  }
  var saved = store("kora_theme") || (window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  applyTheme(saved);
  $("#theme-toggle").on("click", function () {
    var next = $("html").attr("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next); store("kora_theme", next);
  });

  $("#nav-toggle").on("click", function () {
    var open = $("#site-nav").toggleClass("open").hasClass("open");
    $(this).attr("aria-expanded", open);
  });

  if (store("kora_promo_closed")) { $("#promo").prop("hidden", true); }
  $("#promo-close").on("click", function () { $("#promo").prop("hidden", true); store("kora_promo_closed", true); });

  var $tw = $('<div class="toast-wrap" role="status" aria-live="polite"></div>').appendTo("body");
  K.toast = function (msg, icon) {
    var $t = $('<div class="toast"></div>').append($("<span aria-hidden='true'></span>").text(icon || "✓")).append($("<span></span>").text(msg)).appendTo($tw);
    setTimeout(function () { $t.addClass("out"); setTimeout(function () { $t.remove(); }, 320); }, 2600);
  };

  var $rev = $(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { $(e.target).addClass("visible"); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    $rev.each(function () { io.observe(this); });
  } else { $rev.addClass("visible"); }

  var $top = $('<button class="to-top" type="button" aria-label="Back to top">↑</button>').appendTo("body");
  $top.on("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
  $(window).on("scroll", function () { $top.toggleClass("show", $(window).scrollTop() > 600); });

  var $rows = $("#hours-table tbody tr");
  if ($rows.length) { $rows.filter('[data-day="' + new Date().getDay() + '"]').addClass("today"); }
  function updateStatus() {
    var $pill = $("#open-status"); if (!$pill.length) return;
    var now = new Date(), day = now.getDay();
    var hrs = { 0: [9, 17], 1: [8, 18], 2: [8, 18], 3: [8, 18], 4: [8, 21], 5: [8, 21], 6: [9, 21] }[day];
    var h = now.getHours() + now.getMinutes() / 60;
    var open = h >= hrs[0] && h < hrs[1];
    var txt;
    if (open) {
      var mins = Math.round((hrs[1] - h) * 60);
      txt = "Open now · closes in " + (mins >= 60 ? Math.floor(mins / 60) + "h " + (mins % 60) + "m" : mins + " min");
    } else {
      txt = h < hrs[0] ? "Closed · opens today at " + hrs[0] + ":00" : "Closed · opens tomorrow";
    }
    $pill.removeClass("open closed").addClass(open ? "open" : "closed").find(".status-text").text(txt);
  }
  updateStatus(); setInterval(updateStatus, 60000);
  $("#year").text(new Date().getFullYear());

  var CART_KEY = "kora_cart";
  var cart = store(CART_KEY) || [];
  var FREE_AT = 10;
  var drawerHTML =
    '<div class="overlay" id="overlay"></div>' +
    '<aside class="drawer" id="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title" aria-hidden="true">' +
      '<div class="drawer-head"><h2 id="cart-title">Your order</h2><button class="icon-btn" id="cart-close" type="button" aria-label="Close order">✕</button></div>' +
      '<div class="drawer-body" id="cart-body"></div>' +
      '<div class="drawer-foot" id="cart-foot"></div>' +
    '</aside>';
  $("body").append(drawerHTML);

  function lineKey(l) { return l.id + "|" + l.size + "|" + l.milk; }
  function unitPrice(l) { return l.base + ({ Small: 0, Medium: 0.4, Large: 0.8 }[l.size] || 0) + (l.milk === "Oat" || l.milk === "Almond" ? 0.5 : 0); }
  function totals() {
    var n = 0, sum = 0;
    cart.forEach(function (l) { n += l.qty; sum += unitPrice(l) * l.qty; });
    return { n: n, sum: sum };
  }
  function persist() { store(CART_KEY, cart); }

  var $count = $("#cart-count");
  function updateBadge(bump) {
    var t = totals();
    $count.text(t.n);
    if (bump) { $count.removeClass("bump"); void $count[0].offsetWidth; $count.addClass("bump"); }
    $("#cart-btn").attr("aria-label", "Open order, " + t.n + (t.n === 1 ? " item" : " items"));
  }

  function renderCart(confirmation) {
    var $b = $("#cart-body").empty(), $f = $("#cart-foot").empty();
    if (confirmation) {
      $b.append('<div class="confirm"><span class="big" aria-hidden="true">🎉</span><h3>Order placed!</h3><p>Thanks <strong></strong>, we\'ll have your order ready for pickup at <strong>' + $("<i>").text(confirmation.when).html() + '</strong>.</p><p class="hint">Reference ' + $("<i>").text(confirmation.ref).html() + ' · pay at the counter</p></div>');
      $b.find("strong").first().text(confirmation.name);
      $f.append('<button class="btn" type="button" id="cart-done" style="width:100%">Done</button>');
      return;
    }
    if (!cart.length) {
      $b.append('<div class="empty"><span class="big" aria-hidden="true">🛍️</span><p>Your order is empty.<br>Add something delicious from the menu.</p><a class="btn" href="menu.html">Browse the menu</a></div>');
      return;
    }
    $.each(cart, function (i, l) {
      var opts = [l.size, l.milk && l.milk !== "None" ? l.milk + " milk" : ""].filter(Boolean).join(" · ");
      var $l = $('<div class="line"></div>').attr("data-i", i);
      $l.append($("<img alt=''>").attr("src", l.img));
      var $mid = $("<div></div>").append($("<h3></h3>").text(l.name)).append($("<small></small>").text(opts));
      $mid.append('<div class="qty" role="group" aria-label="Quantity for ' + $("<i>").text(l.name).html() + '"><button type="button" data-act="dec" aria-label="Decrease">−</button><output>' + l.qty + '</output><button type="button" data-act="inc" aria-label="Increase">+</button></div>');
      $l.append($mid).append($("<strong></strong>").text(K.money(unitPrice(l) * l.qty)));
      $b.append($l);
    });
    $b.append('<p style="margin-top:1rem"><button class="link-btn" type="button" id="cart-clear">Clear order</button></p>');
    var t = totals(), pct = Math.min(100, (t.sum / FREE_AT) * 100);
    var msg = t.sum >= FREE_AT ? "🎁 You've unlocked a free biscotti with this order!" : "Spend " + K.money(FREE_AT - t.sum) + " more to unlock a free biscotti";
    $f.append('<div class="hint" style="font-weight:700">' + msg + '</div><div class="progress" aria-hidden="true"><i style="width:' + pct + '%"></i></div>');
    $f.append('<div class="total-row" style="margin-top:.8rem"><span>Total</span><span>' + K.money(t.sum) + '</span></div>');
    var $form = $('<form class="pickup" id="checkout-form" novalidate></form>');
    $form.append('<div class="field"><label for="pk-name">Name for the order</label><input id="pk-name" autocomplete="name" required></div>');
    var $sel = $('<select id="pk-time" required></select>');
    var now = new Date(), start = new Date(now.getTime() + 10 * 60000); start.setMinutes(Math.ceil(start.getMinutes() / 10) * 10, 0, 0);
    for (var k = 0; k < 8; k++) { var d = new Date(start.getTime() + k * 10 * 60000); var lab = ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); $sel.append($("<option></option>").val(lab).text(k === 0 ? lab + " (ASAP)" : lab)); }
    $form.append($('<div class="field"><label for="pk-time">Pickup time</label></div>').append($sel));
    $form.append('<span class="error-msg" id="pk-err" role="alert"></span><button class="btn btn-accent" type="submit" style="width:100%">Place order · ' + K.money(t.sum) + '</button>');
    $f.append($form);
    var saveName = store("kora_name"); if (saveName) $("#pk-name").val(saveName);
  }

  var lastFocus = null;
  function openCart() {
    lastFocus = document.activeElement;
    renderCart();
    $("#overlay, #cart-drawer").addClass("open"); $("#cart-drawer").attr("aria-hidden", "false");
    $("body").addClass("no-scroll");
    setTimeout(function () { $("#cart-close").trigger("focus"); }, 50);
  }
  function closeCart() {
    $("#overlay, #cart-drawer").removeClass("open"); $("#cart-drawer").attr("aria-hidden", "true");
    $("body").removeClass("no-scroll");
    if (lastFocus) $(lastFocus).trigger("focus");
  }
  K.openCart = openCart;

  K.addToCart = function (item, opts) {
    opts = opts || {};
    var line = { id: item.id, name: item.name, img: item.img, base: item.price, size: item.drink ? (opts.size || "Small") : "", milk: item.milk ? (opts.milk || "Dairy") : "", qty: opts.qty || 1 };
    var key = lineKey(line), found = cart.filter(function (l) { return lineKey(l) === key; })[0];
    if (found) found.qty += line.qty; else cart.push(line);
    persist(); updateBadge(true);
    K.toast(line.qty + " × " + item.name + " added to your order", "☕");
    if ($("#cart-drawer").hasClass("open")) renderCart();
  };

  $("#cart-btn").on("click", openCart);
  $(document).on("click", "#cart-close, #overlay.open, #cart-done", function (e) { if ($(e.target).is("#overlay") && $(".modal.open").length) return; closeCart(); });
  $(document).on("keydown", function (e) {
    if (e.key === "Escape") {
      if ($(".modal.open").length) return;
      if ($("#cart-drawer").hasClass("open")) closeCart();
      if ($("#site-nav").hasClass("open")) { $("#site-nav").removeClass("open"); $("#nav-toggle").attr("aria-expanded", false).trigger("focus"); }
    }
    if (e.key === "Tab" && $("#cart-drawer").hasClass("open")) {
      var $f = $("#cart-drawer").find("a,button,input,select").filter(":visible:not([disabled])"), first = $f[0], last = $f[$f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  $("#cart-body").on("click", "[data-act]", function () {
    var i = +$(this).closest(".line").data("i");
    cart[i].qty += $(this).data("act") === "inc" ? 1 : -1;
    if (cart[i].qty < 1) cart.splice(i, 1);
    persist(); updateBadge(); renderCart();
  });
  $("#cart-body").on("click", "#cart-clear", function () { cart = []; persist(); updateBadge(); renderCart(); });
  $("#cart-foot").on("submit", "#checkout-form", function (e) {
    e.preventDefault();
    var name = $.trim($("#pk-name").val());
    if (name.length < 2) { $("#pk-err").text("Please enter a name for the order."); $("#pk-name").trigger("focus"); return; }
    var order = { ref: "KO-" + Date.now().toString(36).toUpperCase().slice(-5), name: name, when: $("#pk-time").val(), total: totals().sum, items: cart.slice(), placed: new Date().toISOString() };
    var orders = store("kora_orders") || []; orders.push(order); store("kora_orders", orders);
    store("kora_name", name);
    cart = []; persist(); updateBadge(); renderCart(order);
  });
  updateBadge();
});
