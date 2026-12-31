var $ = function (i) { return document.getElementById(i); };
var COLORES = ['#ff2f9e', '#ffe63b', '#35e05a', '#c79bff', '#ff7a2b'];
var ESPERA = 20, tele = nuevoId(), nacida = Date.now(), modo = 'inicio', restaurado = false, dormida = false;
var cola = [], hechas = [], ahora = null, ultimo = '', auto = true, vistos = {}, n = 0;
var giro = 0, porciones = [], cuenta = 0, relojes = [], audio = null, yt = null, ytListo = false, suena = '', reserva = [];

// Clave de la fiesta: la crea esta tele, va en el QR y cifra todo lo que se envía.
var clave = leer('clave', null);
if (!clave) { clave = b64(crypto.getRandomValues(new Uint8Array(16))); guardar('clave', clave); }
var llave = importar(clave), fotos = leer('fotos', {}), imagenes = {}, sobre = null;
var URL_INVITADOS = new URL('../', location.href).href.split('#')[0] + '#' + clave;
Object.keys(fotos).forEach(cargar);

function luego(f, ms) { relojes.push(setTimeout(f, ms)); }
function pararRelojes() { relojes.forEach(clearTimeout); relojes = []; }

/* ---------- red ---------- */
function recuperar(e) {
  if (restaurado && e.n <= n) return;
  cola = (e.cola || []).filter(valida).concat(cola.filter(function (p) { return !(e.cola || []).some(function (x) { return x.id === p.id; }); }));
  hechas = e.hechas || []; auto = e.auto !== false; n = e.n; restaurado = true;
  cola = cola.filter(function (p) { return hechas.indexOf(p.id) < 0; });
  // Si se recargó a media canción, esa petición vuelve a la ruleta.
  if (e.ahora && valida(e.ahora) && hechas.indexOf(e.ahora.id) < 0 && !cola.some(function (x) { return x.id === e.ahora.id; })) cola.push(e.ahora);
}
var red = conectar(['pedir', 'estado', 'llave'], function () { return llave; }, recibir, function (ok) { if (ok && modo !== 'inicio') { darLlave(); luegoPublicar(); } if (!ok && modo !== 'inicio') toast('Sin conexión, reintentando…'); });
// Envuelve la clave para que solo la abra el mando de Joan.
function darLlave() {
  if (dormida) return;
  sobre = sobre || crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']).then(function (par) {
    return Promise.all([acordar(par.privateKey, MANDO_PUB).then(function (k) { return cifrar(k, deB64(clave)); }), crypto.subtle.exportKey('jwk', par.publicKey)]);
  }).then(function (x) { return { sobre: b64(x[0]), pub: { kty: 'EC', crv: 'P-256', x: x[1].x, y: x[1].y } }; });
  sobre.then(function (x) { if (!dormida) red.claro('llave', { tele: tele, n: Date.now(), sobre: x.sobre, pub: x.pub }); }).catch(function (e) { console.error(e); });
}
var local = leer('tele', null); if (local) recuperar(local);

