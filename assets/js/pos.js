const bridge=window.POSBridge, env=bridge.environment();
const notiflix=window.Notiflix, validator=window.validator, DOMPurify=window.DOMPurify, _=window._, moment=window.moment, JsBarcode=window.JsBarcode;
const ipcRenderer={on:(name,fn)=>name==='app-reload-done'?bridge.onReload(fn):bridge.onMenu(id=>fn(null,id)),send:name=>name==='app-quit'?bridge.quit():bridge.reload()};
const safe=v=>_.escape(String(v??''));
const plain=v=>validator.unescape(String(v??''));
const imageURL=name=>bridge.imageURL(plain(name))||'';
// When a reload triggered by app-reload finishes, smoothly fade out the
// transition overlay so the app appears cleanly instead of snapping in
ipcRenderer.on("app-reload-done", function () {
    var overlay = document.getElementById("pos-transition-overlay");
    if (overlay && overlay.classList.contains("pos-overlay-in")) {
        overlay.style.transition = "opacity 0.45s ease";
        overlay.style.opacity    = "0";
        setTimeout(function () {
            overlay.classList.remove("pos-overlay-in");
            overlay.style.transition = "";
            overlay.style.opacity    = "";
        }, 450);
    }
});
let dotInterval = setInterval(function () {
  $(".dot").text(".");
}, 3000);

let cart = [];
let index = 0;
let allUsers = [];
let allProducts = [];
let allCategories = [];
let allTransactions = [];
let sold = [];
let state = [];
let sold_items = [];
let item;
let auth;
let holdOrder = 0;
let vat = 0;
let perms = null;
let deleteId = 0;
const paymentMethods = window.POSPaymentMethods;
let receipt = "";
let totalVat = 0;
let subTotal = 0;
let method = "";
let order_index = 0;
let user_index = 0;
let product_index = 0;
let transaction_index;
const appName=env.appName;
let host = "localhost";
let port=env.port;

let api = "http://" + host + ":" + port + "/api/";

let categories = [];
let holdOrderList = [];
let customerOrderList = [];
let ownUserEdit = null;
let totalPrice = 0;
let orderTotal = 0;
let auth_error = "Incorrect username or password";
let auth_empty = "Please enter a username and password";
let holdOrderlocation = $("#renderHoldOrders");
let customerOrderLocation = $("#renderCustomerOrders");
let storage=bridge.storage;
let settings;
let platform;
let user = {};
const SalesReport=window.POSSalesReport;
let start = moment().startOf("month");
let end = moment().endOf("day");
let start_date = start.format("YYYY-MM-DD");
let end_date = end.format("YYYY-MM-DD");
let by_till = 0;
let by_user = 0;
let by_status = 1;
let activeSection = "pos";
let checkoutPending = false;
let checkoutInFlight = false;
window.addEventListener("beforeunload",function(e){ if (checkoutInFlight) e.returnValue=false; });
let pendingSale = null;
let restoreDraft = false;
let ledgerRequest = null;
let ledgerGeneration = 0;
const Workspace=window.POSWorkspace;
function readWorkspace() { return Workspace.read(storage,user,platform); }
function saveWorkspace(patch) { Workspace.patch(storage,user,platform,patch); }
function reportParams() { return {start: start_date,end: end_date,user: by_user,till: by_till,status: by_status}; }
function saveReport() { saveWorkspace({report:reportParams()}); }
function saveDraft() {
  if (!restoreDraft) return;
  saveWorkspace({draft: cart.length || pendingSale ? {
    cart, holdOrder, pendingSale, discount: $("#inputDiscount").val(),
    customer: $("#customer").val(), ref: $("#refNumber").val()
  } : null});
}
function resetCart() {
  cart = []; holdOrder = 0; pendingSale = null;
  $("#inputDiscount,#refNumber,#payment,#paymentText,#paymentInfo").val("");
  $("#change").text(""); $("#customer").val("0").trigger("chosen:updated");
  if (readWorkspace().draft) saveWorkspace({draft:null});
}
function updatePicker() {
  const picker = $("#reportrange").data("daterangepicker");
  if (picker) { picker.setStartDate(moment(start_date)); picker.setEndDate(moment(end_date).endOf("day")); }
  $("#reportrange span").text(moment(start_date).format("MMMM D, YYYY")+" - "+moment(end_date).format("MMMM D, YYYY"));
}
window.POSReports = {
  base: () => api.replace(/\/api\/$/, ""),
  filters: reportParams,
  setDates: (from,to) => {
    SalesReport.filters({start:from,end:to});
    start_date=from; end_date=to; saveReport(); updatePicker();
    if (activeSection === "ledger") loadTransactions();
  },
  setSection: section => saveWorkspace({section,underlyingSection:activeSection}),
};
const default_item_img="assets/images/default.jpg";
const permissions = [
  "perm_products",
  "perm_categories",
  "perm_transactions",
  "perm_users",
  "perm_settings",
];
notiflix.Notify.init({
  position: "right-top",
  cssAnimationDuration: 600,
  messageMaxLength: 150,
  clickToClose: true,
  closeButton: true
});
const {
  DATE_FORMAT,
  moneyFormat,
  isExpired,
  daysToExpire,
  getStockStatus,
  checkFileExists,
  setContentSecurityPolicy,
} = window.POSUtils;

//set the content security policy of the app
setContentSecurityPolicy();

$(function () {
  function cb(start, end) {
    $("#reportrange span").html(
      start.format("MMMM D, YYYY") + "  -  " + end.format("MMMM D, YYYY"),
    );
  }

  $("#reportrange").daterangepicker(
    {
      startDate: moment(start_date),
      endDate: moment(end_date).endOf("day"),
      autoApply: true,
      timePicker: false,
      timePicker24Hour: true,
      timePickerIncrement: 10,
      timePickerSeconds: true,
      // minDate: '',
      ranges: {
        Today: [moment().startOf("day"), moment().endOf("day")],
        Yesterday: [
          moment().subtract(1, "days").startOf("day"),
          moment().subtract(1, "days").endOf("day"),
        ],
        "Last 7 Days": [
          moment().subtract(6, "days").startOf("day"),
          moment().endOf("day"),
        ],
        "Last 30 Days": [
          moment().subtract(29, "days").startOf("day"),
          moment().endOf("day"),
        ],
        "This Month": [moment().startOf("month"), moment().endOf("month")],
        "Last Month": [
          moment().subtract(1, "month").startOf("month"),
          moment().subtract(1, "month").endOf("month"),
        ],
      },
    },
    cb,
  );

  updatePicker();

  $("#expirationDate").daterangepicker({
    singleDatePicker: true,
    locale: {
      format: DATE_FORMAT,
    },
  });
});

//Allow only numbers in input field
$.fn.allowOnlyNumbers = function() {
  return this.on('keydown', function(e) {
  // Allow: backspace, delete, tab, escape, enter, ., ctrl/cmd+A, ctrl/cmd+C, ctrl/cmd+X, ctrl/cmd+V, end, home, left, right, down, up
    if ($.inArray(e.keyCode, [46, 8, 9, 27, 13, 110, 190]) !== -1 || 
      (e.keyCode >= 35 && e.keyCode <= 40) || 
      ((e.keyCode === 65 || e.keyCode === 67 || e.keyCode === 86 || e.keyCode === 88) && (e.ctrlKey === true || e.metaKey === true))) {
      return;
  }
  // Ensure that it is a number and stop the keypress
  if ((e.shiftKey || (e.keyCode < 48 || e.keyCode > 57)) && (e.keyCode < 96 || e.keyCode > 105)) {
    e.preventDefault();
  }
});
};
$('.number-input').allowOnlyNumbers();

//Serialize Object
$.fn.serializeObject = function () {
  var o = {};
  var a = this.serializeArray();
  $.each(a, function () {
    if (o[this.name]) {
      if (!o[this.name].push) {
        o[this.name] = [o[this.name]];
      }
      o[this.name].push(this.value || "");
    } else {
      o[this.name] = this.value || "";
    }
  });
  return o;
};

auth = storage.get("auth");user = storage.get("user");
function expireSession(){storage.delete("auth");storage.delete("user");ipcRenderer.send("app-reload")}
$.ajaxPrefilter(function(options,original,jqXHR){
  const url=new URL(options.url,location.href);
  if((url.hostname==='localhost'||url.hostname==='127.0.0.1')&&String(url.port)===String(port)){
    const token=storage.get('auth')?.token;if(token)jqXHR.setRequestHeader('Authorization','Bearer '+token);
  }
});
$(document).ajaxError(function(e,xhr,opts){
 if(xhr.status===401&&storage.get('auth')?.token&&!opts.url.includes('/users/login'))expireSession();
 else if([400,403,404,409,503].includes(xhr.status)&&xhr.responseJSON?.error&&!opts.url.includes('/users/password'))notiflix.Notify.failure(xhr.responseJSON.error);
});


