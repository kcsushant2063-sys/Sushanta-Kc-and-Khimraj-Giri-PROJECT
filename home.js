
$(function () {
  "use strict";
  var K = window.Kora, MENU = window.KORA_MENU;

  var h = new Date().getHours();
  $("#greeting").text(h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening");

  var $car = $("#featured");
  MENU.filter(function (m) { return m.popular; }).forEach(function (it) {
    var $c = $('<article class="card product"></article>');
    if (it.badge) $c.append($('<span class="badge"></span>').text(it.badge));
    $c.append($('<a class="thumb" style="display:block"></a>').attr({ href: "menu.html#" + it.cat, "aria-label": it.name + " on the menu" }).append($("<img loading='lazy' alt=''>").attr("src", it.img)));
    $c.append($('<div class="body"></div>').append($("<h3></h3>").text(it.name)).append($('<p class="desc"></p>').text(it.desc))
      .append($('<div class="row"></div>').append($('<span class="price"></span>').text(K.money(it.price))).append($('<button type="button" class="add-btn"></button>').attr("aria-label", "Add " + it.name + " to order").text("+").on("click", function () { K.addToCart(it); }))));
    $car.append($c);
  });
  function scrollBy(dir) { $car[0].scrollBy({ left: dir * 300, behavior: "smooth" }); }
  $("#car-prev").on("click", function () { scrollBy(-1); });
  $("#car-next").on("click", function () { scrollBy(1); });

  $("#special-text").text(window.KORA_SPECIALS[new Date().getDay()]);
  $("#special-day").text(new Date().toLocaleDateString("en-GB", { weekday: "long" }));

  function runCounter(el) {
    var target = +el.dataset.to, suffix = el.dataset.suffix || "", t0 = null;
    function step(ts) { t0 = t0 || ts; var p = Math.min((ts - t0) / 1400, 1); el.textContent = Math.floor(target * (1 - Math.pow(1 - p, 3))).toLocaleString() + suffix; if (p < 1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }
  var counters = document.querySelectorAll("[data-to]");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { runCounter(e.target); io.unobserve(e.target); } }); }, { threshold: 0.6 });
    counters.forEach(function (c) { io.observe(c); });
  } else { counters.forEach(function (c) { c.textContent = (+c.dataset.to).toLocaleString() + (c.dataset.suffix || ""); }); }

  var $q = $(".quote"), $dots = $("#quote-dots"), idx = 0, timer;
  $q.each(function (i) { $dots.append($('<button type="button"></button>').attr("aria-label", "Show review " + (i + 1)).on("click", function () { go(i); restart(); })); });
  function go(i) {
    idx = (i + $q.length) % $q.length;
    $q.removeClass("active").attr("aria-hidden", "true").eq(idx).addClass("active").attr("aria-hidden", "false");
    $dots.children().attr("aria-current", "false").eq(idx).attr("aria-current", "true");
  }
  function restart() { clearInterval(timer); timer = setInterval(function () { go(idx + 1); }, 5500); }
  go(0); restart();
  $("#quotes").on("mouseenter focusin", function () { clearInterval(timer); }).on("mouseleave focusout", restart);

  $("#news-form").on("submit", function (e) {
    e.preventDefault();
    var v = $.trim($("#news-email").val()), ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    var $m = $("#news-msg").css("color", ok ? "var(--ok)" : "var(--error)");
    if (!ok) { $m.text("Please enter a valid email address."); $("#news-email").attr("aria-invalid", "true").trigger("focus"); return; }
    $("#news-email").attr("aria-invalid", "false");
    var list = K.store("kora_club") || []; if (list.indexOf(v) === -1) list.push(v); K.store("kora_club", list);
    $m.text("Welcome to the Yomari Club! Your free cookie voucher is on its way. 🍪"); this.reset(); K.toast("You're in the Yomari Club!", "🎉");
  });
});
