// Recorta a la persona y la pone en un plató de late show antiguo. Todo ocurre en el móvil del invitado.
var Recorte = (function () {
  var W = 300, H = 400, motor = null;
  function preparar() {
    motor = motor || import('./lib/recorte/vision_bundle.mjs').then(function (v) {
      return v.FilesetResolver.forVisionTasks(new URL('lib/recorte', location.href.split('#')[0]).href).then(function (f) {
        return v.ImageSegmenter.createFromOptions(f, {
          baseOptions: { modelAssetPath: 'lib/recorte/persona.tflite', delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true
        });
      });
    });
    motor.catch(function (e) { console.warn('Sin recorte:', e); motor = null; });
    return motor;
  }
  function lienzo(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  // Devuelve la persona recortada y encuadrada en 300x400, o null si no encuentra a nadie.
  function persona(im) {
    return preparar().then(function (m) {
      var k = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), h = Math.round(im.naturalHeight * k), c = lienzo(w, h), x = c.getContext('2d');
      x.drawImage(im, 0, 0, w, h);
      var r = m.segment(c), masc = r.confidenceMasks[r.confidenceMasks.length - 1], a = masc.getAsFloat32Array(), mw = masc.width, mh = masc.height;
      var x0 = mw, x1 = 0, y0 = mh, y1 = 0, n = 0, filas = new Uint32Array(mh), mc = lienzo(mw, mh), mx = mc.getContext('2d'), md = mx.createImageData(mw, mh);
      for (var y = 0; y < mh; y++) for (var i = 0; i < mw; i++) {
        var t = Math.max(0, Math.min(1, (a[y * mw + i] - .35) / .35)); md.data[(y * mw + i) * 4 + 3] = 255 * t * t * (3 - 2 * t);
        if (t > .5) { filas[y]++; n++; if (i < x0) x0 = i; if (i > x1) x1 = i; }
      }
      if (r.close) r.close();
      for (y = 0; y < mh; y++) if (filas[y] > mw * .015) { if (y < y0) y0 = y; y1 = y; }
      if (n < mw * mh * .04 || y1 <= y0) return null;
      // centro de la cabeza: el tercio de arriba de la silueta
      var sx = 0, sn = 0; for (y = y0; y < y0 + (y1 - y0) * .3; y++) for (i = 0; i < mw; i++) if (md.data[(y * mw + i) * 4 + 3] > 128) { sx += i; sn++; }
      mx.putImageData(md, 0, 0); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(mc, 0, 0, w, h);
      var e = w / mw, bw = (x1 - x0) * e, bh = (y1 - y0) * e, cx = sx / sn * e;
      var s = Math.max(H * .85 / bh, Math.min(W * .86 / bw, H * 1.9 / bh)), o = lienzo(W, H);
      o.getContext('2d').drawImage(c, W / 2 - cx * s, H * .15 - y0 * e * s, w * s, h * s);
      return o;
    });
  }
  function tinte(p, color) { var c = lienzo(W, H), x = c.getContext('2d'); x.drawImage(p, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, W, H); return c; }
  function cortina(x, x0, x1, tonos, ancho) {
    for (var i = 0, a = x0; a < x1; i++, a += ancho) {
      x.fillStyle = tonos[i % tonos.length]; x.fillRect(a, 0, Math.min(ancho, x1 - a) + .5, H);
      var g = x.createLinearGradient(a, 0, a + ancho, 0); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(.4, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(0,0,0,.34)'); x.fillStyle = g; x.fillRect(a, 0, Math.min(ancho, x1 - a), H);
    }
  }
  var ARCO = ['#e8412c', '#ff8a2b', '#ffd23b', '#35b85a', '#1fa3b8', '#6a3cc9', '#ff2f9e'];
  var fondos = [
    function (x) { // ciudad pintada de noche entre dos cortinas
      var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#141a6e'); g.addColorStop(.55, '#a5308f'); g.addColorStop(1, '#ff9a3c'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.fillStyle = '#ffe9a3'; x.beginPath(); x.arc(214, 62, 24, 0, 7); x.fill();
      for (var i = 0, a = 30; a < 270; i++) { var w = 26 + (i * 17) % 22, h = 120 + (i * 73) % 150; x.fillStyle = '#0c0f42'; x.fillRect(a, H - h, w, h); x.fillStyle = '#ffd76a'; for (var y = H - h + 9; y < H; y += 13) for (var q = a + 5; q < a + w - 5; q += 8) if ((q * 7 + y * 3 + i) % 5 < 2) x.fillRect(q, y, 4, 6); a += w + 2; }
      cortina(x, 0, 48, ['#c4122f'], 16); cortina(x, 252, 300, ['#c4122f'], 16);
      x.fillStyle = '#8f0d24'; for (i = 0; i < 6; i++) { x.beginPath(); x.arc(25 + i * 50, 0, 27, 0, 7); x.fill(); } x.strokeStyle = '#f2c14b'; x.lineWidth = 4; for (i = 0; i < 6; i++) { x.beginPath(); x.arc(25 + i * 50, 0, 27, 0, Math.PI); x.stroke(); }
    },
    function (x) { cortina(x, 0, W, ARCO, 25); }, // cortina de colores de los setenta
    function (x) { // rayos y bombillas
      for (var i = 0; i < 20; i++) { x.fillStyle = i % 2 ? '#ff7a2b' : '#ffd23b'; x.beginPath(); x.moveTo(W / 2, 190); x.arc(W / 2, 190, 420, i * Math.PI / 10, (i + 1) * Math.PI / 10); x.fill(); }
      x.strokeStyle = '#c4122f'; x.lineWidth = 26; x.strokeRect(0, 0, W, H); x.fillStyle = '#fff6cf'; for (i = 0; i <= 10; i++) [[i * 30, 7], [7, i * 40], [W - 7, i * 40]].forEach(function (p) { x.beginPath(); x.arc(p[0], p[1], 4, 0, 7); x.fill(); });
    },
    function (x) { cortina(x, 0, W, ['#1b2bb0', '#2438d6'], 30); x.fillStyle = '#ffe63b'; for (var i = 0; i < 22; i++) { var a = (i * 97) % W, b = (i * 61) % H, r = 5 + i % 3 * 3; x.beginPath(); for (var j = 0; j < 10; j++) { var t = j * Math.PI / 5, q = j % 2 ? r * .45 : r; x.lineTo(a + q * Math.sin(t), b - q * Math.cos(t)); } x.fill(); } }
  ];
  function montar(p, cual) {
    var c = lienzo(W, H), x = c.getContext('2d'); fondos[cual % fondos.length](x);
    var g = x.createRadialGradient(W / 2, 150, 40, W / 2, 190, 290); g.addColorStop(0, 'rgba(255,244,200,.42)'); g.addColorStop(.5, 'rgba(255,244,200,0)'); g.addColorStop(1, 'rgba(10,0,30,.6)'); x.fillStyle = g; x.fillRect(0, 0, W, H); // foco
    x.globalAlpha = .4; x.drawImage(tinte(p, '#000'), 11, 9); x.globalAlpha = 1;
    var b = tinte(p, '#fff'); for (var i = 0; i < 20; i++) x.drawImage(b, 4.5 * Math.cos(i * Math.PI / 10), 4.5 * Math.sin(i * Math.PI / 10));
    x.drawImage(p, 0, 0);
    x.globalCompositeOperation = 'soft-light'; x.fillStyle = 'rgba(255,170,70,.3)'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; // color de tele vieja
    x.fillStyle = 'rgba(20,0,40,.07)'; for (var y = 0; y < H; y += 4) x.fillRect(0, y, W, 1.5);
    return c;
  }
  return { preparar: preparar, persona: persona, montar: montar, fondos: fondos.length };
})();