$("#main_app").hide();
if (!auth?.token || !user || user._id == null) {
  $("#pos-submit-btn").prop("disabled",true);
  $.get(api + "users/check/").done(()=>$("#pos-submit-btn").prop("disabled",false)).fail(()=>notiflix.Notify.failure("Could not initialize POS. Refresh to retry."));

  authenticate();
} else {
  $("#login").css("opacity","0").fadeOut(200);
  // Fade main_app in after a short settle — data starts loading in background
  $("#main_app").css({opacity:0, display:"block"}).animate({opacity:1}, 350);
  platform=storage.get("settings")||{app:"Standalone Point of Sale",till:1};
  if(platform.ip){const previous={...platform};platform={app:"Standalone Point of Sale",till:Number(platform.till)||1};if(!Workspace.read(storage,user,platform).draft){const old=Workspace.read(storage,user,previous);if(old.draft)Workspace.patch(storage,user,platform,old)}storage.set("settings",platform)}
  const userRequest = $.get(api + "users/user/" + user._id, function (data) {
    if (data && data._id != null) { user = data; $("#loggedin-user").text(user.fullname); }
    else { storage.delete("auth"); storage.delete("user"); ipcRenderer.send("app-reload"); }
  });

  const settingsRequest = $.get(api + "settings/get", function (data) { settings = data && data.settings; if(data?.localTill){platform.till=data.localTill;storage.set("settings",platform)} });

  const usersRequest = $.get(api + "users/directory", function (users) {
    allUsers = [...users];
  });

  const saved = readWorkspace();
  if (saved.report && saved.report.start && saved.report.end) {
    try {
      SalesReport.filters(saved.report);
      start_date = saved.report.start; end_date = saved.report.end;
      by_user = saved.report.user || 0; by_till = saved.report.till || 0; by_status = saved.report.status ?? 1;
    } catch (_) {}
  }
  $(document).ready(function () {
    $.when(userRequest,settingsRequest,usersRequest).done(function () {
    if (!storage.get("auth") || !user) return;
    //update title based on company
    let appTitle = !!settings ? `${validator.unescape(settings.store)} - ${appName}` : appName;
    $("title").text(appTitle);
    $("#store-name").text(settings && settings.store ? validator.unescape(settings.store) : "POS");
    const paintDate = () => $("#store-date").text(moment().format("dddd, D MMMM · HH:mm"));
    paintDate();
    setInterval(paintDate, 20000);

    $(".loading").hide();

    if (settings) { vat = Number(settings.percentage) || 0; $("#taxInfo").text(settings.charge_tax ? vat : 0); }
    $.when(loadCategories(),loadProducts(),loadCustomers()).done(async function () {
      if (!settings) return;
      const draft = readWorkspace().draft;
      if (draft && Array.isArray(draft.cart)) {
        let completed = false;
        if (draft.pendingSale) {
          try {
            const tx = await $.get(api + encodeURIComponent(draft.pendingSale.id));
            completed = Workspace.committed(draft.pendingSale,tx);
          } catch (err) {
            if (err.status !== 404) {
              notiflix.Notify.failure("Could not verify previous checkout. Refresh before making another sale.");
              return;
            }
          }
        }
        if (!completed) {
          cart = draft.cart; holdOrder = draft.holdOrder || 0;
          pendingSale = draft.pendingSale || null;
          $("#inputDiscount").val(draft.discount || "");
          try{selectCustomer(JSON.parse(draft.customer||"0"))}catch{selectCustomer(0)}
          $("#refNumber").val(draft.ref || "");
        } else resetCart();
      }
      restoreDraft = true;
      $(document).renderTable(cart);
      $("#status").val(by_status);
      if ((saved.section === "ledger" || (saved.section === "insights" && saved.underlyingSection === "ledger")) && user.perm_transactions != 0) $("#transactions").trigger("click");
      if (saved.section === "insights" && user.perm_transactions != 0) $("#analyticsModal").modal("show");
    }).fail(function () { notiflix.Notify.failure("Unable to load store data. Refresh to retry."); });

    if (settings && validator.unescape(settings.symbol)) {
      $("#price_curr, #payment_curr, #change_curr").text(validator.unescape(settings.symbol));
    }

    setTimeout(function () {
      if (!settings && auth != undefined) {
        $("#net_settings_form").hide(); $("#settings_form").show();
        $("#settingsModal").modal("show");
      } else {
        vat = parseFloat(validator.unescape(settings.percentage));
        $("#taxInfo").text(settings.charge_tax ? vat : 0);
      }
    }, 1500);

    $("#settingsModal").on("hide.bs.modal", function () {
      setTimeout(function () {
        if (!settings && auth != undefined) {
          $("#settingsModal").modal("show");
        }
      }, 1000);
    });

    if (Number(user._id)!==1) $("#reset-system-btn,#reset-admin-password").prop("disabled",true);
    if (0 == user.perm_products) {
      $(".p_one").hide();
    }
    if (0 == user.perm_categories) {
      $(".p_two").hide();
    }
    if (0 == user.perm_transactions) {
      $(".p_three").hide();
    }
    if (0 == user.perm_users) {
      $(".p_four").hide();
    }
    if (0 == user.perm_settings) {
      $(".p_five,#link-open").hide();
    }

    function loadProducts() {
      return $.get(api + "inventory/products", function (data) {
        data.forEach((item) => {
          item.img = item.img || "";
          item.price = (Number(item.price)||0).toFixed(2);
        });

        allProducts = [...data];

        if (settings) loadProductList();

        let delay = 0;
        let expiredCount = 0;
        allProducts.forEach((product) => {
          let todayDate = moment();
          let expiryDate = moment(product.expirationDate, DATE_FORMAT);

          if (!isExpired(expiryDate)) {
            const diffDays = daysToExpire(expiryDate);

            if (diffDays > 0 && diffDays <= 30) {
              var days_noun = diffDays > 1 ? "days" : "day";
              notiflix.Notify.warning(
                `${product.name} has only ${diffDays} ${days_noun} left to expiry`,
              );
            }
          } else {
            expiredCount++;
          }
        });

        //Show notification if there are any expired goods.
        if(expiredCount>0)
        {
           notiflix.Notify.failure(
          `${expiredCount} ${
            expiredCount > 0 ? "products" : "product"
          } expired. Please restock!`,
        );
        }

       
        renderShelf();
      });
    }

    // Draws the product tiles (one blister per product) and the category drawers.
    function renderShelf() {
      if (!settings) return;
      const sym = validator.unescape(settings.symbol);
      let html = "";
      allProducts.forEach((item) => {
        if (!categories.includes(item.category)) {
          categories.push(item.category);
        }
        const item_isExpired = isExpired(item.expirationDate);
        let customImg = false;
        let item_img = default_item_img;
        if (item.img !== "") {
          const candidate = imageURL(item.img);
          if (checkFileExists(candidate)) {
            customImg = true;
            item_img = candidate;
          }
        }
        let daysLeft = 0;
        if (!item_isExpired) {
          daysLeft = daysToExpire(moment(item.expirationDate, DATE_FORMAT));
        }
        html += Drawers.tile(item, {
          customImg: customImg,
          img: item_img,
          expired: item_isExpired,
          daysLeft: daysLeft,
          price: sym + moneyFormat(item.price),
        });
      });
      $("#parent").html(html);
      Drawers.render(allCategories, allProducts);
      $("#categories").trigger("change");
      $("#search").trigger("input");
    }

    function loadCategories() {
      return $.get(api + "categories/all", function (data) {
        allCategories = data;
        Drawers.cats = data;
        loadCategoryList();
        if (allProducts && allProducts.length) {
          renderShelf();
        } else {
          Drawers.render(allCategories, []);
        }
        $("#category,#categories").html(`<option value="0">Select</option>`);
        allCategories.forEach((category) => {
          $("#category,#categories").append(
            $("<option>",{value:String(category._id),text:category.name}),
          );
        });
      });
    }

    function selectCustomer(customer){
      let value="0";$("#customer option").each(function(){try{if(String(JSON.parse(this.value)?.id)===String(customer?.id)&&customer?.id!=null)value=this.value}catch{}});
      $("#customer").val(value).trigger("chosen:updated");
    }
    $("#customer-directory-open").on("click",function(){
      $.get(api+"customers/all",function(customers){
       const list=$("#customer-directory-list").empty();
       if(!customers.length)list.append($("<p>",{text:"No customers saved."}));
       for(const c of customers){
        const row=$("<div>",{class:"form-group"}).append($("<strong>",{text:c.name+" · "+(c.phone||"No phone")}));
        if(Number(user._id)===1||Number(user.perm_settings)===1)$("<button>",{class:"btn btn-sm btn-default",text:"Edit"}).appendTo(row).on("click",()=>{
          const form=$("#customer-directory-edit").show();form.find("[name=id]").val(c._id);for(const f of ["name","phone","email","address"])form.find("[name="+f+"]").val(c[f]||"");
        });
        if(Number(user._id)===1||Number(user.perm_settings)===1)$("<button>",{class:"btn btn-sm btn-danger",text:"Delete"}).appendTo(row).on("click",()=>notiflix.Confirm.show("Delete customer?","Historical receipts are preserved.","Delete","Cancel",()=>$.ajax({url:api+"customers/customer/"+encodeURIComponent(c._id),type:"DELETE",success:()=>{loadCustomers();$("#customer-directory-open").trigger("click")}})));
        list.append(row);
       }
      });
    });
    $("#customer-directory-edit").on("submit",function(e){e.preventDefault();const v=$(this).serializeObject();$.ajax({url:api+"customers/customer",type:"PUT",contentType:"application/json",data:JSON.stringify({_id:v.id,name:v.name,phone:v.phone,email:v.email,address:v.address}),success:()=>{$(this).hide();loadCustomers();$("#customer-directory-open").trigger("click");notiflix.Notify.success("Customer updated.")}})});
    function loadCustomers() {
      return $.get(api + "customers/all", function (customers) {
        $("#customer").html(
          `<option value="0" selected="selected">Walk in customer</option>`,
        );

        customers.forEach((cust) => {
          $("#customer").append($("<option>", {value:JSON.stringify({id:cust._id,name:cust.name}),text:cust.name}));
        });
      });
    }

    $.fn.addToCart = function (id, count, stock) {
      $.get(api + "inventory/product/" + id, function (product) {
        if (isExpired(product.expirationDate)) {
          notiflix.Report.failure(
            "Expired",
            `${product.name} is expired! Please restock.`,
            "Ok",
          );
        } else {
          if (count > 0 || Number(stock) !== 1) {
            $(this).addProductToCart(product);
          } else {
            if (stock == 1) {
              notiflix.Report.failure(
                "Out of stock!",
                `${product.name} is out of stock! Please restock.`,
                "Ok",
              );
            }
          }
        }
      });
    };

    function barcodeSearch(e) {
      e.preventDefault();
      let searchBarCodeIcon = $(".search-barcode-btn").html();
      $(".search-barcode-btn").empty();
      $(".search-barcode-btn").append(
        $("<i>", { class: "fa fa-spinner fa-spin" }),
      );

      let req = {
        skuCode: $("#skuCode").val(),
      };

      $.ajax({
        url: api + "inventory/product/sku",
        type: "POST",
        data: JSON.stringify(req),
        contentType: "application/json; charset=utf-8",
        cache: false,
        processData: false,
        success: function (product) {
          $(".search-barcode-btn").html(searchBarCodeIcon);
          const expired = !product || isExpired(product.expirationDate);
          if (product && product._id != undefined && (product.quantity >= 1 || Number(product.stock)!==1) && !expired) {
            $(this).addProductToCart(product);
            $("#searchBarCode").get(0).reset();
            $("#basic-addon2").empty();
            $("#basic-addon2").append(
              $("<i>", { class: "glyphicon glyphicon-ok" }),
            );
          } else if (product && expired) {
            notiflix.Report.failure(
              "Expired!",
              `${product.name} is expired`,
              "Ok",
            );
          } else if (product && product.quantity < 1) {
            notiflix.Report.info(
              "Out of stock!",
              "This item is currently unavailable",
              "Ok",
            );
          } else {
            notiflix.Report.warning(
              "Not Found!",
              "<b>" + $("#skuCode").val() + "</b> is not a valid barcode!",
              "Ok",
            );

            $("#searchBarCode").get(0).reset();
            $("#basic-addon2").empty();
            $("#basic-addon2").append(
              $("<i>", { class: "glyphicon glyphicon-ok" }),
            );
          }
        },
        error: function (err) {
          $(".search-barcode-btn").html(searchBarCodeIcon);
          if (err.status === 422) {
            $(this).showValidationError(data);
            $("#basic-addon2").append(
              $("<i>", { class: "glyphicon glyphicon-remove" }),
            );
          } else if (err.status === 404) {
            $("#basic-addon2").empty();
            $("#basic-addon2").append(
              $("<i>", { class: "glyphicon glyphicon-remove" }),
            );
          } else {
            $(this).showServerError();
            $("#basic-addon2").empty();
            $("#basic-addon2").append(
              $("<i>", { class: "glyphicon glyphicon-warning-sign" }),
            );
          }
        },
      });
    }

    $("#searchBarCode").on("submit", function (e) {
      barcodeSearch(e);
    });

    $("body").on("click", "#jq-keyboard button", function (e) {
      let pressed = $(this)[0].className.split(" ");
      if ($("#skuCode").val() != "" && pressed[2] == "enter") {
        barcodeSearch(e);
      }
    });

    $.fn.addProductToCart = function (data) {
      if (!restoreDraft || checkoutPending) return;
      item = {
        id: data._id,
        product_name: data.name,
        sku: data.sku || data.barcode,
        cost: data.cost ?? null,
        category_name: allCategories.find(c => String(c._id) === String(data.category))?.name || "Uncategorized",
        price: data.price,
        quantity: 1,
      };

      if ($(this).isExist(item)) {
        $(this).qtIncrement(index);
      } else {
        cart.push(item);
        $(this).renderTable(cart);
      }
    };

    $.fn.isExist = function (data) {
      let toReturn = false;
      $.each(cart, function (index, value) {
        if (value.id == data.id) {
          $(this).setIndex(index);
          toReturn = true;
        }
      });
      return toReturn;
    };

    $.fn.setIndex = function (value) {
      index = value;
    };

    $.fn.calculateCart = function () {
      let total = 0;
      if (!settings) return;
      let grossTotal;
      let total_items = 0;
      $.each(cart, function (index, data) {
        total += data.quantity * data.price;
        total_items += parseInt(data.quantity);
      });
      $("#total").text(total_items);
      total=Math.round(total*100)/100; const grossSubtotal=total;
      const discount = Math.round(Math.max(0, Math.min(total, Number($("#inputDiscount").val()) || 0))*100)/100;
      if ($("#inputDiscount").val() !== "" && Number($("#inputDiscount").val()) !== discount) $("#inputDiscount").val(discount);
      total = Math.round((total - discount)*100)/100;
      $("#price").text(validator.unescape(settings.symbol) + moneyFormat(grossSubtotal.toFixed(2)));
      subTotal = grossSubtotal;
      totalVat = settings.charge_tax ? Math.round(total * vat)/100 : 0;
      grossTotal = total + totalVat;
      orderTotal = grossTotal.toFixed(2);

      $("#gross_price").text(validator.unescape(settings.symbol) + moneyFormat(orderTotal));
      $("#payablePrice").val(moneyFormat(grossTotal));
      saveDraft();
    };

    $.fn.renderTable = function (cartList) {
      $("#cartTable .card-body").empty();
      $(this).calculateCart();
      const sym = safe(plain(settings.symbol));
      let rows = "";
      $.each(cartList, function (index, data) {
        rows += `<div class="slip-line">
          <span class="ln-no">${index + 1}</span>
          <div class="ln-name">${safe(plain(data.product_name))}<small>${sym}${moneyFormat(parseFloat(data.price).toFixed(2))} each</small></div>
          <div class="qty" data-i="${index}">
            <button type="button" class="qty-minus" aria-label="Less"><i class="fa fa-minus"></i></button>
            <input type="text" readonly value="${data.quantity}" aria-label="Quantity">
            <button type="button" class="qty-plus" aria-label="More"><i class="fa fa-plus"></i></button>
          </div>
          <b class="ln-amt">${sym}${moneyFormat((data.price * data.quantity).toFixed(2))}</b>
          <button type="button" class="ln-del" data-i="${index}" aria-label="Remove"><i class="fa fa-times"></i></button>
        </div>`;
      });
      $("#cartTable .card-body").html(rows);
      $("#slip-empty").toggle(cartList.length === 0);
      $("#slip-no").text(holdOrder ? "Held order " + holdOrder : (cartList.length ? "In progress" : "New order"));
    };

    $("body").on("click", ".slip-line .qty-plus", function () {
      $(this).qtIncrement($(this).closest(".qty").data("i"));
    });
    $("body").on("click", ".slip-line .qty-minus", function () {
      $(this).qtDecrement($(this).closest(".qty").data("i"));
    });
    $("body").on("click", ".slip-line .ln-del", function () {
      $(this).deleteFromCart($(this).data("i"));
    });

    $.fn.deleteFromCart = function (index) {
      if (checkoutPending) return;
      cart.splice(index, 1);
      $(this).renderTable(cart);
    };

    $.fn.qtIncrement = function (i) {
      if (checkoutPending || !cart[i]) return;
      item = cart[i];
      let product = allProducts.filter(function (selected) {
        return selected._id == parseInt(item.id);
      });

      if (!product.length) { notiflix.Notify.failure("Product no longer exists in inventory."); return; }
      if (product[0].stock == 1) {
        if (item.quantity < product[0].quantity) {
          item.quantity = parseInt(item.quantity) + 1;
          $(this).renderTable(cart);
        } else {
          notiflix.Report.info(
            "No more stock!",
            "You have already added all the available stock.",
            "Ok",
          );
        }
      } else {
        item.quantity = parseInt(item.quantity) + 1;
        $(this).renderTable(cart);
      }
    };

    $.fn.qtDecrement = function (i) {
      if (checkoutPending || !cart[i]) return;
      item = cart[i];
      if (item.quantity > 1) {
        item.quantity = parseInt(item.quantity) - 1;
        $(this).renderTable(cart);
      }
    };

    $.fn.qtInput = function (i) {
      if (checkoutPending || !cart[i]) return;
      item = cart[i];
      item.quantity = $(this).val();
      $(this).renderTable(cart);
    };

    $.fn.cancelOrder = function () {
      if (checkoutPending) return;
      if (cart.length > 0) {
        const diagOptions = {
          title: "Are you sure?",
          text: "You are about to remove all items from the cart.",
          icon: "warning",
          showCancelButton: true,
          okButtonText: "Yes, clear it!",
          cancelButtonText: "Cancel",
          options: {
            // okButtonBackground: "#3085d6",
            cancelButtonBackground: "#d33",
          },
        };

        notiflix.Confirm.show(
          diagOptions.title,
          diagOptions.text,
          diagOptions.okButtonText,
          diagOptions.cancelButtonText,
          () => {
            resetCart();
            $(this).renderTable(cart);
            notiflix.Report.success(
              "Cleared!",
              "All items have been removed.",
              "Ok",
            );
          },
          "",
          diagOptions.options,
        );
      }
    };

    $("#payButton").on("click", function () {
      if (restoreDraft && !checkoutPending && cart.length != 0) {
        $("#paymentModel").modal("toggle");
      } else {
        notiflix.Report.warning("Oops!", "There is nothing to pay!", "Ok");
      }
    });

    $("#hold").on("click", function () {
      if (restoreDraft && !checkoutPending && cart.length != 0) {
        $("#dueModal").modal("toggle");
      } else {
        notiflix.Report.warning("Oops!", "There is nothing to hold!", "Ok");
      }
    });

    function printJobComplete() {
      notiflix.Report.success("Done", "print job complete", "Ok");
    }

    $("#customer,#refNumber").on("change input",saveDraft);
    $.fn.submitDueOrder = function (status) {
      if (checkoutPending || !restoreDraft || !cart.length || !settings) return;
      const selected = $("#paymentModel [data-payment-method].active").attr("data-payment-method");
      const type = status === 1 ? selected : "";
      let paymentReference = "";
      if (status === 1) {
        const input = $("#payment").val().replace(/,/g,""), amount = Number(input);
        if (!paymentMethods.isSupported(type)) { notiflix.Notify.failure("Select Cash or M-PESA."); return; }
        if (!input || !Number.isFinite(amount) || amount < Number(orderTotal)) {
          notiflix.Notify.failure("Payment must cover the sale total."); return;
        }
        if (type === paymentMethods.MPESA) {
          if (amount !== Number(orderTotal)) { notiflix.Notify.failure("M-PESA amount must equal the sale total."); return; }
          try { paymentReference=paymentMethods.normalizeReference($("#paymentInfo").val()); }
          catch (error) { notiflix.Notify.failure(error.message); return; }
        }
      }
      let items = "";
      let payment = 0;
      cart.forEach((item) => {
    items += `<tr><td>${DOMPurify.sanitize(item.product_name)}</td><td>${
      DOMPurify.sanitize(item.quantity)
    } </td><td class="text-right"> ${DOMPurify.sanitize(validator.unescape(settings.symbol))} ${moneyFormat(
      DOMPurify.sanitize(Math.abs(item.price).toFixed(2)),
    )} </td></tr>`;
});

      let currentTime = new Date(moment());
      let discount = $("#inputDiscount").val();
      let customer = JSON.parse($("#customer").val());
      let date = moment(currentTime).format("YYYY-MM-DD HH:mm:ss");
      let paymentAmount = $("#payment").val().replace(/,/g, "");
      let changeAmount = $("#change").text().replace(/,/g, "");
      let paid =
        $("#payment").val() == "" ? "" : parseFloat(paymentAmount).toFixed(2);
      let change =
        $("#change").text() == "" ? "" : parseFloat(changeAmount).toFixed(2);
      let refNumber = $("#refNumber").val();
      let orderNumber = holdOrder;
      let tax_row = "";

      if (paid != "") {
        payment = `<tr>
                        <td>Paid</td>
                        <td>:</td>
                        <td class="text-right">${validator.unescape(settings.symbol)} ${moneyFormat(
                          Math.abs(paid).toFixed(2),
                        )}</td>
                    </tr>
                    <tr>
                        <td>Change</td>
                        <td>:</td>
                        <td class="text-right">${validator.unescape(settings.symbol)} ${moneyFormat(
                          Math.abs(change).toFixed(2),
                        )}</td>
                    </tr>
                    <tr>
                        <td>Method</td>
                        <td>:</td>
                        <td class="text-right">${type}</td>
                    </tr>`;
      }

      if (settings.charge_tax) {
        tax_row = `<tr>
                    <td>VAT(${validator.unescape(settings.percentage)})% </td>
                    <td>:</td>
                    <td class="text-right">${validator.unescape(settings.symbol)} ${moneyFormat(
                      parseFloat(totalVat).toFixed(2),
                    )}</td>
                </tr>`;
      }

      if (status == 0) {
        if ($("#customer").val() == 0 && $("#refNumber").val() == "") {
          notiflix.Report.warning(
            "Reference Required!",
            "You either need to select a customer <br> or enter a reference!",
            "Ok",
          );
          return;
        }
      }

      $(".loading").show();

      if (holdOrder != 0) {
        orderNumber = holdOrder;
        method = "PUT";
      } else {
        orderNumber = pendingSale ? pendingSale.id : Date.now()*1000+Math.floor(Math.random()*1000);
        method = "POST";
      }

      let logo=imageURL(settings.img);

      receipt = `<div style="font-size: 10px">                            
        <p style="text-align: center;">
        ${
          checkFileExists(logo)
            ? `<img style='max-width: 50px' src='${logo}' /><br>`
            : ``
        }
            <span style="font-size: 22px;">${safe(plain(settings.store))}</span> <br>
            ${safe(plain(settings.address_one))} <br>
            ${safe(plain(settings.address_two))} <br>
            ${
              validator.unescape(settings.contact) != "" ? "Tel: " + validator.unescape(settings.contact) + "<br>" : ""
            } 
            ${validator.unescape(settings.tax) != "" ? "Vat No: " + validator.unescape(settings.tax) + "<br>" : ""} 
        </p>
        <hr>
        <left>
            <p>
            Order No : ${orderNumber} <br>
            Ref No : ${refNumber == "" ? orderNumber : _.escape(refNumber)} <br>
            Customer : ${
              customer == 0 ? "Walk in customer" : _.escape(customer.name)
            } <br>
            Cashier : ${safe(user.fullname)} <br>
            Date : ${date}<br>
            </p>

        </left>
        <hr>
        <table width="90%">
            <thead>
            <tr>
                <th>Item</th>
                <th>Qty</th>
                <th class="text-right">Price</th>
            </tr>
            </thead>
            <tbody>
             ${items}                
            <tr><td colspan="3"><hr></td></tr>
            <tr>                        
                <td><b>Subtotal</b></td>
                <td>:</td>
                <td class="text-right"><b>${validator.unescape(settings.symbol)}${moneyFormat(
                  subTotal.toFixed(2),
                )}</b></td>
            </tr>
            <tr>
                <td>Discount</td>
                <td>:</td>
                <td class="text-right">${
                  discount > 0
                    ? validator.unescape(settings.symbol) +
                      moneyFormat(parseFloat(discount).toFixed(2))
                    : ""
                }</td>
            </tr>
            ${tax_row}
            <tr>
                <td><h5>Total</h5></td>
                <td><h5>:</h5></td>
                <td class="text-right">
                    <h5>${validator.unescape(settings.symbol)} ${moneyFormat(
                      parseFloat(orderTotal).toFixed(2),
                    )}</h3>
                </td>
            </tr>
            ${payment == 0 ? "" : payment}
            </tbody>
            </table>
            <br>
            <hr>
            <br>
            <p style="text-align: center;">
             ${safe(plain(settings.footer))}
             </p>
            </div>`;

      if (status == 3) {
        if (cart.length > 0) {
          printJS({ printable: DOMPurify.sanitize(receipt,{ALLOW_UNKNOWN_PROTOCOLS:true}), type: "raw-html" });

          $(".loading").hide();
          return;
        } else {
          $(".loading").hide();
          return;
        }
      }

      pendingSale = {id:orderNumber,token:pendingSale?.token || crypto.randomUUID()};
      checkoutPending = true; checkoutInFlight = true; saveDraft();
      $("#confirmPayment,#payButton,#hold").prop("disabled",true);
      let data = {
        checkout_token: pendingSale.token,
        order: orderNumber,
        ref_number: refNumber,
        discount: discount,
        customer: customer,
        status: status,
        subtotal: parseFloat(subTotal).toFixed(2),
        tax: totalVat,
        order_type: 1,
        items: cart,
        date: currentTime,
        payment_type: type,
        payment_info: paymentReference,
        total: orderTotal,
        paid: paid,
        change: change,
        _id: orderNumber,
        till: platform.till,
        mac: platform.mac,
        user: user.fullname,
        user_id: user._id,
      };

      $.ajax({
        url: api + "new",
        type: method,
        data: JSON.stringify(data),
        contentType: "application/json; charset=utf-8",
        cache: false,
        processData: false,
        success: function (data) {
          resetCart();$("#refund-panel").remove();
          receipt=makeReceipt(data);
          $("#viewTransaction").html("");
          $("#viewTransaction").html(receipt);
          $("#orderModal").modal("show");
          loadProducts();
          loadCustomers();
          $(".loading").hide();
          $("#dueModal").modal("hide");
          $("#paymentModel").modal("hide");
          $(this).getHoldOrders();
          $(this).getCustomerOrders();
          $(this).renderTable(cart);
        },

        error: function (data) {
          $(".loading").hide();
          if ([400,404,409].includes(data.status)) { pendingSale=null; saveDraft(); }
          notiflix.Report.failure(
            "Sale not confirmed",
            data.responseJSON?.error || "Your cart is retained. Refresh to check whether the sale was saved before retrying.",
            "Ok",
          );
        },
        complete: function () {
          checkoutInFlight = false; checkoutPending = !!pendingSale;
          $("#confirmPayment,#payButton,#hold").prop("disabled",checkoutPending);
        }
      });
    };

    $.get(api + "on-hold", function (data) {
      holdOrderList = data;
      holdOrderlocation.empty();
      // clearInterval(dotInterval);
      $(this).renderHoldOrders(holdOrderList, holdOrderlocation, 1);
    });

    $.fn.getHoldOrders = function () {
      $.get(api + "on-hold", function (data) {
        holdOrderList = data;
        clearInterval(dotInterval);
        holdOrderlocation.empty();
        $(this).renderHoldOrders(holdOrderList, holdOrderlocation, 1);
      });
    };

    $.fn.renderHoldOrders = function (data, renderLocation, orderType) {
      $.each(data, function (index, order) {
        $(this).calculatePrice(order);
        renderLocation.append(
          $("<div>", {
            class:
              orderType == 1 ? "col-md-3 order" : "col-md-3 customer-order",
          }).append(
            $("<a>").append(
              $("<div>", { class: "card-box order-box" }).append(
                $("<p>").append(
                  $("<b>", { text: "Ref :" }),
                  $("<span>", { text: order.ref_number, class: "ref_number" }),
                  $("<br>"),
                  $("<b>", { text: "Price :" }),
                  $("<span>", {
                    text: order.total,
                    class: "label label-info",
                    style: "font-size:14px;",
                  }),
                  $("<br>"),
                  $("<b>", { text: "Items :" }),
                  $("<span>", { text: order.items.length }),
                  $("<br>"),
                  $("<b>", { text: "Customer :" }),
                  $("<span>", {
                    text:
                      order.customer != 0
                        ? order.customer.name
                        : "Walk in customer",
                    class: "customer_name",
                  }),
                ),
                $("<button>", {
                  class: "btn btn-danger del",
                  onclick:
                    "$(this).deleteOrder(" + index + "," + orderType + ")",
                }).append($("<i>", { class: "fa fa-trash" })),

                $("<button>", {
                  class: "btn btn-default",
                  onclick:
                    "$(this).orderDetails(" + index + "," + orderType + ")",
                }).append($("<span>", { class: "fa fa-shopping-basket" })),
              ),
            ),
          ),
        );
      });
    };

    $.fn.calculatePrice = function (data) {
      totalPrice = 0;
      $.each(data.items || data.products || [], function (index, product) {
        totalPrice += product.price * product.quantity;
      });

      totalPrice = Number(data.total || 0).toFixed(2);

      return totalPrice;
    };

    $.fn.orderDetails = function (index, orderType, confirmed=false) {
      if(cart.length&&!confirmed){notiflix.Confirm.show("Replace draft?","Opening this held order will replace the current cart.","Open order","Keep draft",()=>$(document).orderDetails(index,orderType,true));return}
      $("#refNumber").val("");

      if (checkoutPending || !restoreDraft) return;
      if (orderType == 1) {
        $("#inputDiscount").val(holdOrderList[index].discount || 0);
        $("#refNumber").val(holdOrderList[index].ref_number);

        selectCustomer(holdOrderList[index].customer);
        holdOrder = holdOrderList[index]._id;
        cart = [];
        $.each(holdOrderList[index].items, function (index, product) {
          item = {
            ...product,
            id: product.id,
            product_name: product.product_name,
            sku: product.sku,
            price: product.price,
            quantity: product.quantity,
          };
          cart.push(item);
        });
      } else if (orderType == 2) {
        $("#inputDiscount").val(customerOrderList[index].discount || 0);
        $("#refNumber").val("");

        selectCustomer(customerOrderList[index].customer);
        holdOrder = customerOrderList[index]._id;
        cart = [];
        $.each(customerOrderList[index].items, function (index, product) {
          item = {
            ...product,
            id: product.id,
            product_name: product.product_name,
            sku: product.sku,
            price: product.price,
            quantity: product.quantity,
          };
          cart.push(item);
        });
      }
      pendingSale = null;
      $(this).renderTable(cart);
      $("#holdOrdersModal").modal("hide");
      $("#customerModal").modal("hide");
    };

    $.fn.deleteOrder = function (index, type) {
      switch (type) {
        case 1:
          deleteId = holdOrderList[index]._id;
          break;
        case 2:
          deleteId = customerOrderList[index]._id;
      }

      let data = {
        orderId: deleteId,
      };
      let diagOptions = {
        title: "Delete order?",
        text: "This will delete the order. Are you sure you want to delete!",
        icon: "warning",
        showCancelButton: true,
        okButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        okButtonText: "Yes, delete it!",
        cancelButtonText: "Cancel",
      };

      notiflix.Confirm.show(
        diagOptions.title,
        diagOptions.text,
        diagOptions.okButtonText,
        diagOptions.cancelButtonText,
        () => {
          $.ajax({
            url: api + "delete",
            type: "POST",
            data: JSON.stringify(data),
            contentType: "application/json; charset=utf-8",
            cache: false,
            success: function (data) {
              $(this).getHoldOrders();
              $(this).getCustomerOrders();

              notiflix.Report.success(
                "Deleted!",
                "You have deleted the order!",
                "Ok",
              );
            },
            error: function (data) {
              $(".loading").hide();
            },
          });
        },
      );
    };

    $.fn.getCustomerOrders = function () {
      $.get(api + "customer-orders", function (data) {
        //clearInterval(dotInterval);
        customerOrderList = data;
        customerOrderLocation.empty();
        $(this).renderHoldOrders(customerOrderList, customerOrderLocation, 2);
      });
    };

    $("#saveCustomer").on("submit", function (e) {
      e.preventDefault();

      let custData = {
        name: $("#userName").val(),
        phone: $("#phoneNumber").val(),
        email: $("#emailAddress").val(),
        address: $("#userAddress").val(),
      };

      $.ajax({
        url: api + "customers/customer",
        type: "POST",
        data: JSON.stringify(custData),
        contentType: "application/json; charset=utf-8",
        cache: false,
        processData: false,
        success: function (data) {
          custData=data;
          $("#newCustomer").modal("hide");
          notiflix.Report.success(
            "Customer added!",
            "Customer added successfully!",
            "Ok",
          );
          $("#customer option:selected").removeAttr("selected");
          $("#customer").append(
            $("<option>", {
              text: custData.name,
              value: JSON.stringify({id:custData._id,name:custData.name}),
              selected: "selected",
            }),
          );

          $("#customer")
            .val(JSON.stringify({id:custData._id,name:custData.name}))
            .trigger("chosen:updated");
        },
        error: function (data) {
          $("#newCustomer").modal("hide");
          notiflix.Report.failure(
            "Error",
            "Something went wrong please try again",
            "Ok",
          );
        },
      });
    });

    $("#confirmPayment").hide();

    $("#mpesaInfo").hide();

    $("#paymentModel").on("show.bs.modal",()=>{$("#payment,#paymentText,#paymentInfo").val("");$("#cash").trigger("click");$("#confirmPayment").hide()});
    $("#payment").on("input", function () {
      $(this).calculateChange();
    });
    $("#confirmPayment").on("click", function () {
      if ($("#payment").val() == "") {
        notiflix.Report.warning(
          "Nope!",
          "Please enter the amount that was paid!",
          "Ok",
        );
      } else {
        $(this).submitDueOrder(1);
      }
    });

    $("#transactions").on("click", function () {
      activeSection = "ledger"; saveWorkspace({section:activeSection});
      loadTransactions();

      $("#pos_view").hide();
      $("#transactions_view").show();
      $("#transactions, #pointofsale").removeClass("active");
      $(this).addClass("active");
    });

    $("#pointofsale").on("click", function () {
      activeSection = "pos"; saveWorkspace({section:activeSection});
      $("#pos_view").show();
      $("#transactions_view").hide();
      $("#transactions, #pointofsale").removeClass("active");
      $(this).addClass("active");
    });

    $("#viewRefOrders").on("click", function () {
      setTimeout(function () {
        $("#holdOrderInput").focus();
      }, 500);
    });

    $("#viewCustomerOrders").on("click", function () {
      setTimeout(function () {
        $("#holdCustomerOrderInput").focus();
      }, 500);
    });

    $("#newProductModal").on("click", function () {
      $("#saveProduct").get(0).reset();
      $("#current_img").text("");
    });

    $("#saveProduct").submit(function (e) {
      e.preventDefault();

      $(this).attr("action", api + "inventory/product");
      $(this).attr("method", "POST");

      $(this).ajaxSubmit({
        success: function (response) {
          $("#saveProduct").get(0).reset();
          $("#current_img").text("");

          loadProducts();
          diagOptions = {
            title: "Product Saved",
            text: "Select an option below to continue.",
            okButtonText: "Add another",
            cancelButtonText: "Close",
          };

          notiflix.Confirm.show(
            diagOptions.title,
            diagOptions.text,
            diagOptions.okButtonText,
            diagOptions.cancelButtonText,
            ()=>{},
            () => {
              $("#newProduct").modal("hide");
            },
          );
        },
        //error for product
       error: function (jqXHR,textStatus, errorThrown) {
      console.error(jqXHR.responseJSON.message);
      notiflix.Report.failure(
        jqXHR.responseJSON.error,
        jqXHR.responseJSON.message,
        "Ok",
      );
      }

      });
    });

    $("#saveCategory").submit(function (e) {
      e.preventDefault();

      if ($("#category_id").val() == "") {
        method = "POST";
      } else {
        method = "PUT";
      }

      $.ajax({
        type: method,
        url: api + "categories/category",
        data: $(this).serialize(),
        success: function (data, textStatus, jqXHR) {
          $("#saveCategory").get(0).reset();
          loadCategories();
          loadProducts();
          diagOptions = {
            title: "Category Saved",
            text: "Select an option below to continue.",
            okButtonText: "Add another",
            cancelButtonText: "Close",
          };

          notiflix.Confirm.show(
            diagOptions.title,
            diagOptions.text,
            diagOptions.okButtonText,
            diagOptions.cancelButtonText,
            ()=>{},

            () => {
                $("#newCategory").modal("hide");
            },
          );
        },
      });
    });

    $.fn.editProduct = function (index) {
      $("#Products").modal("hide");

      $("#category option")
        .filter(function () {
          return $(this).val() == allProducts[index].category;
        })
        .prop("selected", true);

      $("#productName").val(plain(allProducts[index].name));
      $("#product_price").val(allProducts[index].price);
      $("#product_cost").val(allProducts[index].cost ?? "");
      $("#quantity").val(allProducts[index].quantity);
      $("#barcode").val(allProducts[index].barcode || allProducts[index]._id);
      $("#expirationDate").val(allProducts[index].expirationDate);
      $("#minStock").val(allProducts[index].minStock || 1);
      $("#product_id").val(allProducts[index]._id);
      $("#originalQuantity").val(allProducts[index].quantity);
      $("#img").val(allProducts[index].img);

      if (allProducts[index].img != "") {
        $("#imagename").hide();
        $("#current_img").html(
          `<img src="${imageURL(allProducts[index].img)}" alt="">`,
        );
        $("#rmv_img").show();
      }

      $("#stock").prop("checked",Number(allProducts[index].stock)===0);

      $("#newProduct").modal("show");
    };

    $("#userModal").on("hide.bs.modal", function () {
      $(".perms").hide();
    });

    $.fn.editUser = function (index) {
      ownUserEdit=false;$("#current-password-group").hide();$("#saveUser").get(0).reset();
      user_index = index;

      $("#Users").modal("hide");

      $(".perms").show();

      $("#user_id").val(allUsers[index]._id);
      $("#fullname").val(allUsers[index].fullname);
      $("#username").val(validator.unescape(allUsers[index].username));
      $("#password").attr("placeholder", "New Password");
    

      for (const perm of permissions) {
        var el = "#" + perm;
        if (allUsers[index][perm] == 1) {
          $(el).prop("checked", true);
        } else {
          $(el).prop("checked", false);
        }
      }

      $("#userModal").modal("show");
    };

    $.fn.editCategory = function (index) {
      $("#Categories").modal("hide");
      $("#categoryName").val(allCategories[index].name);
      $("#category_id").val(allCategories[index]._id);
      Drawers.setPicker(allCategories[index].icon, allCategories[index].color);
      $("#newCategory").modal("show");
    };

    $.fn.deleteProduct = function (id) {
      diagOptions = {
        title: "Are you sure?",
        text: "You are about to delete this product.",
        okButtonText: "Yes, delete it!",
        cancelButtonText: "Cancel",
      };

      notiflix.Confirm.show(
        diagOptions.title,
        diagOptions.text,
        diagOptions.okButtonText,
        diagOptions.cancelButtonText,
        () => {
          $.ajax({
            url: api + "inventory/product/" + id,
            type: "DELETE",
            success: function (result) {
              loadProducts();
              notiflix.Report.success("Done!", "Product deleted", "Ok");
            },
          });
        },
      );
    };

    $.fn.deleteUser = function (id) {
      diagOptions = {
        title: "Are you sure?",
        text: "You are about to delete this user.",
        cancelButtonColor: "#d33",
        okButtonText: "Yes, delete!",
      };

      notiflix.Confirm.show(
        diagOptions.title,
        diagOptions.text,
        diagOptions.okButtonText,
        diagOptions.cancelButtonText,
        () => {
          $.ajax({
            url: api + "users/user/" + id,
            type: "DELETE",
            success: function (result) {
              loadUserList();
              notiflix.Report.success("Done!", "User deleted", "Ok");
            },
          });
        },
      );
    };

    $.fn.deleteCategory = function (id) {
      diagOptions = {
        title: "Are you sure?",
        text: "You are about to delete this category.",
        okButtonText: "Yes, delete it!",
      };

      notiflix.Confirm.show(
        diagOptions.title,
        diagOptions.text,
        diagOptions.okButtonText,
        diagOptions.cancelButtonText,
        () => {
          $.ajax({
            url: api + "categories/category/" + id,
            type: "DELETE",
            success: function (result) {
              loadCategories();
              notiflix.Report.success("Done!", "Category deleted", "Ok");
            },
          });
        },
      );
    };

    $("#productModal").on("click", function () {
      loadProductList();
    });

    $("#usersModal").on("click", function () {
      loadUserList();
    });

    $("#categoryModal").on("click", function () {
      loadCategoryList();
    });

    function loadUserList() {
      let counter = 0;
      let user_list = "";
      $("#user_list").empty();
      $("#userList").DataTable().destroy();

      $.get(api + "users/all", function (users) {
        allUsers = [...users];

        users.forEach((user, index) => {
          state = [];
          let class_name = "", login_status = "", login_time = "";

          if (user.status) {
            state = user.status.split("_");
            login_status = state[0];
            login_time = state[1];

            switch (login_status) {
              case "Logged In":
                class_name = "btn-default";

                break;
              case "Logged Out":
                class_name = "btn-light";
                break;
            }
          }

          counter++;
          user_list += `<tr>
            <td>${safe(user.fullname)}</td>
            <td>${safe(user.username)}</td>
            <td class="${class_name}">${
              state.length > 0 ? login_status : ""
            } <br><small> ${state.length > 0 ? login_time : ""}</small></td>
            <td>${
              user._id == 1
                ? '<span class="btn-group"><button class="btn btn-dark"><i class="fa fa-edit"></i></button><button class="btn btn-dark"><i class="fa fa-trash"></i></button></span>'
                : '<span class="btn-group"><button onClick="$(this).editUser(' +
                  index +
                  ')" class="btn btn-warning"><i class="fa fa-edit"></i></button><button onClick="$(this).deleteUser(' +
                  user._id +
                  ')" class="btn btn-danger"><i class="fa fa-trash"></i></button></span>'
            }</td></tr>`;

          if (counter == users.length) {
            $("#user_list").html(user_list);

            $("#userList").DataTable({
              order: [[1, "desc"]],
              autoWidth: false,
              info: true,
              JQueryUI: true,
              ordering: true,
              paging: false,
            });
          }
        });
      });
    }

    function loadProductList() {
      let products = [...allProducts];
      let product_list = "";
      let counter = 0;
      $("#product_list").empty();
      $("#productList").DataTable().destroy();

      products.forEach((product, index) => {
        counter++;

        let category = allCategories.filter(function (category) {
          return category._id == product.category;
        });

        product.stockAlert = "";
        const todayDate = moment();
        const expiryDate = moment(product.expirationDate, DATE_FORMAT);

        //show stock status indicator
        const stockStatus = getStockStatus(Number(product.quantity)||0,Number(product.minStock)||0);
          if(stockStatus<=0)
          {
          if (stockStatus === 0) {
            product.stockStatus = "No Stock";
            icon = "fa fa-exclamation-triangle";
          }
          if (stockStatus === -1) {
            product.stockStatus = "Low Stock";
            icon = "fa fa-caret-down";
          }

          product.stockAlert = `<p class="text-danger"><small><i class="${icon}"></i> ${product.stockStatus}</small></p>`;
        }
        //calculate days to expiry
        product.expiryAlert = "";
        if (!isExpired(expiryDate)) {
          const diffDays = daysToExpire(expiryDate);

          if (diffDays > 0 && diffDays <= 30) {
            var days_noun = diffDays > 1 ? "days" : "day";
            icon = "fa fa-clock-o";
            product.expiryStatus = `${diffDays} ${days_noun} left`;
            product.expiryAlert = `<p class="text-danger"><small><i class="${icon}"></i> ${product.expiryStatus}</small></p>`;
          }
        } else {
          icon = "fa fa-exclamation-triangle";
          product.expiryStatus = "Expired";
          product.expiryAlert = `<p class="text-danger"><small><i class="${icon}"></i> ${product.expiryStatus}</small></p>`;
        }

        if(product.img==="")
        {
          product_img=default_item_img;
        }
        else
        {
          product_img = imageURL(product.img);
          product_img = checkFileExists(product_img)
          ? product_img
          : default_item_img;
        }
        
        //render product list
        product_list +=
          `<tr>
            <td><img id="` +
          product._id +
          `"></td>
            <td>${product.img !== "" && product_img !== default_item_img ? `<img class="thumb" src="${product_img}" alt="">` : Drawers.ico(Drawers.look(product.category).icon, Drawers.look(product.category).color)}</td>
            <td>${safe(plain(product.name))}
            ${product.expiryAlert}</td>
            <td>${safe(plain(settings.symbol))}${safe(product.price)}</td>
            <td>${product.stock == 1 ? safe(product.quantity) : "N/A"}
            ${product.stockAlert}
            </td>
            <td>${safe(product.expirationDate)}</td>
            <td>${Drawers.catLabel(product.category)}</td>
            <td class="nobr"><span class="btn-group"><button onClick="$(this).editProduct(${index})" class="btn btn-warning btn-sm"><i class="fa fa-edit"></i></button><button onClick="$(this).deleteProduct(${
              product._id
            })" class="btn btn-danger btn-sm"><i class="fa fa-trash"></i></button></span></td></tr>`;

        if (counter == allProducts.length) {
          $("#product_list").html(product_list);

          products.forEach((product) => {
            let bcode = product.barcode || product._id;
            try { JsBarcode(document.getElementById(String(product._id)), String(bcode), { width:2,height:25,fontSize:14 }); } catch (e) { console.warn("Invalid barcode for product",product._id); }
          });
        }
      });

      $("#productList").DataTable({
        order: [[1, "desc"]],
        autoWidth: false,
        info: true,
        JQueryUI: true,
        ordering: true,
        paging: false,
        dom: "Bfrtip",
        buttons: [
          {
            extend: "pdfHtml5",
            className: "btn btn-light", // Custom class name
            text: " Download PDF", // Custom text
            filename: "product_list.pdf", // Default filename
          },
        ],
      });
    }

    function loadCategoryList() {
      let category_list = "";
      let counter = 0;
      $("#category_list").empty();
      $("#categoryList").DataTable().destroy();

      allCategories.forEach((category, index) => {
        counter++;

        category_list += `<tr>
     
            <td>${Drawers.chip(category)}</td>
            <td><span class="btn-group"><button onClick="$(this).editCategory(${index})" class="btn btn-warning"><i class="fa fa-edit"></i></button><button onClick="$(this).deleteCategory(${category._id})" class="btn btn-danger"><i class="fa fa-trash"></i></button></span></td></tr>`;
      });

      if (counter == allCategories.length) {
        $("#category_list").html(category_list);
        $("#categoryList").DataTable({
          autoWidth: false,
          info: true,
          JQueryUI: true,
          ordering: true,
          paging: false,
        });
      }
    }


    $("#log-out").on("click", function () {
      const diagOptions = {
        title: "Are you sure?",
        text: "You are about to log out.",
        cancelButtonColor: "#3085d6",
        okButtonText: "Logout",
      };

      notiflix.Confirm.show(
        diagOptions.title,
        diagOptions.text,
        diagOptions.okButtonText,
        diagOptions.cancelButtonText,
        () => {
          $.post(api + "users/logout", {}, function (data) {
            storage.delete("auth");
            storage.delete("user");
            ipcRenderer.send("app-reload", "");
          });
        },
      );
    });

    $("#settings_form").on("submit", function (e) {
      e.preventDefault();
      let formData = $(this).serializeObject();
      

      api = "http://" + host + ":" + port + "/api/";


      const appChoice = $("#app").find("option:selected").text();
    
      formData["app"] = appChoice;

      formData["till"] = Math.max(1,Math.min(9999,Number($("#local-till").val())||1));

      // Update application field in settings form
      let $appField = $("#settings_form input[name='app']");
      let $hiddenAppField = $('<input>', {
        type: 'hidden',
        name: 'app',
        value: formData.app
    });
        $appField.length 
            ? $appField.val(formData.app) 
            : $("#settings_form").append($hiddenAppField);


      if (!Number.isFinite(Number(formData.percentage)) || Number(formData.percentage)<0 || Number(formData.percentage)>100) {
        notiflix.Report.warning(
          "Oops!",
          "Please make sure the tax value is a number",
          "Ok",
        );
      } else {
        $(this).attr("action", api + "settings/post");
        $(this).attr("method", "POST");

        $(this).ajaxSubmit({
          success: function () {
            storage.set("settings", formData);
            ipcRenderer.send("app-reload", "");
          },
          error: function (jqXHR) {
            console.error(jqXHR.responseJSON?.message || jqXHR.statusText);
            notiflix.Report.failure(
              jqXHR.responseJSON?.error || "Request failed",
              jqXHR.responseJSON?.message || "Please try again",
              "Ok",
            );
      }
    });
    }
  });

    $("#net_settings_form").on("submit",function(e){e.preventDefault();notiflix.Notify.warning("Use POS Link to connect tills. Legacy central network mode is disabled for security.");});
    $("#saveUser").on("submit",function(e){
      e.preventDefault();
      const formData=$(this).serializeObject();
      if(formData.password!==formData.pass){notiflix.Notify.failure("Passwords do not match.");return}
      if(ownUserEdit&&formData.password&&!formData.current){notiflix.Notify.failure("Enter your current password.");return}
      $.ajax({url:api+"users/post",type:"POST",data:JSON.stringify(formData),contentType:"application/json",
        success:()=>{if(ownUserEdit){if(formData.password)expireSession();else ipcRenderer.send("app-reload")}else{$("#userModal").modal("hide");loadUserList();$("#Users").modal("show");notiflix.Notify.success("User details saved.")}},
        error:xhr=>notiflix.Notify.failure(xhr.responseJSON?.error||"Unable to save user.")});
    });
    $("#app").on("change",function(){$("#net_settings_form").hide();$("#settings_form").show()});
    $("#cashier").on("click",function(){
      ownUserEdit=true;$("#saveUser").get(0).reset();$("#current-password-group").show();$(".perms").hide();
      $("#user_id").val(user._id);$("#fullname").val(user.fullname);$("#username").val(plain(user.username));$("#userModal").modal("show");
    });
    $("#add-user").on("click",function(){
      ownUserEdit=false;$("#current-password-group").hide();$(".perms").show();$("#saveUser").get(0).reset();$("#userModal").modal("show");
    });
    $("#settings").on("click", function () {
      if (platform.app == "Network Point of Sale Terminal") {
        $("#net_settings_form").show(500);
        $("#settings_form").hide(500);

        $("#ip").val(platform.ip);
        $("#till").val(platform.till);



        $("#app option")
          .filter(function () {
            return $(this).text() == platform.app;
          })
          .prop("selected", true);
      } else {
        $("#net_settings_form").hide(500);
        $("#settings_form").show(500);

        if (!settings) { $("#settings_id").val(""); return; }
        $("#settings_id").val("1");$("#local-till").val(platform.till||1);
        $("#store").val(validator.unescape(settings.store));
        $("#address_one").val(validator.unescape(settings.address_one));
        $("#address_two").val(validator.unescape(settings.address_two));
        $("#contact").val(validator.unescape(settings.contact));
        $("#tax").val(validator.unescape(settings.tax));
        $("#symbol").val(validator.unescape(settings.symbol));
        $("#percentage").val(validator.unescape(settings.percentage));
        $("#footer").val(validator.unescape(settings.footer));
        $("#logo_img").val(validator.unescape(settings.img));
        $("#charge_tax").prop("checked",!!settings.charge_tax);
        if (validator.unescape(settings.img) != "") {
          $("#logoname").hide();
          $("#current_logo").html(
            `<img src="${imageURL(settings.img)}" alt="">`,
          );
          $("#rmv_logo").show();
        }

        $("#app option")
          .filter(function () {
            return $(this).text() == validator.unescape(settings.app);
          })
          .prop("selected", true);
      }
    });
    }).fail(function () {
      $(".loading").hide();
      notiflix.Report.failure("Connection error","Store data was not loaded. Refresh to retry; no records have been reset.","OK");
    });
 }); 

  $("#rmv_logo").on("click", function () {
    $("#remove_logo").val("1");
    // $("#logo_img").val('');
    $("#current_logo").hide(500);
    $(this).hide(500);
    $("#logoname").show(500);
  });

  $("#rmv_img").on("click", function () {
    $("#remove_img").val("1");
    // $("#img").val('');
    $("#current_img").hide(500);
    $(this).hide(500);
    $("#imagename").show(500);
  });
}

