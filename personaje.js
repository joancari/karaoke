// Personaje: un selfie encajado en un óvalo se convierte en la cara de una cabeza de muñeco. Todo ocurre en el móvil.
var Personaje = (function () {
  var $ = function (i) { return document.getElementById(i); };
  var PIELES = [['Muy clara', '#f6d3bd'], ['Clara', '#ecb894'], ['Media', '#d79a6f'], ['Tostada', '#b5754a'], ['Oscura', '#8a5232'], ['Muy oscura', '#5c3423']];
  var PELOS = [['corto', 'Corto'], ['media', 'Raya en medio'], ['rizado', 'Rizado'], ['flequillo', 'Con flequillo'], ['larga', 'Largo'], ['mono', 'Moño'], ['trenzas', 'Trenzas'], ['cresta', 'Cresta'], ['', 'Sin pelo']];
  var COLORES = [['Negro', '#1b1513'], ['Castaño oscuro', '#38211a'], ['Castaño', '#5b3420'], ['Castaño claro', '#96643a'], ['Rubio', '#e3b04b'], ['Pelirrojo', '#c0522a'], ['Canoso', '#c9ccd2'], ['Rosa', '#ec5aa6'], ['Azul', '#2f7fe0']];
  // Encuadre fijo que espera la tele: 300x400, óvalo de la cara centrado en (150,194). La foto guardada tiene el óvalo en el centro, con 100 px de radio.
  var CX = 150, CY = 193, RX = 79, RY = 101, CRU = [400, 520], capas = {};
  function capa(n) {
    capas[n] = capas[n] || new Promise(function (si, no) { var i = new Image(); i.onload = function () { si(i); }; i.onerror = function () { delete capas[n]; no(new Error('capa ' + n)); }; i.src = 'img/pelo/' + n + '.webp?v=19'; });
    return capas[n];
  }
  function tinte(im, color, w, h, luz) {
    var c = Caras.lienzo(w, h), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h), p = d.data, R = [1, 3, 5].map(function (i) { return parseInt(color.substr(i, 2), 16); }), br = (luz ? 45 : 115) * (1 - (R[0] + R[1] + R[2]) / 1100);
    for (var i = 0; i < p.length; i += 4) if (p[i + 3]) { var L = p[i + 1] / 255, m = luz ? Math.min(1, .16 + L / 1.12) : Math.min(1.12, L / .93), e = Math.max(0, L - .86) * br; if (luz) luz[i >> 2] = Math.max(.55, Math.min(1.06, L / .84)); for (var k = 0; k < 3; k++) p[i + k] = R[k] * m + e; }
    x.putImageData(d, 0, 0); return c;
  }
  // K: escala (1 para enviar, 2 para enseñar en el móvil)
  function componer(cara, piel, pelo, color, K) {
    var w = Math.round(300 * K), h = Math.round(400 * K);
    return Promise.all([capa('cabeza'), pelo ? capa(pelo) : null]).then(function (v) {
      var o = Caras.lienzo(w, h), x = o.getContext('2d'), luz = new Float32Array(w * h); x.drawImage(tinte(v[0], piel || '#aeb6cc', w, h, luz), 0, 0);
      if (cara) {
        var c = Caras.lienzo(w, h), g = c.getContext('2d'), s = RX * K / 100; g.imageSmoothingQuality = 'high'; g.drawImage(cara, CX * K - CRU[0] / 2 * s, CY * K - CRU[1] / 2 * RY * K / 130.56, CRU[0] * s, CRU[1] * RY * K / 130.56);
        // borde suavizado y el mismo volumen que la cabeza
        var d = g.getImageData(0, 0, w, h), p = d.data;
        for (var y = 0; y < h; y++) for (var i = 0; i < w; i++) {
          var n = (y * w + i) * 4, a = Math.hypot((i / K - CX) / RX, (y / K - CY) / RY), t = Math.max(0, Math.min(1, (1 - a) / .3)), l = luz[n >> 2] || 1; l = 1 + (l - 1) * Math.min(1, a * a * 1.2);
          p[n] *= l; p[n + 1] *= l; p[n + 2] *= l; p[n + 3] = p[n + 3] * t * t * (3 - 2 * t);
        }
        g.putImageData(d, 0, 0); x.drawImage(c, 0, 0);
      }
      if (v[1]) x.drawImage(tinte(v[1], color, w, h), 0, 0);
      return o;
    });
  }

  /* ---------- cámara y ajuste ---------- */
  var capt = $('captura'), cv = $('visor'), x = cv.getContext('2d'), vid = $('camara'), src = null, vivo = false, corriente = null, T = { x: 0, y: 0, s: 1, r: 0 }, dedos = {}, tocado = false, alAcabar = null, pend = 0, nCam = 0;
  function geo() { var W = cv.clientWidth, H = cv.clientHeight, arr = Math.min(96, H * .15), aba = 168, rx = Math.min(W * .36, (H - arr - aba) * .485 * .766), ry = rx / .766; return { W: W, H: H, rx: rx, ry: ry, ox: W / 2, oy: arr + (H - arr - aba) / 2 }; }
  function pinta() {
    pend = 0; if (capt.hidden) return;
    var g = geo(), D = Math.min(2, window.devicePixelRatio || 1), w = Math.round(g.W * D), h = Math.round(g.H * D); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, g.W, g.H); if (!vivo) { x.fillStyle = '#081435'; x.fillRect(0, 0, g.W, g.H); }
    if (vivo) { if (vid.videoWidth) { var e = Math.max(g.W / vid.videoWidth, g.H / vid.videoHeight); T = { x: 0, y: g.H / 2 - g.oy, s: e, r: 0 }; } } // el vídeo se ve debajo, en espejo y con el mismo encuadre
    else if (src) dibujaFoto(x, g.ox, g.oy, 1);
    x.beginPath(); x.rect(0, 0, g.W, g.H); x.ellipse(g.ox, g.oy, g.rx, g.ry, 0, 0, 7); x.fillStyle = 'rgba(8,20,53,.74)'; x.fill('evenodd');
    x.beginPath(); x.ellipse(g.ox, g.oy, g.rx, g.ry, 0, 0, 7); x.lineWidth = 4; x.strokeStyle = '#f6e7c8'; x.stroke();
    x.strokeStyle = '#ffffff80'; x.lineWidth = 2; x.beginPath(); [-1, 1].forEach(function (k) { x.moveTo(g.ox + k * g.rx * .97, g.oy - g.ry * .08); x.lineTo(g.ox + k * g.rx * .8, g.oy - g.ry * .08); }); x.stroke(); // altura de los ojos
    if (vivo) pend = requestAnimationFrame(pinta);
  }
  function dibujaFoto(c, ox, oy, k) { c.save(); c.translate(ox + T.x * k, oy + T.y * k); c.rotate(T.r); c.scale(T.s * k, T.s * k); c.imageSmoothingQuality = 'high'; c.drawImage(src, -src.width / 2, -src.height / 2); c.restore(); }
  function repinta() { if (!pend) pend = requestAnimationFrame(pinta); }
  function pasos(q) { // 'espera', 'camara', 'ajuste'
    $('disparar').hidden = q !== 'camara'; $('otraVez').hidden = $('vale').hidden = $('finos').hidden = q !== 'ajuste';
    $('guia').textContent = q === 'camara' ? 'Encaja la cara en el óvalo: barbilla abajo y ojos en las marcas.' : q === 'ajuste' ? 'Mueve con un dedo. Amplía y gira con dos.' : 'Abriendo la cámara…';
  }
  function apagar() { nCam++; vivo = false; if (corriente) corriente.getTracks().forEach(function (t) { t.stop(); }); corriente = null; vid.srcObject = null; }
  function abrir(f) { alAcabar = f; capt.hidden = false; document.body.style.overflow = 'hidden'; }
  function cerrar() { apagar(); capt.hidden = true; document.body.style.overflow = ''; src = null; }
  function selfie(listo, sinCamara) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { sinCamara(); return; }
    abrir(listo); pasos('espera'); src = null; repinta(); apagar(); var n = nCam;
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } }).then(function (s) {
      if (n !== nCam || capt.hidden) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      corriente = s; vid.srcObject = s; var p = vid.play(); if (p) p.catch(function () {}); vivo = true; pasos('camara'); repinta();
    }).catch(function (e) { if (n !== nCam) return; console.warn('Sin cámara:', e.name); cerrar(); sinCamara(); });
  }
  $('disparar').onclick = function () {
    if (!vid.videoWidth) return;
    var k = Math.min(1, 1280 / Math.max(vid.videoWidth, vid.videoHeight)), c = Caras.lienzo(Math.round(vid.videoWidth * k), Math.round(vid.videoHeight * k)), g = c.getContext('2d'), s = T.s / k; // en espejo, como se veía
    g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(vid, 0, 0, c.width, c.height); apagar(); src = c; T = { x: 0, y: T.y, s: s, r: 0 }; tocado = true; deSelfie = true; pasos('ajuste'); repinta();
  };
  var deSelfie = false, ultimoSin = null;
  // Una foto del carrete: se coloca sola si se encuentra la cara, y si no, centrada.
  function deFoto(im, listo) {
    var k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = Caras.lienzo(Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    abrir(listo); apagar(); src = c; deSelfie = false; tocado = false; var g = geo(); T = { x: 0, y: 0, s: Math.max(g.W / c.width, g.ry * 2.2 / c.height), r: 0 }; pasos('ajuste'); $('guia').textContent = 'Buscando la cara… También puedes moverla con los dedos.'; repinta();
    Recorte.cara(c).then(function (f) {
      if (src !== c) return; pasos('ajuste'); if (!f || tocado) return;
      var g = geo(); T.s = 2 * g.rx / (f.w * .98); T.x = (c.width / 2 - f.x) * T.s; T.y = g.ry * .97 - (f.y + f.h - c.height / 2) * T.s; repinta();
    }, function () { if (src === c) pasos('ajuste'); });
  }
  function reajustar(cruda, listo) { var i = new Image(); i.onload = function () { var c = Caras.lienzo(CRU[0], CRU[1]); c.getContext('2d').drawImage(i, 0, 0); abrir(listo); src = c; deSelfie = false; tocado = true; T = { x: 0, y: 0, s: geo().rx / 100, r: 0 }; pasos('ajuste'); repinta(); }; i.src = cruda; }
  $('vale').onclick = function () {
    var g = geo(), k = 100 / g.rx, c = Caras.lienzo(CRU[0], CRU[1]), y = c.getContext('2d'); y.fillStyle = '#b08a74'; y.fillRect(0, 0, CRU[0], CRU[1]); dibujaFoto(y, CRU[0] / 2, CRU[1] / 2, k); var f = alAcabar; cerrar(); f(c);
  };
  $('otraVez').onclick = function () { var f = alAcabar; if (deSelfie) selfie(f, ultimoSin); else { cerrar(); $('foto').click(); } };
  $('cerrarCaptura').onclick = cerrar;
  function mover(dx, dy, z, a, cx, cy) { // zoom y giro alrededor del punto (cx, cy), medido desde el óvalo
    var co = Math.cos(a), se = Math.sin(a), px = T.x - cx, py = T.y - cy, s = Math.max(.02, Math.min(20, T.s * z)); z = s / T.s; T.x = cx + (px * co - py * se) * z + dx; T.y = cy + (px * se + py * co) * z + dy; T.s = s; T.r += a; tocado = true;
    var g = geo(), lx = g.W * .5 + src.width * T.s / 2, ly = g.H * .5 + src.height * T.s / 2; T.x = Math.max(-lx, Math.min(lx, T.x)); T.y = Math.max(-ly, Math.min(ly, T.y)); repinta();
  }
  cv.onpointerdown = function (e) { if (vivo || !src) return; try { cv.setPointerCapture(e.pointerId); } catch (_) {} dedos[e.pointerId] = [e.clientX, e.clientY]; e.preventDefault(); };
  cv.onpointermove = function (e) {
    var id = e.pointerId, a = dedos[id]; if (!a || vivo || !src) return; var n = [e.clientX, e.clientY], otros = Object.keys(dedos).filter(function (k) { return k !== String(id); });
    if (!otros.length) mover(n[0] - a[0], n[1] - a[1], 1, 0, 0, 0);
    else { var b = dedos[otros[0]], r = cv.getBoundingClientRect(), g = geo(), v = [a[0] - b[0], a[1] - b[1]], w = [n[0] - b[0], n[1] - b[1]], l = Math.hypot(v[0], v[1]) || 1; var an = Math.atan2(w[1], w[0]) - Math.atan2(v[1], v[0]); if (an > Math.PI) an -= 2 * Math.PI; if (an < -Math.PI) an += 2 * Math.PI; mover(0, 0, (Math.hypot(w[0], w[1]) || 1) / l, an, b[0] - r.left - g.ox, b[1] - r.top - g.oy); }
    dedos[id] = n;
  };
  cv.onpointerup = cv.onpointercancel = function (e) { delete dedos[e.pointerId]; };
  cv.onwheel = function (e) { if (vivo || !src) return; e.preventDefault(); mover(0, 0, Math.exp(-e.deltaY / 500), 0, 0, 0); };
  [['menos', 1 / 1.06, 0], ['mas', 1.06, 0], ['giroI', 1, -.05], ['giroD', 1, .05]].forEach(function (b) { $(b[0]).onclick = function () { mover(0, 0, b[1], b[2], 0, 0); }; });
  addEventListener('resize', repinta); document.addEventListener('visibilitychange', function () { if (document.hidden && vivo) cerrar(); });
  return { PIELES: PIELES, PELOS: PELOS, COLORES: COLORES, componer: componer, selfie: function (f, sin) { ultimoSin = sin; selfie(f, sin); }, deFoto: deFoto, reajustar: reajustar, capa: capa };
})();