function valida(p) {
  return p && typeof p.id === 'string' && typeof p.dev === 'string' && typeof p.nombre === 'string' && typeof p.cancion === 'string' && /^[\w-]{11}$/.test(p.vid);
}
function recibir(d, canal) {
  if (dormida || !d) return;
  if (canal === 'llave') { if (d.tele !== tele && d.n > nacida && modo !== 'inicio') dormir(); return; }
  if (d.tele) { // mensaje de estado
    if (d.tele === tele) return;
    if (d.n > nacida && modo !== 'inicio') { dormir(); return; }
    if (modo === 'inicio') recuperar(d);
    return;
  }
  if (modo === 'inicio') return; // el invitado reenvía hasta que se confirme
  if (d.mid) { if (vistos[d.mid]) return; vistos[d.mid] = 1; }
  if (d.t === 'foto') {
    if (typeof d.dev !== 'string' || typeof d.id !== 'string' || typeof d.datos !== 'string' || d.datos.length > 70000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(d.datos)) return;
    if ((!fotos[d.dev] && Object.keys(fotos).length >= 120)) return;
    if (!fotos[d.dev] || fotos[d.dev].id !== d.id) { fotos[d.dev] = { id: d.id, datos: d.datos }; guardar('fotos', fotos); cargar(d.dev); }
    luegoPublicar();
  } else if (d.t === 'pedir' && valida(d)) {
    if (!fotos[d.dev]) return; // sin foto no se entra; el móvil la reenvía
    if (hechas.indexOf(d.id) >= 0 || (ahora && ahora.id === d.id) || cola.some(function (p) { return p.id === d.id; })) { luegoPublicar(); return; }
    if (cola.filter(function (p) { return p.dev === d.dev; }).length >= 3 || cola.length >= 150) return;
    cola.push({ id: d.id, dev: d.dev, nombre: d.nombre.slice(0, 24), cancion: d.cancion.slice(0, 90), vid: d.vid, otros: (Array.isArray(d.otros) ? d.otros : []).filter(function (v) { return /^[\w-]{11}$/.test(v); }).slice(0, 3) });
    toast(d.nombre.slice(0, 24) + ' entra en la ruleta'); cambio();
  } else if (d.t === 'quitar') quitar(d.id, d.dev);
  else if (d.t === 'mando' && typeof d.clave === 'string') comprobar(d.clave).then(function (ok) { if (ok) orden(d); });
}
function comprobar(c) {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(c)).then(function (b) { return hex(b) === MANDO_HASH; });
}
function orden(d) {
  if (d.c === 'girar') girar();
  if (d.c === 'saltar') terminar();
  if (d.c === 'pausa') pausa();
  if (d.c === 'auto') { auto = !auto; if (modo === 'espera') esperar(); publicar(); }
  if (d.c === 'quitar') quitar(d.id);
  if (d.c === 'hola') publicar();
  if (d.c === 'borrar') borrarTodo();
}
function quitar(id, dev) {
  var antes = cola.length;
  cola = cola.filter(function (p) { return !(p.id === id && (!dev || p.dev === dev)); });
  if (cola.length !== antes) { hechas.push(id); cambio(); }
}
function borrarTodo() {
  dormida = true; ['clave', 'fotos', 'tele'].forEach(function (k) { try { localStorage.removeItem('karaoke2-' + k); } catch (e) {} });
  red.claro('estado', ''); setTimeout(function () { location.reload(); }, 1200);
}
function cargar(dev) {
  var i = new Image(); i.onload = function () { imagenes[dev] = i; if (modo === 'espera') dibujar(); }; i.src = fotos[dev].datos;
}
var pend = 0;
function luegoPublicar() { clearTimeout(pend); pend = setTimeout(publicar, 150); }
function publicar() {
  if (modo === 'inicio' || dormida) return;
  hechas = hechas.slice(-200); n = Math.max(Date.now(), n + 1);
  var e = { tele: tele, n: n, modo: modo, ahora: ahora, cola: cola, hechas: hechas, auto: auto, fotos: {} };
  Object.keys(fotos).forEach(function (k) { e.fotos[k] = fotos[k].id; });
  guardar('tele', e); red.enviar('estado', e, true);
}
function cambio() {
  luegoPublicar(); pintarCuenta();
  if (modo === 'espera') { dibujar(); if (!cuenta) esperar(); }
}
function dormir() {
  dormida = true; pararRelojes(); if (yt && yt.stopVideo) yt.stopVideo();
  document.body.dataset.modo = modo = 'inicio';
  document.querySelector('#inicio h1').className = 'pega tocho'; document.querySelector('#inicio h1').style.fontSize = '9vh'; document.querySelector('#inicio h1').textContent = 'La ruleta se ha abierto en otra pantalla';
  $('empezar').textContent = 'Usar esta pantalla'; $('empezar').onclick = function () { location.reload(); }; plato(); $('empezar').focus();
}

