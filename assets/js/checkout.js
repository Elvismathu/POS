const utils = window.POSUtils;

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
    var change = payablePrice - payment;
    const card=Number($(".list-group-item.active").data("payment-type"))===3;
    if (Number.isFinite(change) && (card ? change===0 : change<=0)) {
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
  var $list = $(".list-group-item[data-payment-type]").on("click", function () {
    $list.removeClass("active");$(this).addClass("active");
    const card=Number($(this).data("payment-type"))===3;
    $("#cardInfo").toggle(card);
    $("#cardInfo .input-group-addon").text("Payment reference (optional)");
    if(card){$("#payment").val($("#payablePrice").val().replace(/,/g,""));$("#paymentText").val($("#payablePrice").val())}
    else $("#paymentInfo").val("");
    $(this).calculateChange();
  });
});
