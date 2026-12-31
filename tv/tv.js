var $ = function (i) { return document.getElementById(i); };
var COLORES = ['#ffc62e', '#0f8b8d', '#fff3dc', '#f0642f', '#3b2a78', '#ff9db5'];
var CLAROS = { '#ffc62e': 1, '#fff3dc': 1, '#ff9db5': 1, '#f0642f': 1 };
var ESPERA = 20, tele = nuevoId(), nacida = Date.now(), modo = 'inicio', restaurado = false, dormida = false;
var cola = [], hechas = [], ahora = null, ultimo = '', auto = true, vistos = {}, n = 0;
var giro = 0, porciones = [], cuenta = 0, relojes = [], audio = null, yt = null, ytListo = false, suena = '', reserva = [];
var URL_INVITADOS = new URL('../', location.href).href.split('#')[0];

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
var red = conectar('pedir', recibir, function (ok) { if (ok && modo !== 'inicio') luegoPublicar(); if (!ok && modo !== 'inicio') toast('Sin conexión, reintentando…'); });
red.suscribir('estado');
var local = leer('tele', null); if (local) recuperar(local);

function valida(p) {
  return p && typeof p.id === 'string' && typeof p.dev === 'string' && typeof p.nombre === 'string' && typeof p.cancion === 'string' && /^[\w-]{11}$/.test(p.vid);
}
function recibir(d) {
  if (dormida) return;
  if (d.tele) { // mensaje de estado
    if (d.tele === tele) return;
    if (d.n > nacida && modo !== 'inicio') { dormir(); return; }
    if (modo === 'inicio') recuperar(d);
    return;
  }
  if (modo === 'inicio') return; // el invitado reenvía hasta que se confirme
  if (d.mid) { if (vistos[d.mid]) return; vistos[d.mid] = 1; }
  if (d.t === 'pedir' && valida(d)) {
    if (hechas.indexOf(d.id) >= 0 || (ahora && ahora.id === d.id) || cola.some(function (p) { return p.id === d.id; })) { luegoPublicar(); return; }
    if (cola.filter(function (p) { return p.dev === d.dev; }).length >= 3 || cola.length >= 150) return;
    cola.push({ id: d.id, dev: d.dev, nombre: d.nombre.slice(0, 24), cancion: d.cancion.slice(0, 90), vid: d.vid, otros: (Array.isArray(d.otros) ? d.otros : []).filter(function (v) { return /^[\w-]{11}$/.test(v); }).slice(0, 3) });
    toast(d.nombre.slice(0, 24) + ' entra en la ruleta'); cambio();
  } else if (d.t === 'quitar') quitar(d.id, d.dev);
  else if (d.t === 'mando' && typeof d.clave === 'string') comprobar(d.clave).then(function (ok) { if (ok) orden(d); });
}
function comprobar(c) {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(c)).then(function (b) {
    return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('') === MANDO_HASH;
  });
}
function orden(d) {
  if (d.c === 'girar') girar();
  if (d.c === 'saltar') terminar();
  if (d.c === 'pausa') pausa();
  if (d.c === 'auto') { auto = !auto; if (modo === 'espera') esperar(); publicar(); }
  if (d.c === 'quitar') quitar(d.id);
}
function quitar(id, dev) {
  var antes = cola.length;
  cola = cola.filter(function (p) { return !(p.id === id && (!dev || p.dev === dev)); });
  if (cola.length !== antes) { hechas.push(id); cambio(); }
}
var pend = 0;
function luegoPublicar() { clearTimeout(pend); pend = setTimeout(publicar, 150); }
function publicar() {
  if (modo === 'inicio' || dormida) return;
  hechas = hechas.slice(-200); n = Math.max(Date.now(), n + 1);
  var e = { tele: tele, n: n, modo: modo, ahora: ahora, cola: cola, hechas: hechas, auto: auto };
  guardar('tele', e); red.enviar('estado', e, true);
}
function cambio() {
  luegoPublicar(); pintarCuenta();
  if (modo === 'espera') { dibujar(); if (!cuenta) esperar(); }
}
function dormir() {
  dormida = true; pararRelojes(); if (yt && yt.stopVideo) yt.stopVideo();
  document.body.dataset.modo = modo = 'inicio';
  document.querySelector('#inicio h1').textContent = 'La ruleta se ha abierto en otra pantalla';
  $('empezar').textContent = 'Usar esta pantalla'; $('empezar').onclick = function () { location.reload(); }; $('empezar').focus();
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
  poner('espera'); ahora = null; $('gana').hidden = true; dibujar();
  if (auto && cola.length) {
    cuenta = ESPERA;
    (function tic() { pintarCuenta(); luego(function () { cuenta--; if (cuenta > 0) tic(); else girar(); }, 1000); })();
  }
  pintarCuenta(); (cola.length ? $('girar') : document.body).focus();
}
function dibujar() {
  var lista = cola.slice();
  if (lista.length > 24) lista = barajar(lista).slice(0, 24);
  preparar(lista);
}
function preparar(lista) {
  porciones = lista.slice();
  while (porciones.length && porciones.length < 6) porciones = porciones.concat(lista);
  var c = $('disco').getContext('2d'), N = porciones.length || 12, a = 2 * Math.PI / N;
  c.clearRect(0, 0, 1000, 1000); c.save(); c.translate(500, 500);
  for (var i = 0; i < N; i++) {
    var k = i % COLORES.length; if (i === N - 1 && k === 0) k = 1;
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 484, i * a - a / 2, i * a + a / 2); c.closePath();
    c.fillStyle = COLORES[k]; c.fill();
    if (porciones[i]) {
      c.save(); c.rotate(i * a); c.fillStyle = CLAROS[COLORES[k]] ? '#2a0510' : '#fff3dc'; c.textAlign = 'right'; c.textBaseline = 'middle';
      var t = Math.min(54, 1500 / N); c.font = '900 ' + t + 'px Rubik, sans-serif'; c.fillText(corta(c, porciones[i].nombre, 320), 456, N < 17 ? -t * .4 : 0);
      if (N < 17) { c.font = '500 ' + t * .55 + 'px Rubik, sans-serif'; c.fillText(corta(c, porciones[i].cancion, 320), 456, t * .5); }
      c.restore();
    }
  }
  c.lineWidth = 16; c.strokeStyle = '#7d0a1f'; c.beginPath(); c.arc(0, 0, 490, 0, 7); c.stroke();
  c.fillStyle = '#7d0a1f'; c.beginPath(); c.arc(0, 0, 74, 0, 7); c.fill();
  c.restore();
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
  preparar([gana].concat(barajar(cola.filter(function (p) { return p !== gana; })).slice(0, 23)));
  var sitios = []; porciones.forEach(function (p, i) { if (p === gana) sitios.push(i); });
  var N = porciones.length, paso = 360 / N, i = sitios[azar(sitios.length)];
  var meta = -i * paso + (azar(700) / 1000 - .35) * paso; // la flecha está a la derecha (0 grados)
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
  $('ganaNombre').textContent = p.nombre; $('ganaCancion').textContent = p.cancion; $('gana').hidden = false;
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
  $('cantaNombre').textContent = p.nombre; $('cantaCancion').textContent = p.cancion; publicar(); $('seguir').focus();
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
qr('qr'); qr('qr2'); $('url').textContent = URL_INVITADOS.replace(/^https?:\/\//, '').replace(/\/$/, '');
$('empezar').onclick = function () {
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
  try { var r = document.documentElement.requestFullscreen(); if (r) r.catch(function () {}); } catch (e) {}
  despierta(); esperar(); publicar();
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
if (document.fonts && document.fonts.load) document.fonts.load('900 40px Rubik').then(function () { if (modo === 'espera') dibujar(); }, function () {});
var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
$('empezar').focus();
