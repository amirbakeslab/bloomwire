// Hero dot-field: an interference pattern of luminous dots with upward signal
// streams and a slow scan sweep. Pure canvas, respects reduced motion.
(function () {
  var canvas = document.getElementById('field');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var W, H, dpr, running = false, rafId = null;
  var SP = 26;
  var streams = [];

  function seed(n) {
    var x = Math.sin(n * 127.1) * 43758.5453;
    return x - Math.floor(x);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cols = Math.ceil(W / SP) + 1;
    streams = [];
    for (var c = 0; c < cols; c++) {
      streams.push(seed(c * 7.3) > 0.82 ? 0.55 + seed(c * 3.1) * 0.45 : 0);
    }
  }

  function frame(t) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    var cols = Math.ceil(W / SP) + 1, rows = Math.ceil(H / SP) + 1;
    var sweepY = ((t * 0.03) % (H + 240)) - 120;
    for (var r = 0; r < rows; r++) {
      var y = r * SP;
      for (var c = 0; c < cols; c++) {
        var x = c * SP + (seed(c * 31 + r) - 0.5) * 5;
        var a = 0.5 + 0.5 * Math.sin(x * 0.006 + t * 0.00033 + Math.sin(y * 0.004 - t * 0.0002) * 1.7);
        var b = 0.5 + 0.5 * Math.sin(y * 0.0047 - t * 0.00028 + c * 0.37);
        var v = a * b * 0.5;
        var st = streams[c];
        if (st) {
          var s = Math.sin(y * 0.02 - t * 0.0017 + seed(c * 13) * 6.283);
          if (s > 0) { s = s * s * s; v = Math.max(v, s * st); }
        }
        var d = Math.abs(y - sweepY);
        if (d < 70) v = Math.min(1, v + (1 - d / 70) * 0.4);
        if (v < 0.06) continue;
        var sz = 0.4 + v * 2.1;
        ctx.globalAlpha = 0.14 + v * 0.5;
        ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      }
    }
    ctx.globalAlpha = 1;
  }

  function loop(t) { if (!running) return; frame(t); rafId = requestAnimationFrame(loop); }
  function start() { if (running || reduced.matches) return; running = true; rafId = requestAnimationFrame(loop); }
  function stop() { running = false; if (rafId) cancelAnimationFrame(rafId); }

  resize();
  if (reduced.matches) frame(0); else start();

  var rT;
  window.addEventListener('resize', function () {
    clearTimeout(rT);
    rT = setTimeout(function () { resize(); if (reduced.matches || !running) frame(0); }, 120);
  });
  if (reduced.addEventListener) {
    reduced.addEventListener('change', function () {
      if (reduced.matches) { stop(); resize(); frame(0); } else start();
    });
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) start(); else stop(); });
    }, { threshold: 0.02 }).observe(canvas.parentElement);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop(); else if (!reduced.matches) start();
  });
})();