$.fn.print = function () {
  printJS({ printable: DOMPurify.sanitize(receipt,{ALLOW_UNKNOWN_PROTOCOLS:true}), type: "raw-html" });
};

function loadTransactions() {
  if (!settings) return;
  const generation = ++ledgerGeneration;
  if (ledgerRequest) ledgerRequest.abort();
  const f = reportParams();
  const sym = validator.unescape(settings.symbol);
  const format = v => sym + Number(v).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
  const clean = v => _.escape(String(v ?? ""));
  function draw(transactions) {
    if ($.fn.dataTable.isDataTable("#transactionList")) $("#transactionList").DataTable().destroy();
    allTransactions = transactions;
    const r = SalesReport.buildReport(transactions,allProducts,allCategories);
    $("#total_sales #counter").text(format(r.summary.totalRevenue));
    $("#total_transactions #counter").text(r.summary.totalTransactions);
    $("#total_items #counter").text(r.summary.totalItemsSold);
    $("#total_products #counter").text(r.products.length);
    $("#product_sales").html(r.products.sort((a,b)=>b.totalQuantity-a.totalQuantity).map(p => {
      const product = allProducts.find(i => String(i._id) === p.id);
      return `<tr><td>${clean(validator.unescape(p.name))}</td><td>${p.totalQuantity}</td><td>${product && product.stock == 1 ? clean(product.quantity) : "N/A"}</td><td>${format(p.totalRevenue)}</td></tr>`;
    }).join(""));
    $("#transaction_list").html(transactions.map((t,i)=>`<tr>
        <td>${clean(t.order)}</td><td class="nobr">${moment(t.date).format("DD-MMM-YYYY HH:mm:ss")}</td>
        <td>${format(t.total)}</td><td>${t.paid === "" || t.paid == null ? "" : format(t.paid)}</td>
        <td>${t.change === "" || t.change == null ? "" : format(Math.abs(Number(t.change)))}</td>
        <td>${clean(t.payment_type)}${t.payment_type===paymentMethods.MPESA&&t.payment_info?' <small class="text-muted">'+clean(t.payment_info)+'</small>':''}</td><td>${clean(t.till)}</td><td>${clean(t.user)}</td>
        <td><button onClick="$(this).viewTransaction(${i})" class="btn btn-info"><i class="fa fa-search-plus"></i></button></td></tr>`).join(""));
    $("#transactionList").DataTable({order:[[1,"desc"]],autoWidth:false,info:true,ordering:true,paging:true,dom:"Bfrtip",buttons:["csv","excel","pdf"],language:{emptyTable:"No transactions within the selected criteria."}});
    // Keep selectors stable even when current filters return no results.
    const cashiers = new Map(allUsers.map(u=>[String(u._id),u.fullname]));
    for (const t of transactions) cashiers.set(String(t.user_id),t.user || cashiers.get(String(t.user_id)) || "Unknown cashier");
    const tills = new Set(transactions.map(t=>String(t.till)));
    for (const o of $("#tills option").toArray()) if (o.value !== "0") tills.add(o.value);
    if (String(by_till)!=="0") tills.add(String(by_till));
    if (String(by_user)!=="0" && !cashiers.has(String(by_user))) cashiers.set(String(by_user),"Cashier "+by_user);
    $("#users").empty().append($("<option>",{value:"0",text:"All"}));
    for (const [id,name] of cashiers) $("#users").append($("<option>",{value:id,text:name}));
    $("#users").val(String(by_user));
    $("#tills").empty().append($("<option>",{value:"0",text:"All"}));
    for (const till of tills) if (till !== "undefined" && till !== "0") $("#tills").append($("<option>",{value:till,text:till}));
    $("#tills").val(String(by_till));
  }
  $("#ledger-status").text("Loading transactions…");
  ledgerRequest = $.get(api+"by-date",f).done(function(transactions) {
    if (generation !== ledgerGeneration) return;
    draw(transactions);
    $("#ledger-status").text(f.status == 0 ? "Unpaid orders — excluded from paid-sales Insights." : "");
  }).fail(function(xhr,status) {
    if (status === "abort" || generation !== ledgerGeneration) return;
    draw([]);
    $("#total_sales #counter,#total_transactions #counter,#total_items #counter,#total_products #counter").text("—");
    $("#ledger-status").text("Could not load ledger. Return to Ledger or refresh to retry.");
  });
}
function makeReceipt(tx){
 const r=tx.receipt_settings||settings||{}, sym=safe(plain(r.symbol)),fmt=n=>sym+Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
 const logo=imageURL(r.img),lines=(tx.items||tx.products||[]).map(i=>'<tr><td>'+safe(plain(i.product_name||i.name))+'</td><td>'+safe(i.quantity)+'</td><td class="text-right">'+fmt(i.price)+'</td></tr>').join("");
 const old=!tx.receipt_settings,gross=old?Number(tx.subtotal||0)+Number(tx.discount||0):Number(tx.subtotal||0);
 const row=(label,value)=>'<tr><td>'+label+'</td><td></td><td class="text-right">'+value+'</td></tr>';
 const html='<div style="font-size:12px"><p style="text-align:center">'+(logo?'<img src="'+safe(logo)+'" style="max-width:50px"><br>':'')+'<strong>'+safe(plain(r.store))+'</strong><br>'+safe(plain(r.address_one))+'<br>'+safe(plain(r.address_two))+'<br>'+safe(plain(r.contact))+'</p><hr><p>'+(tx.kind==='refund'?'REFUND of '+safe(tx.refund_order):'Invoice: '+safe(tx.order))+'<br>Ref: '+safe(tx.ref_number||tx.order)+'<br>Customer: '+safe(tx.customer?.name||'Walk in customer')+'<br>Cashier: '+safe(tx.user)+'<br>Date: '+moment(tx.date).format('DD MMM YYYY HH:mm:ss')+(old?'<br>Legacy receipt: current store settings used where no snapshot exists.':'')+'</p><table width="100%"><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th></tr></thead><tbody>'+lines+row('Subtotal',fmt(gross))+row('Discount',fmt(tx.discount))+row('VAT',fmt(tx.tax))+row('<b>Total</b>','<b>'+fmt(tx.total)+'</b>')+row('Paid',tx.paid===''?'':fmt(tx.paid))+row('Change',tx.change===''?'':fmt(tx.change))+row('Method',safe(tx.payment_type))+(tx.payment_type===paymentMethods.MPESA&&tx.payment_info?row('M-PESA receipt code',safe(tx.payment_info)):'')+'</tbody></table><hr><p>'+safe(plain(r.footer))+'</p></div>';
 return DOMPurify.sanitize(html,{ALLOW_UNKNOWN_PROTOCOLS:true});
}
$.fn.viewTransaction=function(index){
 transaction_index=index;const tx=allTransactions[index];receipt=makeReceipt(tx);
 $("#viewTransaction").html(receipt);$("#orderModal").modal("show");
 $("#refund-panel").remove();
 if(Number(user._id)===1&&Number(tx.status)===1&&tx.kind!=='refund'){
   const panel=$("<div>",{id:"refund-panel",class:"form-group"});
   $("<button>",{class:"btn btn-warning",text:"Refund sale"}).appendTo(panel).on("click",function(){
     $(this).remove();
     panel.append($("<label>",{text:"Reason for full refund"}),$("<input>",{class:"form-control",id:"refund-reason",maxlength:250,placeholder:"Required"}),$("<p>",{text:"Refund recorded only. Return money through the original payment method. No stock is returned automatically."}),$("<button>",{class:"btn btn-danger",text:"Confirm full refund"}).on("click",()=>{
       const reason=$("#refund-reason").val();if(!reason.trim()){notiflix.Notify.failure("Enter a reason.");return}
       notiflix.Confirm.show("Confirm refund","Record a full reversal? This cannot be undone.","Refund","Cancel",()=>$.ajax({url:api+"refund",method:"POST",contentType:"application/json",data:JSON.stringify({orderId:tx._id,reason,restock:false}),success:()=>{$("#orderModal").modal("hide");loadTransactions();notiflix.Notify.success("Refund recorded.")}}));
     }));
   });panel.insertBefore($("#viewTransaction"));
 }
};
$("#status").on("change", function () {
  by_status = $(this).find("option:selected").val();
  saveReport(); loadTransactions();
});

