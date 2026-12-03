(function () {
  var root = document.getElementById("hfm");
  if (!root) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var tiles = [].slice.call(root.querySelectorAll(".hfm-tile"));
  var phases = [].slice.call(root.querySelectorAll(".hfm-phases span"));
  var steps = [].slice.call(root.querySelectorAll(".hfm-step"));
  var PHASE = ["phase-find", "phase-value", "phase-plan", "phase-loop"];

  function show(p, lit, loop) {
    root.classList.remove("phase-find", "phase-value", "phase-plan", "phase-loop");
    root.classList.add(PHASE[p]);
    phases.forEach(function (el, i) { el.classList.toggle("on", i === p); });
    tiles.forEach(function (el, i) { el.classList.toggle("on", i < lit); });
    steps.forEach(function (el, i) { el.classList.toggle("on", p === 3 && i === loop); });
  }

  if (reduce) {
    root.classList.add("hfm-still");
    show(2, tiles.length, 0);
    steps.forEach(function (el) { el.classList.add("on"); });
    return;
  }

  var t0 = performance.now();
  function frame(now) {
    var t = ((now - t0) % 14000) / 1000;
    if (t < 4) show(0, Math.min(tiles.length, Math.floor(t / 4 * tiles.length) + 1), 0);
    else if (t < 7.2) show(1, tiles.length, 0);
    else if (t < 10) show(2, tiles.length, 0);
    else show(3, tiles.length, Math.floor((t - 10) / 1) % steps.length);
    requestAnimationFrame(frame);
  }
  show(0, 1, 0);
  requestAnimationFrame(frame);
})();
