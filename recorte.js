// Recorta a la persona de su foto. Todo ocurre en el móvil del invitado.
var Recorte = (function () {
  var W = 300, H = 400, motor = null, caras = null;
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
  // Detector de caras, para encuadrar la cabeza. Si falla, se recorta el cuerpo entero.
  function detector() {
    caras = caras || import('./lib/recorte/vision_bundle.mjs').then(function (v) {
      return v.FilesetResolver.forVisionTasks(new URL('lib/recorte', location.href.split('#')[0]).href).then(function (f) {
        return v.FaceDetector.createFromOptions(f, { baseOptions: { modelAssetPath: 'lib/recorte/cara.tflite', delegate: 'CPU' }, runningMode: 'IMAGE', minDetectionConfidence: .5 });
      });
    });
    caras.catch(function (e) { console.warn('Sin detector de caras:', e); caras = null; });
    return caras;
  }
  function trozo(im, x, y, w, h, tope) {
    var k = Math.min(1, tope / Math.max(w, h)), c = lienzo(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h, 0, 0, c.width, c.height); c.k = k; c.x0 = x; c.y0 = y; return c;
  }
  // Busca la cara más grande; primero en toda la foto y, si está lejos, por partes. Devuelve su caja en píxeles de la foto.
  function cara(im) {
    var W0 = im.naturalWidth || im.width, H0 = im.naturalHeight || im.height, m = Math.min(W0, H0);
    return detector().then(function (d) {
      var zonas = [[0, 0, W0, H0]], r = null, n = m * .6;
      for (var y = 0; y <= 2; y++) for (var x = 0; x <= 2; x++) zonas.push([(W0 - n) * x / 2, (H0 - n) * .7 * y / 2, n, n]);
      zonas.some(function (z, i) {
        var c = trozo(im, z[0], z[1], z[2], z[3], 640);
        d.detect(c).detections.forEach(function (q) {
          var b = q.boundingBox, f = { x: (b.originX + b.width / 2) / c.k + c.x0, y: b.originY / c.k + c.y0, w: b.width / c.k, h: b.height / c.k };
          if (!r || f.w > r.w) r = f;
        });
        return r && (i === 0 || i % 3 === 0);
      });
      return r;
    });
  }
  // Cabeza y hombros encuadrados siempre igual: cara de 150 px de ancho, centrada en x=150 y con la barbilla en y=290.
  function cabeza(im) {
    return Promise.all([preparar(), cara(im)]).then(function (v) {
      var f = v[1]; if (!f) return null;
      var s = 150 / f.w, l = 400 / s, c = trozo(im, f.x - l / 2, f.y + f.h - 290 / s, l, l, 800), r = v[0].segment(c), masc = r.confidenceMasks[r.confidenceMasks.length - 1], a = masc.getAsFloat32Array(), mw = masc.width, mh = masc.height;
      var mc = lienzo(mw, mh), mx = mc.getContext('2d'), md = mx.createImageData(mw, mh), n = 0;
      for (var i = 0; i < a.length; i++) { var t = Math.max(0, Math.min(1, (a[i] - .35) / .35)); md.data[i * 4 + 3] = 255 * t * t * (3 - 2 * t); if (t > .5) n++; }
      if (r.close) r.close(); if (n < a.length * .12) return null;
      mx.putImageData(md, 0, 0); var x = c.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.imageSmoothingQuality = 'high'; x.drawImage(mc, 0, 0, c.width, c.height);
      var o = lienzo(W, H), g = o.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, -50, 0, 400, 400); o.cabeza = true; return o;
    });
  }
  // Devuelve la persona recortada y encuadrada en 300x400, o null si no encuentra a nadie.
  function cuerpo(im) {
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
  function persona(im) { return cabeza(im).catch(function (e) { console.warn(e); return null; }).then(function (p) { return p || cuerpo(im); }); }
  return { preparar: function () { detector(); return preparar(); }, persona: persona, cara: cara };
})();
