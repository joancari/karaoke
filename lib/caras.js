// Retratos de las personas: su personaje sobre uno de los fondos del club.
var Caras = (function () {
  var W = 300, H = 400, base = document.currentScript.src.replace(/lib\/caras\.js.*/, 'img/fondo'), fondos = [0, 1, 2, 3].map(function (i) {
    return new Promise(function (si) { var im = new Image(); im.onload = function () { si(im); }; im.onerror = function () { si(null); }; im.src = base + i + '.jpg?v=33'; });
  });
  function lienzo(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function jpeg(c, tope) { var q = .82, d; do { d = c.toDataURL('image/jpeg', q); q -= .08; } while (d.length > tope && q > .25); return d; }
  function tinte(p, color) { var c = lienzo(W, H), x = c.getContext('2d'); x.drawImage(p, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, W, H); return c; }
  // La persona, como un recorte de cartulina, sobre uno de los decorados.
  function montar(p, cual) {
    return fondos[((cual % 4) + 4) % 4].then(function (f) {
      var c = lienzo(W, H), x = c.getContext('2d'); x.fillStyle = '#35120f'; x.fillRect(0, 0, W, H); if (f) x.drawImage(f, 0, 0, W, H);
      var s = tinte(p, '#000'); [[16, 13, .16], [11, 9, .2], [6, 5, .26]].forEach(function (k) { x.globalAlpha = k[2]; x.drawImage(s, k[0], k[1]); }); x.globalAlpha = 1;
      var b = tinte(p, '#ffffff'); for (var i = 0; i < 16; i++) x.drawImage(b, 2.4 * Math.cos(i * Math.PI / 8), 2.4 * Math.sin(i * Math.PI / 8));
      x.drawImage(p, 0, 0);
      var g = x.createRadialGradient(W * .42, 120, 40, W / 2, 190, 300); g.addColorStop(0, 'rgba(255,220,160,.14)'); g.addColorStop(.55, 'rgba(255,220,160,0)'); g.addColorStop(1, 'rgba(20,0,8,.42)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      return c;
    });
  }
  function mini(c) { var o = lienzo(48, 64); o.getContext('2d').drawImage(c, 0, 0, 48, 64); return o.toDataURL('image/jpeg', .65); }
  return { lienzo: lienzo, jpeg: jpeg, montar: montar, mini: mini };
})();
