// No destructive keyboard shortcuts. Ctrl+R remains a normal renderer refresh.
(function () {
  document.addEventListener("keydown",function(e) {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase()==="a") {
      const button=document.getElementById("view-analytics");
      if (button && button.offsetWidth>0) { e.preventDefault(); button.click(); }
    }
  });
})();