/* ---------- pantalla ---------- */
function poner(m) { modo = m; document.body.dataset.modo = m; pararRelojes(); cuenta = 0; }
var toastT = 0;
function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { $('toast').hidden = true; }, 3500); }
function pintarCuenta() {
  var c = cola.length;
  $('cuantas').textContent = !c ? 'La ruleta está vacía' : (c === 1 ? '1 canción' : c + ' canciones') + (cuenta ? ', gira en ' + cuenta : ' en la ruleta');
  $('pista').textContent = c ? c + ' en la ruleta' : 'Escanea y pide la tuya';
  $('girar').disabled = !c;
}
function esperar() {
  poner('espera'); ahora = null; dibujar();
  if (auto && cola.length) {
    cuenta = ESPERA;
    (function tic() { pintarCuenta(); luego(function () { cuenta--; if (cuenta > 0) tic(); else girar(); }, 1000); })();
  }
  pintarCuenta(); (cola.length ? $('girar') : document.body).focus();
}
function dibujar() {
  var lista = cola.slice();
  if (lista.length > 16) lista = barajar(lista).slice(0, 16);
  preparar(lista);
}
function preparar(lista) {
  porciones = lista.slice();
  while (porciones.length && porciones.length < 6) porciones = porciones.concat(lista);
  var c = $('disco').getContext('2d'), N = porciones.length || 12, a = 2 * Math.PI / N, R = 456, aro = 74;
  c.clearRect(0, 0, 1000, 1000); c.save(); c.translate(500, 500);
  for (var i = 0; i < N; i++) {
    var p = porciones[i], im = p && imagenes[p.dev];
    c.save(); c.rotate(i * a); // la porción mira hacia arriba
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, -Math.PI / 2 - a / 2, -Math.PI / 2 + a / 2); c.closePath(); c.clip();
    var tono = COLORES[(N % COLORES.length === 1 && i === N - 1) ? 2 : i % COLORES.length]; c.fillStyle = tono; c.fillRect(-R, -R, 2 * R, R + 10);
    if (im) {
      // la foto llena la porción por debajo del nombre
      var ancho = Math.min(2 * R * Math.sin(Math.min(a, Math.PI) / 2), 2 * R), alto = R - aro, e = Math.max(ancho / im.width, Math.min(alto, ancho * 1.34) / im.height);
      c.drawImage(im, -im.width * e / 2, -R + aro * .7 - im.height * e * .16, im.width * e, im.height * e);
    }
    c.fillStyle = tono; c.beginPath(); c.arc(0, 0, R, -Math.PI / 2 - a / 2, -Math.PI / 2 + a / 2); c.arc(0, 0, R - aro, -Math.PI / 2 + a / 2, -Math.PI / 2 - a / 2, true); c.closePath(); c.fill();
    if (p) letrero(c, p.nombre.toUpperCase(), R - aro / 2, a * .9, N > 10 ? 40 : 52);
    c.restore();
    c.save(); c.rotate(i * a - a / 2); c.fillStyle = '#111'; c.fillRect(-3.5, -R, 7, R); c.restore();
  }
  var g = c.createLinearGradient(-500, -500, 500, 500); ['#8f5f12', '#ffe9a3', '#f2c14b', '#8f5f12', '#ffe9a3', '#a8741a'].forEach(function (x, k) { g.addColorStop(k / 5, x); });
  c.strokeStyle = g; c.lineWidth = 34; c.beginPath(); c.arc(0, 0, R + 18, 0, 7); c.stroke();
  c.lineWidth = 6; c.beginPath(); c.arc(0, 0, R - aro, 0, 7); c.stroke();
  for (var b = 0; b < 36; b++) { c.fillStyle = '#fff'; c.beginPath(); c.arc((R + 18) * Math.cos(b * Math.PI / 18), (R + 18) * Math.sin(b * Math.PI / 18), 6, 0, 7); c.fill(); }
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 78, 0, 7); c.fill(); c.fillStyle = '#ff2f9e'; c.beginPath(); c.arc(0, 0, 62, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.font = '900 80px Montserrat, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('\u266B', 0, 4);
  c.restore();
}
// Escribe un nombre siguiendo la curva del aro.
function letrero(c, t, r, angulo, cuerpo) {
  c.font = cuerpo + 'px Anton, Impact, sans-serif'; c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = '#111'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  t = corta(c, t, r * angulo); var total = c.measureText(t).width, x = -total / 2;
  Array.from(t).forEach(function (l) { var w = c.measureText(l).width; c.save(); c.rotate((x + w / 2) / r); c.strokeText(l, 0, -r); c.fillText(l, 0, -r); c.restore(); x += w; });
}
/* ---------- plató ---------- */
function paneles(dev) {
  var otros = barajar(Object.keys(fotos).filter(function (k) { return k !== dev; })).slice(0, 4), P = $('paneles'); P.textContent = '';
  for (var i = 0; i < 5; i++) {
    var d = [otros[2], otros[0], dev, otros[1], otros[3]][i], e = document.createElement('i'); // primero los de al lado del ganador
    if (d && fotos[d]) e.style.backgroundImage = 'url(' + fotos[d].datos + ')';
    P.appendChild(e);
  }
}
function plato() {
  var c = $('ciudad').getContext('2d'), g = c.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, '#7a3cff'); g.addColorStop(.25, '#ff2f9e'); g.addColorStop(.48, '#ff8a3c'); g.addColorStop(.68, '#ffe63b'); g.addColorStop(1, '#35e05a');
  c.fillStyle = g; c.fillRect(0, 0, 1280, 720);
  for (var x = 0; x < 1280;) { // edificios con ventanas encendidas
    var w = 50 + Math.random() * 80, h = 70 + Math.random() * 250; c.fillStyle = '#0a0c3a'; c.fillRect(x, 510 - h, w, h);
    for (var yy = 520 - h; yy < 500; yy += 13) for (var xx = x + 7; xx < x + w - 8; xx += 11) if (Math.random() < .32) { c.fillStyle = ['rgba(255,214,140,.55)', 'rgba(140,170,255,.5)', 'rgba(255,255,255,.4)'][Math.random() * 3 | 0]; c.fillRect(xx, yy, 5, 6); }
    x += w + 5;
  }
  var d = 'M0 50'; for (var i = 1; i <= 200; i++) { var k = i % 100, pico = Math.sin(k * 1.7) * Math.sin(k * .31) * (k % 3 ? 14 : 44); d += 'L' + i * 12 + ' ' + (50 + pico).toFixed(1); } // se repite a la mitad para el bucle
  $('onda').setAttribute('d', d); paneles('');
}
function corta(c, t, ancho) {
  if (c.measureText(t).width <= ancho) return t;
  while (t.length > 1 && c.measureText(t + '…').width > ancho) t = t.slice(0, -1);
  return t.trim() + '…';
}
function azar(m) { return crypto.getRandomValues(new Uint32Array(1))[0] % m; }
function barajar(l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = azar(i + 1), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }

/* ---------- ruleta ---------- */
function girar() {
  if (modo !== 'espera' || !cola.length) return;
  // Al azar entre todas, pero nadie canta dos seguidas si hay más gente.
  var otros = cola.filter(function (p) { return p.dev !== ultimo; }), bombo = otros.length ? otros : cola;
  var gana = bombo[azar(bombo.length)];
  poner('girando'); publicar();
  preparar([gana].concat(barajar(cola.filter(function (p) { return p !== gana; })).slice(0, 15)));
  var sitios = []; porciones.forEach(function (p, i) { if (p === gana) sitios.push(i); });
  var N = porciones.length, paso = 360 / N, i = sitios[azar(sitios.length)];
  var meta = -i * paso + (azar(700) / 1000 - .35) * paso; // la porción 0 se dibuja arriba, bajo la flecha
  var desde = ((giro % 360) + 360) % 360, hasta = 360 * 7 + ((meta % 360) + 360) % 360, DUR = 7500, t0 = performance.now(), anterior = -1, fin = false;
  function cuadro(t) {
    if (modo !== 'girando' || fin) return;
    var x = Math.min(1, Math.max(0, (t - t0) / DUR)), e = 1 - Math.pow(1 - x, 3.6);
    giro = desde + (hasta - desde) * e; $('disco').style.transform = 'rotate(' + giro + 'deg)';
    var casilla = Math.floor(giro / paso + .5); if (casilla !== anterior) { anterior = casilla; pitido(900, .03, .12); }
    if (x < 1) requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
  luego(function () {
    fin = true; giro = hasta; $('disco').style.transform = 'rotate(' + giro + 'deg)'; revelar(gana);
  }, DUR + 400);
}
function revelar(p) {
  if (!cola.some(function (x) { return x.id === p.id; })) { esperar(); publicar(); return; } // la quitaron mientras giraba
  poner('gana'); cola = cola.filter(function (x) { return x.id !== p.id; }); ahora = p; ultimo = p.dev;
  $('ganaNombre').textContent = p.nombre; $('ganaCancion').textContent = p.cancion; $('ganaNombre').style.fontSize = Math.min(24, 270 / Math.max(6, p.nombre.length)) + 'vh'; paneles(p.dev);
  [523, 659, 784, 1047].forEach(function (f, i) { setTimeout(function () { pitido(f, .22, .2); }, i * 130); });
  publicar(); luego(function () { cantar(p); }, 6000);
}
function pitido(f, dur, vol) {
  if (!audio) return;
  try {
    var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + dur);
  } catch (e) {}
}