$("#tills").on("change", function () {
  by_till = $(this).find("option:selected").val();
  saveReport(); loadTransactions();
});

$("#users").on("change", function () {
  by_user = $(this).find("option:selected").val();
  saveReport(); loadTransactions();
});

$("#reportrange").on("apply.daterangepicker", function (ev, picker) {
  start = picker.startDate.format("DD MMM YYYY hh:mm A");
  end = picker.endDate.format("DD MMM YYYY hh:mm A");

  start_date = picker.startDate.format("YYYY-MM-DD");
  end_date = picker.endDate.format("YYYY-MM-DD");
  saveReport(); loadTransactions();
});

function showPasswordChange(data,current){
  $("#account").hide();const box=$("<form>",{id:"change-initial-password"}).append($("<p>",{class:"pos-submit-label",text:"Set a new administrator password before continuing."}),$("<input>",{type:"password",class:"pos-input",id:"initial-new",placeholder:"New password (minimum 8 characters)",autocomplete:"new-password",required:true}),$("<input>",{type:"password",class:"pos-input",id:"initial-confirm",placeholder:"Repeat new password",autocomplete:"new-password",required:true}),$("<button>",{type:"submit",class:"btn btn-primary",text:"Save password and sign in"}));
  $("#account").after(box);box.on("submit",e=>{e.preventDefault();const password=$("#initial-new").val(),confirm=$("#initial-confirm").val();if(password.length<8||password!==confirm){window.posLoginError("Enter matching passwords of at least 8 characters.");return}
   box.find("button").prop("disabled",true);
   $.ajax({url:api+"users/password",type:"POST",headers:{Authorization:"Bearer "+data.token},contentType:"application/json",data:JSON.stringify({current,password,confirm}),success:r=>{storage.set("auth",{token:r.token});const {token,...profile}=r;storage.set("user",profile);bridge.reload()},error:xhr=>{window.posLoginError(xhr.responseJSON?.error||"Password change failed.");box.find("button").prop("disabled",false)}});
  });
}
function authenticate() {
  $(".loading").hide();
  $("body").attr("class", "login-page");
  $("#login").show();
}

