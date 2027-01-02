// Fotos de los invitados: la persona recortada viaja como JPEG doble (color a la izquierda, máscara a la derecha).
var Caras = (function () {
  var W = 300, H = 400, base = document.currentScript.src.replace(/lib\/caras\.js.*/, 'img/fondo'), fondos = [0, 1, 2, 3].map(function (i) {
    return new Promise(function (si) { var im = new Image(); im.onload = function () { si(im); }; im.onerror = function () { si(null); }; im.src = base + i + '.jpg?v=33'; });
  });
  function lienzo(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function jpeg(c, tope) { var q = .82, d; do { d = c.toDataURL('image/jpeg', q); q -= .08; } while (d.length > tope && q > .25); return d; }
  function tinte(p, color) { var c = lienzo(W, H), x = c.getContext('2d'); x.drawImage(p, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, W, H); return c; }
  function empaquetar(p) {
    var c = lienzo(2 * W, H), x = c.getContext('2d'); x.fillStyle = '#3a2a2a'; x.fillRect(0, 0, W, H); x.save(); x.beginPath(); x.rect(0, 0, W, H); x.clip();
    for (var r = 6; r > 0; r -= 2) for (var i = 0; i < 12; i++) x.drawImage(p, r * Math.cos(i * Math.PI / 6), r * Math.sin(i * Math.PI / 6)); // alarga el color para que el borde salga limpio
    x.drawImage(p, 0, 0); x.restore(); x.fillStyle = '#000'; x.fillRect(W, 0, W, H); x.drawImage(tinte(p, '#fff'), W, 0); return jpeg(c, 64000);
  }
  function desempaquetar(im) {
    var c = lienzo(2 * W, H), x = c.getContext('2d'); x.drawImage(im, 0, 0, 2 * W, H);
    var a = x.getImageData(0, 0, W, H), m = x.getImageData(W, 0, W, H).data, o = lienzo(W, H);
    for (var i = 0; i < m.length; i += 4) a.data[i + 3] = Math.max(0, Math.min(255, (m[i] - 24) * 1.2));
    o.getContext('2d').putImageData(a, 0, 0); return o;
  }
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
  // Jersey de cuello alto para la cabeza de muñeco cuando sale sola, sin cuerpo.
  var busto = null;
  function vestir(p) {
    busto = busto || new Promise(function (si) { var i = new Image(); i.onload = function () { si(i); }; i.onerror = function () { busto = null; si(null); }; i.src = base.replace(/fondo$/, '') + 'pelo/busto.webp?v=19'; });
    return busto.then(function (b) { var c = lienzo(W, H), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(p, 0, 0, W, H); if (b) x.drawImage(b, 0, 0, W, H); return c; });
  }
  function mini(c) { var o = lienzo(48, 64); o.getContext('2d').drawImage(c, 0, 0, 48, 64); return o.toDataURL('image/jpeg', .65); }
  return { lienzo: lienzo, jpeg: jpeg, empaquetar: empaquetar, desempaquetar: desempaquetar, montar: montar, vestir: vestir, mini: mini };
})();
