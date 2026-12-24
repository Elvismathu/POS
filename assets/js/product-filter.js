$(document).ready(function () {
  // One filter for both the category drawer and the search box.
  function applyShelf() {
    const cat = String($("#categories").val() || "0");
    const q = ($("#search").val() || "").trim().toLowerCase();
    let shown = 0;
    $("#parent > .box").each(function () {
      const $b = $(this);
      const okCat = cat === "0" || String($b.data("cat")) === cat;
      const okText = !q || $b.find(".name, .sku").text().toLowerCase().indexOf(q) > -1;
      const show = okCat && okText;
      $b.toggle(show);
      if (show) shown++;
    });
    $("#shelf-empty").remove();
    if (!shown && $("#parent > .box").length) {
      $("#parent").append('<p id="shelf-empty" class="shelf-empty">Nothing matches. Try another word or pick a different category.</p>');
    }
  }
  $("#categories").on("change", applyShelf);
  $("#search").on("input", applyShelf);
  function searchProducts() { applyShelf(); }

  $("body").on("click", "#jq-keyboard button", function (e) {
    if ($("#search").is(":focus")) {
      searchProducts();
    }
  });

  function searchOpenOrders() {
    var matcher = String($("#holdOrderInput").val()||"").toLowerCase();
    $(".order")
      .show()
      .not(function () {
        return $(this).find(".ref_number").text().toLowerCase().includes(matcher);
      })
      .hide();
  }

  var $searchHoldOrder = $("#holdOrderInput").on("input", function () {
    searchOpenOrders();
  });

  $("body").on("click", ".holdOrderKeyboard .key", function () {
    if ($("#holdOrderInput").is(":focus")) {
      searchOpenOrders();
    }
  });

  function searchCustomerOrders() {
    var matcher = String($("#holdCustomerOrderInput").val()||"").toLowerCase();
    $(".customer-order")
      .show()
      .not(function () {
        return $(this).find(".customer_name").text().toLowerCase().includes(matcher);
      })
      .hide();
  }

  $("#holdCustomerOrderInput").on("input", function () {
      searchCustomerOrders();
    }
  );

  $("body").on("click", ".customerOrderKeyboard .key", function () {
    if ($("#holdCustomerOrderInput").is(":focus")) {
      searchCustomerOrders();
    }
  });

});