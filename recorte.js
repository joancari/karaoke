// Recorta a la persona de su foto. Todo ocurre en el móvil del invitado.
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
  return { preparar: preparar, persona: persona };
})();
