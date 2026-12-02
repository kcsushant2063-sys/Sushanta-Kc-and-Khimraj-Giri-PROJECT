
$(function () {
  "use strict";
  var K = window.Kora, MENU = window.KORA_MENU;
  var FAV_KEY = "kora_favourites";
  var favs = K.store(FAV_KEY) || [];
  var state = { cat: "all", q: "", sort: "popular", diet: [] };
  var CATS = [["all", "All items"], ["coffee", "Coffee"], ["tea", "Tea & Chocolate"], ["bakery", "Bakery"], ["food", "Food"], ["favourites", "♥ My favourites"]];

  var h = (location.hash || "").replace("#", "");
  if (CATS.some(function (c) { return c[0] === h; })) state.cat = h;

  function matchesCat(it, cat) { return cat === "all" || (cat === "favourites" ? favs.indexOf(it.id) !== -1 : it.cat === cat); }

  function buildFilters() {
    var $f = $("#filters").empty();
    CATS.forEach(function (c) {
      var n = MENU.filter(function (it) { return matchesCat(it, c[0]); }).length;
      $f.append($('<button type="button" class="filter-btn"></button>').attr({ "data-cat": c[0], "aria-pressed": state.cat === c[0] })
        .append($("<span></span>").text(c[1])).append($('<span class="n"></span>').text(n)));
    });
  }

  function visible() {
    var list = MENU.filter(function (it) {
      if (!matchesCat(it, state.cat)) return false;
      if (state.q && (it.name + " " + it.desc + " " + it.tags.join(" ") + " " + it.cat).toLowerCase().indexOf(state.q) === -1) return false;
      return state.diet.every(function (d) { return it.tags.indexOf(d) !== -1 || (d === "vegetarian" && it.tags.indexOf("vegan") !== -1); });
    });
    var s = state.sort;
    list.sort(function (a, b) {
      if (s === "price-asc") return a.price - b.price;
      if (s === "price-desc") return b.price - a.price;
      if (s === "name") return a.name.localeCompare(b.name);
      return (b.popular ? 1 : 0) - (a.popular ? 1 : 0);
    });
    return list;
  }

  function card(it) {
    var isFav = favs.indexOf(it.id) !== -1;
    var $c = $('<article class="card product reveal visible"></article>').attr("data-id", it.id);
    if (it.badge) $c.append($('<span class="badge"></span>').text(it.badge));
    $c.append($('<button type="button" class="fav-btn"></button>').attr({ "aria-pressed": isFav, "aria-label": (isFav ? "Remove " : "Add ") + it.name + (isFav ? " from" : " to") + " favourites" }).text(isFav ? "♥" : "♡"));
    $c.append($('<button type="button" class="thumb" data-open></button>').attr("aria-label", "View details for " + it.name).append($("<img loading='lazy' alt=''>").attr("src", it.img)));
    var $b = $('<div class="body"></div>');
    var $tags = $('<div class="tags"></div>'); it.tags.forEach(function (t) { $tags.append($("<span class='tag'></span>").text(t)); });
    $b.append($("<h3></h3>").text(it.name)).append($tags).append($('<p class="desc"></p>').text(it.desc));
    $b.append($('<div class="row"></div>').append($('<span class="price"></span>').text(K.money(it.price))).append($('<button type="button" class="add-btn" data-quick></button>').attr("aria-label", "Add " + it.name + " to order").text("+")));
    return $c.append($b);
  }

  function render() {
    var list = visible(), $g = $("#menu-grid").empty();
    if (!list.length) {
      $g.append('<div class="empty"><span class="big" aria-hidden="true">🔍</span><p>No items match that.<br>Try another filter or search term.</p><button type="button" class="btn btn-outline" id="reset-filters">Reset filters</button></div>');
    }
    list.forEach(function (it) { $g.append(card(it)); });
    $("#fav-count").text(favs.length + (favs.length === 1 ? " favourite saved" : " favourites saved") + " on this device");
    $("#results-status").text(list.length + " item" + (list.length === 1 ? "" : "s") + " shown");
    $("#result-count").text(list.length + (list.length === 1 ? " item" : " items"));
    buildFilters();
  }

  var $g = $("#menu-grid");
  for (var i = 0; i < 6; i++) $g.append('<div class="skeleton" aria-hidden="true"></div>');
  setTimeout(render, 450);

  $("#filters").on("click", ".filter-btn", function () { state.cat = $(this).data("cat"); history.replaceState(null, "", "#" + state.cat); render(); });
  $("#menu-search").on("input", function () { state.q = $.trim($(this).val()).toLowerCase(); render(); });
  $("#menu-sort").on("change", function () { state.sort = this.value; render(); });
  $("#diet").on("click", ".chip", function () {
    var d = $(this).data("diet"), i = state.diet.indexOf(d);
    if (i === -1) state.diet.push(d); else state.diet.splice(i, 1);
    $(this).attr("aria-pressed", i === -1); render();
  });
  $("#menu-grid").on("click", "#reset-filters", function () {
    state = { cat: "all", q: "", sort: "popular", diet: [] };
    $("#menu-search").val(""); $("#menu-sort").val("popular"); $("#diet .chip").attr("aria-pressed", "false"); render();
  });
  $("#menu-grid").on("click", ".fav-btn", function () { toggleFav($(this).closest(".product").data("id")); });
  $("#menu-grid").on("click", "[data-quick]", function () {
    var it = byId($(this).closest(".product").data("id")); K.addToCart(it);
  });
  $("#menu-grid").on("click", "[data-open]", function () { openModal(byId($(this).closest(".product").data("id")), this); });

  function byId(id) { return MENU.filter(function (m) { return m.id === id; })[0]; }
  function toggleFav(id) {
    var i = favs.indexOf(id), it = byId(id);
    if (i === -1) { favs.push(id); K.toast(it.name + " saved to favourites", "♥"); } else { favs.splice(i, 1); }
    K.store(FAV_KEY, favs); render();
    $('.product[data-id="' + id + '"] .fav-btn').trigger("focus");
    if ($("#modal").hasClass("open")) syncModalFav();
  }

  var current = null, qty = 1, opener = null;
  var SIZE = { Small: 0, Medium: 0.4, Large: 0.8 };
  function modalPrice() {
    if (!current) return 0;
    var p = current.price;
    if (current.drink) { p += SIZE[$("input[name=size]:checked").val()] || 0; }
    if (current.milk) { var m = $("input[name=milk]:checked").val(); if (m === "Oat" || m === "Almond") p += 0.5; }
    return p * qty;
  }
  function refreshPrice() { $("#m-total").text(K.money(modalPrice())); $("#m-qty").text(qty); }
  function syncModalFav() {
    var f = favs.indexOf(current.id) !== -1;
    $("#m-fav").attr("aria-pressed", f).text(f ? "♥ Saved" : "♡ Save");
  }
  function openModal(it, from) {
    current = it; qty = 1; opener = from;
    $("#m-img").attr("src", it.img);
    $("#m-name").text(it.name); $("#m-desc").text(it.desc);
    $("#m-tags").empty(); it.tags.concat([it.cat]).forEach(function (t) { $("#m-tags").append($("<span class='tag'></span>").text(t)); });
    $("#m-cal").text(it.cal + " kcal");
    $("#m-sizes").prop("hidden", !it.drink); $("#m-milks").prop("hidden", !it.milk);
    $("input[name=size][value=Small]").prop("checked", true); $("input[name=milk][value=Dairy]").prop("checked", true);
    syncModalFav(); refreshPrice();
    $("#modal-overlay").addClass("open"); $("#modal").addClass("open").attr("aria-hidden", "false");
    $("body").addClass("no-scroll");
    setTimeout(function () { $("#m-close").trigger("focus"); }, 50);
  }
  function closeModal() {
    $("#modal-overlay, #modal").removeClass("open"); $("#modal").attr("aria-hidden", "true");
    if (!$("#cart-drawer").hasClass("open")) $("body").removeClass("no-scroll");
    if (opener) $(opener).trigger("focus");
  }
  $("#modal").on("change", "input", refreshPrice);
  $("#m-inc").on("click", function () { qty = Math.min(qty + 1, 20); refreshPrice(); });
  $("#m-dec").on("click", function () { qty = Math.max(qty - 1, 1); refreshPrice(); });
  $("#m-fav").on("click", function () { toggleFav(current.id); });
  $("#m-close, #modal-overlay").on("click", closeModal);
  $("#m-add").on("click", function () {
    K.addToCart(current, { size: $("input[name=size]:checked").val(), milk: $("input[name=milk]:checked").val(), qty: qty });
    closeModal();
  });
  $(document).on("keydown", function (e) {
    if (!$("#modal").hasClass("open")) return;
    if (e.key === "Escape") closeModal();
    if (e.key === "Tab") {
      var $f = $("#modal").find("button,input").filter(":visible:not([disabled])"), first = $f[0], last = $f[$f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
});
