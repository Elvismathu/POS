const utils = window.POSUtils, methods = window.POSPaymentMethods;
const selectedMethod = () => $("#paymentModel [data-payment-method].active").attr("data-payment-method");
const isMpesa = () => selectedMethod() === methods.MPESA;

/** CheckOut Functions **/
$(document).ready(function () {
  /**
   * handle keypad button pressed.
   * @param {string} value - The keypad value to be processed.
   * @param {boolean} isDueInput - Indicates whether the input is for due payment.
   */
  $.fn.keypadBtnPressed = function (value, isDueInput) {
    let paymentAmount = $("#payment").val();
    if (isDueInput) {
      $("#refNumber").val($("#refNumber").val() + "" + value).trigger("input");
    } else {
      paymentAmount = paymentAmount + "" + value;
      $("#paymentText").val(utils.moneyFormat(paymentAmount));
      $("#payment").val(paymentAmount);
      $(this).calculateChange();
    }
  };

  /**
   * Format payment amount with commas when a point is pressed
   */
  $.fn.digits = function () {
    let paymentAmount = $("#payment").val();
    if(paymentAmount.includes("."))return;
    $("#paymentText").val(utils.moneyFormat(paymentAmount));
    $("#payment").val(paymentAmount + ".");
    $(this).calculateChange();
  };

  /**
   * Calculate and display the balance due.
   */
  $.fn.calculateChange = function () {
    var payablePrice = $("#payablePrice").val().replace(/,/g, "");
    var payment = $("#payment").val().replace(/,/g, "");
    const change = Number(payablePrice) - Number(payment);
    const mpesa = isMpesa();
    let validReference = true;
    if (mpesa) {
      try { methods.normalizeReference($("#paymentInfo").val()); }
      catch (_) { validReference = false; }
    }
    $("#mpesa-reference-error").toggle(mpesa && !validReference);
    $("#paymentInfo").attr("aria-invalid", mpesa && !validReference ? "true" : "false");
    if (payablePrice !== "" && payment !== "" && Number.isFinite(change) && validReference && (mpesa ? change===0 : change<=0)) {
      $("#change").text(utils.moneyFormat(Math.abs(change.toFixed(2))));
      $("#confirmPayment").show();
    } else {
      $("#change").text("0");
      $("#confirmPayment").hide();
    }
  };

  var $keypadBtn = $(".keypad-btn").on("click", function () {
    const key = $(this).data("val");
    const isdue = $(this).data("isdue");
    if (!isdue && isMpesa()) return;
    switch(key)
    {
    case "del" : { 
      if(isdue)
      {
        $('#refNumber').val((i, val) => val.slice(0, -1)).trigger('input');
      }
      else
      {
        $("#payment").val((i, val) => val.slice(0, -1));
      //re-format displayed amount after deletion 
      $("#paymentText").val((i, val) => utils.moneyFormat($("#payment").val()));
      }
      $(this).calculateChange()
    }; break;

    case "ac":{
      if(isdue)
      {
          $('#refNumber').val('').trigger('input');
      }
      else
      {
        $('#payment,#paymentText').val('');
        $(this).calculateChange();
      }
       
    };break;

  case "point": {
    $(this).digits()
    };break;

   default: $(this).keypadBtnPressed(key, isdue); break;
  }
});

  /** Switch Views for Payment Options **/
  const $list = $("#paymentModel [data-payment-method]").on("click", function () {
    const previous = selectedMethod();
    $list.removeClass("active"); $(this).addClass("active");
    const mpesa = isMpesa();
    $("#mpesaInfo").toggle(mpesa);
    $("#payment-keypad").toggle(!mpesa);
    $("#payment-keypad .keypad-btn").prop("disabled",mpesa);
    $("#confirmPayment").text(mpesa ? "Confirm M-PESA payment" : "Confirm payment");
    if (mpesa) {
      $("#payment").val($("#payablePrice").val().replace(/,/g,""));
      $("#paymentText").val($("#payablePrice").val());
      if(previous!==methods.MPESA) $("#paymentInfo").val("");
    } else {
      $("#paymentInfo").val("");
      // Do not reuse the exact M-PESA amount as an assumed cash tender.
      if(previous===methods.MPESA) $("#payment,#paymentText").val("");
    }
    $(this).calculateChange();
  });
  $("#paymentInfo").on("input",function(){ $(this).calculateChange(); });
});