$("body").on("submit", "#account", function (e) {
  e.preventDefault();
  let formData = $(this).serializeObject();

  if (formData.username == "" || formData.password == "") {
    if (typeof posLoginError === 'function') posLoginError('Please enter your username and password.');
  } else {
    let $btn = $("#pos-submit-btn");
    $btn.prop('disabled', true).find('.pos-submit-label').text('Signing in…');

    $.ajax({
      url: api + "users/login",
      type: "POST",
      data: JSON.stringify(formData),
      contentType: "application/json; charset=utf-8",
      cache: false,
      processData: false,
      success: function (data) {
        if (data.auth === true) {
          if(data.mustChangePassword){showPasswordChange(data,formData.password);return}
          storage.set("auth", {token:data.token});const {token,...profile}=data;storage.set("user",profile);
          // Fade in the transition overlay first, then reload — hides the stutter
          var overlay = document.getElementById("pos-transition-overlay");
          if (overlay) {
            // Step 1: fade overlay in (350ms)
            overlay.classList.add("pos-overlay-in");
            // Step 2: once overlay is fully visible, trigger reload
            // The reload will complete and did-finish-load will fire,
            // which sends app-reload-done back to fade the overlay out
            setTimeout(function () {
              ipcRenderer.send("app-reload", "");
            }, 380);
          } else {
            ipcRenderer.send("app-reload", "");
          }
        } else {
          if (typeof posLoginError === 'function') posLoginError('Incorrect username or password.');
          $btn.prop('disabled', false).find('.pos-submit-label').text('Sign In');
        }
      },
      error: function (data) {
        console.log(data);
        if (typeof posLoginError === 'function') posLoginError('Server error — please try again.');
        $btn.prop('disabled', false).find('.pos-submit-label').text('Sign In');
      },
    });
  }
});

$("#quit").on("click", function () {
  const diagOptions = {
    title: "Are you sure?",
    text: "You are about to close the application.",
    icon: "warning",
    okButtonText: "Close Application",
    cancelButtonText: "Cancel"
  };

  notiflix.Confirm.show(
    diagOptions.title,
    diagOptions.text,
    diagOptions.okButtonText,
    diagOptions.cancelButtonText,
    () => {
      ipcRenderer.send("app-quit", "");
    },
  );
});

ipcRenderer.on("click-element", (event, elementId) => {
  if(elementId==="backup"||elementId==="restore"){bridge.maintenance(elementId);return}document.getElementById(elementId)?.click();
});