/* ---------- vídeo ---------- */
function cantar(p) {
  poner('canta'); suena = p.vid; reserva = (p.otros || []).slice(); $('seguir').textContent = 'Pausa'; pintarCuenta();
  $('cantaNombre').textContent = p.nombre; $('cantaCancion').textContent = p.cancion; $('cantaFoto').style.backgroundImage = fotos[p.dev] ? 'url(' + fotos[p.dev].datos + ')' : ''; publicar(); $('seguir').focus();
  if (ytListo) yt.loadVideoById(suena); else crearPlayer(suena);
  luego(function () { if (!sonando()) $('pista').textContent = 'Si no arranca, pulsa Seguir o Saltar'; }, 12000);
}
function sonando() { try { return yt.getPlayerState() === 1; } catch (e) { return false; } }
function crearPlayer(vid) {
  if (!window.YT || !YT.Player) { luego(function () { if (modo === 'canta') crearPlayer(suena); }, 500); return; }
  if (yt) { luego(function () { if (modo === 'canta' && ytListo) yt.loadVideoById(suena); }, 1500); return; }
  yt = new YT.Player('yt', {
    videoId: vid, width: '100%', height: '100%', playerVars: { autoplay: 1, rel: 0, playsinline: 1, iv_load_policy: 3, origin: location.origin },
    events: {
      onReady: function () { ytListo = true; if (modo === 'canta') { if (suena !== vid) yt.loadVideoById(suena); else yt.playVideo(); } else yt.stopVideo(); },
      onStateChange: function (e) {
        if (modo !== 'canta') return;
        if (e.data === 0) terminar();
        if (e.data === 1) { $('seguir').textContent = 'Pausa'; pintarCuenta(); }
        if (e.data === 2) { $('seguir').textContent = 'Seguir'; }
      },
      onError: function () { if (modo !== 'canta') return; if (reserva.length) { suena = reserva.shift(); yt.loadVideoById(suena); } else { toast('YouTube no deja poner ese vídeo aquí. ' + ahora.nombre + ', elige otra versión.'); terminar(); } }
    }
  });
}
function pausa() { if (modo !== 'canta' || !ytListo) return; if (sonando()) yt.pauseVideo(); else yt.playVideo(); }
function terminar() {
  if (modo !== 'canta' && modo !== 'gana') return;
  if (ytListo) yt.stopVideo();
  if (ahora) hechas.push(ahora.id);
  esperar(); publicar();
}

/* ---------- arranque ---------- */
function qr(id) { var q = qrcode(0, 'M'); q.addData(URL_INVITADOS); q.make(); $(id).innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
qr('qr'); qr('qr2');
$('empezar').onclick = function () {
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
  try { var r = document.documentElement.requestFullscreen(); if (r) r.catch(function () {}); } catch (e) {}
  despierta(); esperar(); darLlave(); publicar();
};
$('girar').onclick = girar; $('saltar').onclick = terminar; $('seguir').onclick = pausa;
function despierta() { try { navigator.wakeLock.request('screen').catch(function () {}); } catch (e) {} }
document.addEventListener('visibilitychange', function () { if (!document.hidden && modo !== 'inicio') despierta(); });
document.addEventListener('keydown', function (e) {
  var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], b = Array.prototype.filter.call(document.querySelectorAll('button'), function (x) { return x.offsetParent && !x.disabled; });
  if (!b.length) return;
  var i = b.indexOf(document.activeElement);
  if (d) { b[(i + d + b.length) % b.length].focus(); e.preventDefault(); } else if (e.key === 'Enter' && i < 0) { b[0].focus(); b[0].click(); e.preventDefault(); }
});
if (document.fonts && document.fonts.load) document.fonts.load('40px Anton').then(function () { if (modo === 'espera') dibujar(); }, function () {});
var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
plato(); $('empezar').focus();
