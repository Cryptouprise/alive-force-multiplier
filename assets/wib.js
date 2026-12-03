/* Counters and the mini pipeline pulse. Visuals stay visible if this never runs. */
(function () {
  var root = document.querySelector(".wib");
  if (!root) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function tick(el) {
    var n = +el.getAttribute("data-wib-count");
    if (!n) return;
    if (reduce) {
      el.textContent = n.toLocaleString("en-US");
      return;
    }
    var t0 = performance.now();
    function step(now) {
      var k = Math.min(1, (now - t0) / 1100);
      var v = Math.round(n * (1 - Math.pow(1 - k, 3)));
      el.textContent = v.toLocaleString("en-US");
      if (k < 1) requestAnimationFrame(step);
      else {
        el.parentElement.classList.add("bump");
        setTimeout(function () { el.parentElement.classList.remove("bump"); }, 520);
      }
    }
    requestAnimationFrame(step);
  }

  root.querySelectorAll("[data-wib-count]").forEach(tick);

  var stages = root.querySelectorAll(".wib-mini .wib-st");
  if (!reduce && stages.length) {
    var i = 0;
    setInterval(function () {
      for (var k = 0; k < stages.length; k++) stages[k].classList.toggle("hot", k === i);
      i = (i + 1) % stages.length;
    }, 900);
  }
})();
