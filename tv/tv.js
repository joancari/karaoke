var $ = function (i) { return document.getElementById(i); };
var COLORES = ['#6d0f1e', '#f3e2bf', '#241210'];
var VERSION = 33, ESPERA = 30, tele = nuevoId(), nacida = Date.now(), modo = 'inicio', restaurado = false, dormida = false;
var cola = [], hechas = [], ahora = null, ultimo = '', auto = true, vistos = {}, n = 0;
var cabezas = {}, empezado = false, visto = false, presentando = false, sonando2 = null, dueto = false;
var giro = 0, porciones = [], cuenta = 0, relojes = [], audio = null, yt = null, ytListo = false, suena = '', reserva = [];

// Clave de la fiesta: la crea esta tele, va en el QR y cifra todo lo que se envía.
var clave = leer('clave', null);
if (!clave) { clave = b64(crypto.getRandomValues(new Uint8Array(16))); guardar('clave', clave); }
var llave = importar(clave), fotos = leer('perfiles', {}), imagenes = {}, personas = {}, sobre = null;
var URL_INVITADOS = new URL('../', location.href).href.split('#')[0] + '#' + clave;
var llegada = Object.keys(fotos).sort(function (a, b) { return fotos[a].t - fotos[b].t; }), entradas = [], entrando = false;

function luego(f, ms) { relojes.push(setTimeout(f, ms)); }
function pararRelojes() { relojes.forEach(clearTimeout); relojes = []; }

/* ---------- red ---------- */
function recuperar(e) {
  if (restaurado && e.n <= n) return;
  cola = (e.cola || []).filter(valida).concat(cola.filter(function (p) { return !(e.cola || []).some(function (x) { return x.id === p.id; }); }));
  hechas = e.hechas || []; empezado = !!e.empezado; visto = !!e.visto; dueto = !!e.dueto; auto = e.auto !== false; n = e.n; restaurado = true;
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
// Una tele con la página antigua guardaba las cabezas nuevas como recorte sin cuerpo: se vuelven a pedir al móvil.
llegada.forEach(function (k) { if (fotos[k].c === 1) fotos[k].id += '~'; cargar(k); });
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
  var esJpeg = function (x, tope) { return typeof x === 'string' && x.length < tope && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x); };
  if (d.t === 'perfil') {
    if (typeof d.dev !== 'string' || d.dev.length > 40 || typeof d.id !== 'string' || typeof d.nombre !== 'string' || !d.nombre.trim() || !esJpeg(d.datos, 90000)) return;
    var F = fotos[d.dev], nuevo = !F; if (nuevo && llegada.length >= 60) return;
    if (nuevo || F.id !== d.id || F.n !== d.nombre.slice(0, 18)) {
      var otra = nuevo || F.id !== d.id;
      fotos[d.dev] = { id: d.id, n: d.nombre.slice(0, 18), datos: d.datos, mini: esJpeg(d.mini, 5000) ? d.mini : '', c: d.c === 3 ? 3 : d.c === 2 ? 2 : d.c ? 1 : 0, d: d.d | 0, t: nuevo ? Date.now() : F.t };
      guardar('perfiles', fotos); publicarCaras();
      if (nuevo) { llegada.push(d.dev); if (empezado) entradas.push(d.dev); }
      if (otra) cargar(d.dev); else { sentar(); apuntados(); }
    }
    luegoPublicar();
  } else if (d.t === 'pedir' && valida(d)) {
    if (!fotos[d.dev]) return; // sin foto no se entra; el móvil la reenvía
    if (hechas.indexOf(d.id) >= 0 || (ahora && ahora.id === d.id) || cola.some(function (p) { return p.id === d.id; })) { luegoPublicar(); return; }
    if (cola.filter(function (p) { return p.dev === d.dev; }).length >= 3 || cola.length >= 150) return;
    var con = typeof d.con === 'string' && d.con !== d.dev && fotos[d.con] ? d.con : null;
    cola.push({ id: d.id, dev: d.dev, con: con, nombre: fotos[d.dev].n, nombre2: con ? fotos[con].n : '', cancion: d.cancion.slice(0, 90), vid: d.vid, otros: (Array.isArray(d.otros) ? d.otros : []).filter(function (v) { return /^[\w-]{11}$/.test(v); }).slice(0, 3) });
    toast(quien(cola[cola.length - 1]) + (con ? ' entran' : ' entra') + ' en la ruleta'); cambio();
  } else if (d.t === 'quitar') quitar(d.id, d.dev);
  else if (d.t === 'mando' && typeof d.clave === 'string') comprobar(d.clave).then(function (ok) { if (ok) mandato(d); });
}
function comprobar(c) {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(c)).then(function (b) { return hex(b) === MANDO_HASH; });
}
function mandato(d) {
  if (d.c === 'girar') girar();
  if (d.c === 'saltar') { if (modo === 'cabecera') finCabecera(); else if (presentando) finDesfile(true); else terminar(); }
  if (d.c === 'inicio') inicio();
  if (d.c === 'sorpresa') sorpresa();
  if (d.c === 'qr') mostrarQR();
  if (d.c === 'info') { $('info').hidden = !$('info').hidden; if (!$('info').hidden) informe(); }
  if (d.c === 'pausa') pausa();
  if (d.c === 'otra') otraVersion();
  if (d.c === 'auto') { auto = !auto; if (modo === 'espera') esperar(); publicar(); }
  if (d.c === 'quitar') quitar(d.id);
  if (d.c === 'hola') publicar();
  if (d.c === 'borrar') borrarTodo();
}
function quitar(id, dev) {
  var antes = cola.length;
  cola = cola.filter(function (p) { return !(p.id === id && (!dev || p.dev === dev || p.con === dev)); });
  if (cola.length !== antes) { hechas.push(id); cambio(); }
}
function borrarTodo() {
  dormida = true; ['clave', 'perfiles', 'fotos', 'tele'].forEach(function (k) { try { localStorage.removeItem('karaoke2-' + k); } catch (e) {} });
  red.claro('estado', ''); red.claro('caras', ''); setTimeout(function () { location.reload(); }, 1200);
}
function quien(p) { return p.nombre + (p.nombre2 ? ' y ' + p.nombre2 : ''); }
function cargar(dev) {
  var F = fotos[dev], i = new Image();
  i.onload = function () {
    if (fotos[dev] !== F) return;
    var p = F.c ? Caras.desempaquetar(i) : null; if (F.c === 1 && esMuneca(p)) F.c = 3;
    personas[dev] = p; cabezas[dev] = p && F.c > 1 ? soloCabeza(p, F.c === 3) : null;
    if (!cabezas[dev]) calva.then(function (b) { if (b && fotos[dev] === F) { cabezas[dev] = soloCabeza(cabezaDe(b, p || i, !!p), true); if (modo === 'espera') dibujar(); sentar(); apuntados(); } });
    (p ? (F.c === 3 ? Caras.vestir(p) : Promise.resolve(p)).then(function (q) { return Caras.montar(q, F.d); }) : Promise.resolve(i)).then(function (c) { if (fotos[dev] === F) { imagenes[dev] = c; if (modo === 'espera') dibujar(); sentar(); apuntados(); } });
  };
  i.src = F.datos;
}
// Sin óvalo también hay muñeco entero: la foto se pone en la cara de una cabeza neutra.
var calva = new Promise(function (si) { var b = new Image(); b.onload = function () { si(b); }; b.onerror = function () { si(null); }; b.src = '../img/pelo/cabeza.webp?v=19'; });
function esMuneca(p) { var a = function (y) { return p.getContext('2d').getImageData(150, y, 1, 1).data[3]; }; return a(375) > 200 && a(398) < 60; }
function cabezaDe(b, im, recorte) {
  var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, cx = w / 2, cy = h * .42, rx = Math.min(w, h) * .25;
  if (recorte) { // el recorte lleva la coronilla en y=60; el ancho de la cabeza se mide justo debajo
    var d = im.getContext('2d').getImageData(0, 0, w, h).data, L = [];
    for (var y = 80; y < 140; y += 4) { var m = 0; for (var i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 128) m++; if (m) L.push(m); }
    L.sort(function (q, r) { return q - r; }); rx = Math.max(30, Math.min(110, (L[L.length >> 1] || 120) * .46)); cy = 60 + rx * 1.5;
  }
  var o = Caras.lienzo(300, 400), c = o.getContext('2d'), k = Caras.lienzo(300, 400), x = k.getContext('2d'), s = 75 / rx;
  c.drawImage(b, 0, 0, 300, 400); x.drawImage(im, 150 - cx * s, 193 - cy * s, w * s, h * s);
  x.globalCompositeOperation = 'destination-in'; x.translate(150, 193); x.scale(75, 97); var g = x.createRadialGradient(0, 0, .84, 0, 0, 1); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-3, -3, 6, 6);
  c.drawImage(k, 0, 0); return o;
}
var pendCaras = 0;
function publicarCaras() {
  clearTimeout(pendCaras); pendCaras = setTimeout(function () { var m = {}; llegada.forEach(function (k) { if (fotos[k].mini) m[k] = fotos[k].mini; }); if (!dormida) red.enviar('caras', m, true); }, 400);
}
// Del encuadre fijo del móvil (cara de 150 px, barbilla en y=290) se queda la cabeza y un poco de cuello, que tapa el muñeco.
function soloCabeza(p, muneca) {
  var o = Caras.lienzo(300, 400), c = o.getContext('2d');
  if (muneca) c.drawImage(p, 0, 0, 300, 400); else { // la cabeza de muñeco ya llega entera del móvil
  c.beginPath(); c.moveTo(0, 0); c.lineTo(300, 0); c.lineTo(300, 200); c.bezierCurveTo(282, 245, 236, 268, 197, 291); c.lineTo(190, 345); c.lineTo(110, 345); c.lineTo(103, 291); c.bezierCurveTo(64, 268, 18, 245, 0, 200); c.closePath();
  c.filter = 'blur(1.5px)'; c.fill(); c.filter = 'none'; c.globalCompositeOperation = 'source-in'; c.drawImage(p, 0, 0, 300, 400); }
  // sombra bajo la barbilla y contraluces de teatro, pintados una sola vez
  c.globalCompositeOperation = 'source-atop'; var g = c.createLinearGradient(0, 285, 0, 335); g.addColorStop(0, 'rgba(10,4,20,0)'); g.addColorStop(1, 'rgba(10,4,20,.75)'); c.fillStyle = g; c.fillRect(0, 285, 300, 115);
  var s = Caras.lienzo(300, 400), x = s.getContext('2d'); x.drawImage(o, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffd79a'; x.fillRect(0, 0, 300, 400);
  c.globalCompositeOperation = 'destination-over'; c.filter = 'blur(5px)'; c.globalAlpha = .55; c.drawImage(s, 0, -3); c.filter = 'none'; c.globalAlpha = 1;
  return o;
}
// Muñeco de concurso: la cabeza de la foto sobre un cuerpo 3D. El traje depende del orden de llegada.
function muneco(dev) {
  var m = el('div', 'figura muneco'), k = Caras.lienzo(300, 400), t = Math.max(0, llegada.indexOf(dev)) % 9;
  k.className = 'cabeza'; k.getContext('2d').drawImage(cabezas[dev], 0, 0); m.appendChild(k);
  ['a', 'b'].forEach(function (p) { var i = new Image(); i.className = 'cuerpo ' + p; i.alt = ''; i.src = '../img/m' + t + p + '.webp?v=17'; m.appendChild(i); });
  m.style.setProperty('--ritmo', (2.6 + (t * 7 % 5) * .22).toFixed(2) + 's'); m.style.setProperty('--fase', (-t * .73).toFixed(2) + 's');
  return m;
}
// Una copia de la persona para poner en pantalla: recortada, o su foto enmarcada si no hay recorte.
function figura(dev) {
  if (cabezas[dev]) return muneco(dev);
  var o = document.createElement('canvas'), f = personas[dev] || imagenes[dev]; o.width = 300; o.height = 400; o.className = personas[dev] ? 'figura' : 'figura cuadro';
  if (!f) return o;
  var c = o.getContext('2d'), g = c.createLinearGradient(0, 0, 0, 400); c.drawImage(f, 0, 0, 300, 400);
  // luz de teatro ya pintada: la parte baja en penumbra y, si va recortada, un contraluz cálido por detrás
  g.addColorStop(.5, 'rgba(6,6,20,0)'); g.addColorStop(1, 'rgba(6,6,20,.62)'); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, 0, 300, 400);
  if (personas[dev]) {
    var b = Caras.lienzo(300, 400), x = b.getContext('2d'); x.drawImage(f, 0, 0, 300, 400); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#ffd79a'; x.fillRect(0, 0, 300, 400);
    c.globalCompositeOperation = 'destination-over'; c.drawImage(b, 0, -2); c.filter = 'blur(7px)'; c.globalAlpha = .7; c.drawImage(b, 0, -5); c.filter = 'none';
  }
  return o;
}
/* ---------- mesas ---------- */
function manos() { var m = el('div', 'manos'); m.appendChild(el('i')); m.appendChild(el('i')); m.style.setProperty('--r', (.2 + Math.random() * .12).toFixed(2) + 's'); m.style.setProperty('--d', (-Math.random()).toFixed(2) + 's'); return m; }
// Mesitas redondas de dos, con el centro libre para ver el escenario. Hasta 10 caben en cinco mesas; con más gente se estrechan y se abren otras a los lados, hasta 14.
// x: centro de la mesa; y: donde toca el suelo; k: escala; n: sillas. Las de atrás van en los huecos de las de delante. Se llenan en este orden.
function mesas(total) {
  var D = function (x, k) { return { x: x, y: 1080 - 86 * k, k: k, n: 2, z: 9, w: 228, sep: 105, sube: 159, velas: 172, pie: 84, cs: 74, cw: 138, ch: 52 }; }, A = function (x, y, k, n, z) { return { x: x, y: y, k: k, n: n, z: z, w: 174, sep: 62, sube: 124, velas: 133, pie: 62, cs: 54, cw: 102, ch: 40, atras: true }; };
  return total <= 10 ? [D(960, 1), D(340, 1), D(1580, 1), A(650, 814, 1, 2, 5), A(1270, 814, 1, 2, 5)]
    : [D(730, .8), D(1190, .8), D(270, .8), D(1650, .8), A(500, 814, .9, 1, 5), A(1420, 814, .9, 1, 5), A(190, 695, .85, 2, 1), A(1730, 695, .85, 2, 1)];
}
function plazas(M) {
  var P = [];
  M.forEach(function (m) { for (var i = 0; i < m.n; i++) { var l = m.n > 1 ? (i ? 1 : -1) : 0; P.push({ x: m.x + l * m.sep * m.k, y: m.y - m.sube * m.k, w: m.w * m.k, z: m.z, atras: m.atras, cx: l * (m.cs - m.sep) * m.k, cy: (m.sube - m.pie) * m.k, cw: m.cw * m.k * (l ? 1 : 1.4), ch: m.ch * m.k, giro: l * -2 }); } });
  return P;
}
// Recorte de cada mueble en la imagen de 1920x1080: izquierda, arriba y ancho, medidos desde el centro de la mesa en el suelo.
var MUEBLES = {mesa: [-307, -219, 581], silla: [-202, -375, 340], mesa2: [-225, -164, 412], silla2: [-163, -274, 275]}, montadas = 0;
function mueble(que, x, m, z) {
  var q = que + (m.atras ? '2' : ''), r = MUEBLES[q], i = new Image(); i.alt = ''; i.className = 'mueble'; i.src = '../img/' + q + '.webp?v=33';
  i.style.cssText = 'left:' + (x + r[0] * m.k).toFixed(1) + 'px;top:' + (m.y + r[1] * m.k).toFixed(1) + 'px;width:' + (r[2] * m.k).toFixed(1) + 'px;z-index:' + z; $('mesitas').appendChild(i);
}
function montar(M) {
  if (montadas === M.length) return; montadas = M.length; $('mesitas').textContent = '';
  M.forEach(function (m, j) {
    for (var i = 0; i < m.n; i++) mueble('silla', m.x + (m.n > 1 ? (i ? 1 : -1) * m.sep * m.k : 0), m, m.z);
    mueble('mesa', m.x, m, m.z + 2);
    var v = el('i', 'llama'); v.style.cssText = 'left:' + m.x + 'px;top:' + (m.y - m.velas * m.k) + 'px;z-index:' + (m.z + 2) + ';transform:scale(' + m.k * (m.atras ? .76 : 1) + ');animation-delay:-' + (j * .7).toFixed(1) + 's'; $('mesitas').appendChild(v);
  });
}
// El nombre ocupa la tarjetita entera: en una línea o, si así sale más grande, en dos.
var regla = null;
function rotular(e, t, w, h) {
  regla = regla || Caras.lienzo(1, 1).getContext('2d'); regla.font = '900 100px Montserrat, sans-serif';
  var mide = function (x) { return Math.max(1, regla.measureText(x).width / 100); }, W = w * .88, mejor = [Math.min(h * .62, W / mide(t)), t];
  for (var i = t.indexOf(' '); i > 0; i = t.indexOf(' ', i + 1)) {
    var a = t.slice(0, i), b = t.slice(i + 1), c = Math.min(h * .43, W / Math.max(mide(a), mide(b))); if (c > mejor[0]) mejor = [c, a + '\n' + b];
  }
  e.textContent = mejor[1]; e.style.fontSize = mejor[0].toFixed(1) + 'px';
}
function sentar() {
  var g = $('gradas'), M = mesas(llegada.length), P = plazas(M), N = P.length, sitio = []; llegada.forEach(function (k, i) { sitio[i % N] = k; });
  montar(M);
  while (g.children.length > N) g.removeChild(g.lastChild);
  while (g.children.length < N) { var s = el('div', 'silla'); s.appendChild(el('div', 'ocupante')); s.appendChild(el('b', 'chapa')); s.appendChild(manos()); g.appendChild(s); }
  P.forEach(function (p, i) {
    var s = g.children[i], dev = sitio[i], o = s.children[0], F = dev && fotos[dev], fuera = dev && entradas.indexOf(dev) >= 0;
    var sello = F && imagenes[dev] ? dev + F.id : ''; s.dataset.dev = dev || '';
    s.style.left = p.x + 'px'; s.style.top = p.y + 'px'; s.style.setProperty('--w', p.w + 'px'); s.style.setProperty('--z', p.z); s.classList.toggle('atras', !!p.atras); s.style.setProperty('--cx', p.cx + 'px'); s.style.setProperty('--cy', p.cy + 'px'); s.style.setProperty('--cw', p.cw + 'px'); s.style.setProperty('--ch', p.ch + 'px'); s.style.setProperty('--giro', p.giro + 'deg');
    if (o.dataset.sello !== sello) { o.dataset.sello = sello; o.textContent = ''; if (sello) o.appendChild(figura(dev)); s.classList.toggle('con', !!(sello && cabezas[dev])); }
    s.classList.toggle('vacia', !sello || fuera); rotular(s.children[1], F && !fuera ? F.n : '', p.cw, p.ch);
  });
  marcar(); pintarCuenta(); entrar();
}
// Tarjeta encendida: esa persona tiene una canción en la ruleta.
function marcar() {
  Array.prototype.forEach.call($('gradas').children, function (s) {
    var d = s.dataset.dev;
    s.classList.toggle('luz', !!d && cola.some(function (p) { return p.dev === d || p.con === d; }));
  });
}
function entrar() {
  if (entrando || !entradas.length || modo !== 'espera') return; // con una canción sonando no se tapa el vídeo: entra al acabar
  var dev = entradas[0]; if (!fotos[dev]) { entradas.shift(); entrar(); return; }
  if (!cabezas[dev]) return; // cargar() vuelve a llamar
  if (!presentando) { presentando = true; publicar(); }
  if (cuenta) { pararRelojes(); cuenta = 0; pintarCuenta(); }
  desfilar(dev);
}
/* ---------- pasarela: entran de una en una y el resto les aplaude desde los lados ---------- */
var desfiladas = [], relojesPas = [];
function pasLuego(f, ms) { relojesPas.push(setTimeout(f, ms)); }
// d: distancia a la cámara. En 14 está el punto donde se posa; la imagen de fondo usa la misma perspectiva.
function enPasarela(d, x) { var k = 14 / d; return 'translate(' + (960 - 352 + (x || 0) * 146 * k).toFixed(1) + 'px,' + (417 + 625 * k - 1405).toFixed(1) + 'px) scale(' + (.6 * k).toFixed(4) + ')'; }
var PALCO = [[17.5, -5.5], [17.5, 5.5], [24, -6.1], [24, 6.1], [32.5, -6.8], [32.5, 6.8], [43, -7.6], [43, 7.6]];
(function () { // brillo de las bombillas de los lados, que se encienden a su paso
  for (var i = 15; i > 0; i--) [-1, 1].forEach(function (l) {
    var d = 11.4 + i * 2.4, k = 14 / d, b = el('i'); b.style.left = (960 + l * 2.72 * 146 * k).toFixed(1) + 'px'; b.style.top = (417 + 3.96 * 146 * k).toFixed(1) + 'px';
    b.style.width = b.style.height = Math.round(150 * k) + 'px'; b.style.animationDelay = Math.round(Math.max(0, (49 - d) / 35) * 2500) + 'ms'; $('luces').appendChild(b);
  });
})();
function modelo(dev) {
  var m = el('div', 'modelo'), c = el('div', 'cuerpazo'), t = Math.max(0, llegada.indexOf(dev)) % 9;
  ['i', 'd'].forEach(function (l) { var p = new Image(); p.alt = ''; p.className = 'pierna ' + l; p.src = '../img/p' + t + '.webp?v=25'; c.appendChild(p); });
  c.appendChild(figura(dev)); m.appendChild(c); return m;
}
function desfilar(dev) {
  entrando = true; var P = $('pasarela'), N = $('pasNombre'), n, m = modelo(dev), IDA = 2700, POSE = 1800;
  N.textContent = ''; N.className = '';
  if (!document.body.classList.contains('desfile')) {
    document.body.classList.add('desfile'); $('palcos').textContent = ''; desfiladas = []; if (!bucle) musica(true);
    // quien ya estaba en el club también aplaude
    llegada.filter(function (k) { return entradas.indexOf(k) < 0 && cabezas[k]; }).slice(-8).forEach(function (k) { alPalco(k, modelo(k), false); });
  }
  n = desfiladas.length; m.style.transform = enPasarela(14); m.classList.add('anda'); $('andando').textContent = ''; $('andando').appendChild(m);
  var K = []; for (var i = 0; i <= 14; i++) K.push({ transform: enPasarela(49 - 35 * i / 14) });
  if (m.animate) m.animate(K, { duration: IDA, easing: 'cubic-bezier(.3,.1,.55,1)' });
  Array.prototype.forEach.call($('luces').children, function (l) { l.style.animationName = 'none'; }); void P.offsetWidth; Array.prototype.forEach.call($('luces').children, function (l) { l.style.animationName = ''; });
  aplauso(3.4, .16);
  pasLuego(function () {
    var t = fotos[dev] ? fotos[dev].n : ''; m.classList.remove('anda'); m.classList.add('posa');
    N.textContent = t; N.style.fontSize = Math.min(250, 2300 / Math.max(4, t.length)) + 'px'; N.className = 'sale';
    P.classList.remove('flash'); void P.offsetWidth; P.classList.add('flash'); ovacion(Math.min(.95, .45 + n * .07));
  }, IDA - 100);
  pasLuego(function () {
    entradas = entradas.filter(function (k) { return k !== dev; }); entrando = false;
    if (!entradas.length) { finDesfile(true); return; }
    m.classList.remove('posa'); N.className = ''; alPalco(dev, m, true); pasLuego(entrar, 750);
  }, IDA + POSE);
}
function alPalco(dev, m, andando) {
  var i = desfiladas.length; desfiladas.push(dev); if (i >= PALCO.length) { m.remove(); return; }
  var p = PALCO[i], k = 14 / p[0], c = el('div', 'palco'), v = el('b', '', fotos[dev] ? fotos[dev].n : '');
  m.classList.add('mira'); m.style.transform = enPasarela(p[0], p[1]); m.style.setProperty('--ritmo2', (.26 + (i * 3 % 4) * .03) + 's');
  v.style.transform = 'translate(' + (960 + p[1] * 146 * k - 250).toFixed(1) + 'px,' + (417 + 295 * k).toFixed(1) + 'px) scale(' + k.toFixed(3) + ')';
  c.style.zIndex = 60 - Math.round(p[0]); c.appendChild(m); c.appendChild(v); $('palcos').appendChild(c);
  if (andando && m.animate) m.animate([{ transform: enPasarela(14) }, { transform: enPasarela(p[0], p[1]) }], { duration: 700, easing: 'ease-in-out' });
}
function ovacion(v) {
  sonido('ovacion').then(function (s) { if (!audio || !s || !presentando) return; var o = audio.createBufferSource(), g = audio.createGain(); o.buffer = s; g.gain.value = v; o.connect(g); g.connect(audio.destination); o.start(); });
}
function finDesfile(entero) {
  relojesPas.forEach(clearTimeout); relojesPas = []; entradas = []; entrando = false; desfiladas = []; presentando = false; musica(false);
  document.body.classList.remove('desfile'); $('andando').textContent = ''; $('palcos').textContent = '';
  if (entero) { document.body.classList.add('saludo'); setTimeout(function () { document.body.classList.remove('saludo'); }, 2600); }
  if (modo === 'espera') { esperar(); publicar(); } else sentar();
}
// Quien llega a media canción cruza por el pie de la pantalla, sin tapar la letra ni parar nada.
var pend = 0;
function luegoPublicar() { clearTimeout(pend); pend = setTimeout(publicar, 150); }
function publicar() {
  if (modo === 'inicio' || dormida) return;
  hechas = hechas.slice(-200); n = Math.max(Date.now(), n + 1);
  var e = { tele: tele, n: n, modo: modo, entrada: presentando, ahora: ahora, cola: cola, hechas: hechas, empezado: empezado, visto: visto, dueto: dueto, auto: auto, fotos: {} };
  Object.keys(fotos).forEach(function (k) { e.fotos[k] = { f: fotos[k].id, n: fotos[k].n }; });
  guardar('tele', e); red.enviar('estado', e, true);
}
function cambio() {
  marcar();
  luegoPublicar(); pintarCuenta();
  if (modo === 'espera') { dibujar(); if (!cuenta && !presentando) esperar(); }
}
function dormir() {
  dormida = true; if (presentando) finDesfile(); pararRelojes(); if (yt && yt.stopVideo) yt.stopVideo();
  document.body.dataset.modo = modo = 'inicio';
  $('otra').hidden = false;
  $('empezar').textContent = 'Usar esta pantalla'; $('empezar').onclick = function () { location.reload(); }; $('empezar').focus();
}

/* ---------- pantalla ---------- */
function poner(m) { if (m !== 'canta') document.body.classList.remove('conqr'); modo = m; document.body.dataset.modo = m; pararRelojes(); cuenta = 0; }
var toastT = 0;
function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { $('toast').hidden = true; }, 3500); }
function pintarCuenta() {
  var c = cola.length;
  $('cuantas').textContent = !c ? 'Aún no hay canciones' : (c === 1 ? '1 canción' : c + ' canciones');
  $('pista').textContent = c ? c + ' en la ruleta' : 'Pide la tuya desde el móvil';
  $('dentro').textContent = llegada.length === 1 ? '1 persona apuntada' : llegada.length + ' personas apuntadas';
  $('girar').disabled = !c; $('proxima').textContent = cuenta ? 'La siguiente, en ' + cuenta : '';
}
// Orden de la noche: telón cerrado, cabecera, QR en grande para apuntarse y el club.
function telon() { poner('telon'); document.body.dataset.paso = 0; document.body.focus(); }
function sala() { visto = true; poner('sala'); ahora = null; medir(); dibujar(); verTodos(); sentar(); apuntados(); document.body.focus(); }
// «Inicio» en el mando: abre el telón y, con el QR en pantalla, pasa al club y entran todos de uno en uno.
function inicio() {
  if (modo === 'telon') cabecera();
  else if (modo === 'sala') {
    if (!empezado) { empezado = true; entradas = llegada.slice(0, 14); presentando = entradas.length > 0; if (presentando) musica(true); }
    esperar(); publicar();
  }
}
// Dúo de Joan y Aila antes de todo. Al acabar se vuelve al telón cerrado y la noche empieza desde el principio, sin perder perfiles ni peticiones.
var SORPRESA = { id: 'sorpresa', nombre: 'Joan', nombre2: 'Aila', cancion: 'Start of Something New', vid: 'CxzHkOwojto', otros: ['vsGjdVbCxRU', 'O6ngygu1LAA'] };
function sorpresa() {
  if (modo !== 'telon' && !(dueto === false && !presentando && (modo === 'sala' || modo === 'espera'))) return;
  pararRelojes(); cuenta = 0; visto = empezado = false; entradas = []; ahora = SORPRESA; cantar(SORPRESA);
}
function mostrarQR() {
  if (modo === 'canta') document.body.classList.toggle('conqr');
  else if (modo === 'espera' && !presentando) { sala(); publicar(); }
  else if (modo === 'sala' && empezado) inicio();
}
function verTodos() { Array.prototype.forEach.call($('gradas').children, function (s) { s.classList.remove('fuera'); }); }
// Fichas de quien se va apuntando, junto al QR.
function apuntados() {
  if (modo !== 'sala') return;
  var g = $('apuntados'), T = Math.max(10, Math.ceil(Math.min(20, llegada.length) / 5) * 5), L = llegada.slice(-20); g.className = T > 10 ? (T > 15 ? 'tres cuatro' : 'tres') : '';
  while (g.children.length > T) g.removeChild(g.lastChild);
  while (g.children.length < T) { var f = el('div', 'fichita'); f.appendChild(el('div', 'busto')); f.appendChild(el('b')); g.appendChild(f); }
  Array.prototype.forEach.call(g.children, function (f, i) {
    var d = L[i], F = d && imagenes[d] && fotos[d], sello = F ? d + F.id : ''; f.lastChild.textContent = F ? F.n : ''; f.classList.toggle('llena', !!F);
    if (f.dataset.sello !== sello) { f.dataset.sello = sello; f.firstChild.textContent = ''; if (F) { f.firstChild.appendChild(figura(d)); pitido(660, .14, .12); } }
  });
}
/* ---------- cabecera ---------- */
function cabecera() {
  if (modo !== 'telon') return;
  poner('cabecera'); publicar(); document.body.dataset.paso = 0;
  // La música marca el compás: se espera a que esté lista, pero no más de dos segundos.
  var lista = false, arranca = function (s) { if (lista || modo !== 'cabecera') return; lista = true; pasos(s); };
  luego(function () { arranca(null); }, 2000); sonido('cabecera').then(arranca);
}
function pasos(s) {
  if (audio && s) try { sonando2 = audio.createBufferSource(); sonando2.buffer = s; sonando2.connect(audio.destination); sonando2.start(); } catch (e) { console.error(e); }
  // a: se abre el telón; b y c: oscuro, sin texto, antes de cada frase
  [[1, 2200], ['a', 6900], [2, 8550], ['b', 13250], [3, 14550], [4, 18350], ['c', 21700], [5, 22550], [6, 28000]].forEach(function (p) { luego(function () { document.body.dataset.paso = p[0]; if (p[0] === 5) confeti(4200); }, p[1]); });
  luego(finCabecera, 31500);
}
function finCabecera() {
  if (modo !== 'cabecera') return;
  if (sonando2) { try { sonando2.stop(); } catch (e) {} sonando2 = null; }
  delete document.body.dataset.paso; sala(); publicar();
}
var bajadas = {}, sonidos = {}, bucle = null;
['cabecera', 'entrada', 'ovacion'].forEach(function (n) { bajadas[n] = fetch('../son/' + n + '.mp3?v=33').then(function (r) { if (!r.ok) throw new Error('sin sonido'); return r.arrayBuffer(); }).catch(function (e) { console.warn(e); return null; }); });
function sonido(n) {
  sonidos[n] = sonidos[n] || bajadas[n].then(function (b) { return audio && b ? new Promise(function (si) { audio.decodeAudioData(b, si, function () { si(null); }); }) : null; });
  return sonidos[n];
}
// Sintonía en bucle mientras entran los personajes.
function musica(on) {
  if (!on) { if (bucle) { try { bucle.g.gain.setTargetAtTime(0, audio.currentTime, .4); bucle.o.stop(audio.currentTime + 2.5); } catch (e) {} bucle = null; } return; }
  sonido('entrada').then(function (s) {
    if (!s || !presentando || bucle) return; var o = audio.createBufferSource(), g = audio.createGain(); o.buffer = s; o.loop = true; g.gain.value = .55; o.connect(g); g.connect(audio.destination); o.start(); bucle = { o: o, g: g };
  });
}
/* ---------- confeti dorado en el aplauso y al final de la cabecera ---------- */
var finConfeti = 0, papeles = [], pintando = false;
function confeti(ms) {
  finConfeti = performance.now() + ms; document.body.classList.add('fiesta'); if (pintando) return;
  pintando = true; papeles = []; var x = $('confeti').getContext('2d'), ant = performance.now(), T = ['#ffd98a', '#e0a94e', '#fff1cf', '#c9202f', '#f6e7c8'];
  function cuadro(t) {
    var dt = Math.min(.05, (t - ant) / 1000); if (dt < .014) { requestAnimationFrame(cuadro); return; } ant = t;
    if (t < finConfeti && papeles.length < 110) for (var i = 0; i < 2; i++) papeles.push({ x: Math.random() * 960, y: -8, v: 70 + Math.random() * 70, a: Math.random() * 6, g: 3 + Math.random() * 5, c: T[azar(5)], s: 4 + Math.random() * 4 });
    x.clearRect(0, 0, 960, 540);
    papeles = papeles.filter(function (p) { p.a += p.g * dt; p.y += p.v * dt; p.x += Math.sin(p.a * .5) * 26 * dt; x.fillStyle = p.c; x.fillRect(p.x, p.y, p.s, p.s * 1.5 * Math.abs(Math.cos(p.a)) + .6); return p.y < 545; });
    if (papeles.length || t < finConfeti) requestAnimationFrame(cuadro); else { pintando = false; document.body.classList.remove('fiesta'); }
  }
  requestAnimationFrame(cuadro);
}
function esperar() {
  poner('espera'); ahora = null; medir(); dibujar(); sentar(); verTodos();
  if (auto && cola.length && !presentando) {
    cuenta = ESPERA;
    (function tic() { pintarCuenta(); luego(function () { cuenta--; if (cuenta > 0) tic(); else girar(); }, 1000); })();
  }
  pintarCuenta(); (cola.length ? $('girar') : document.body).focus(); alDia();
}
// Entre canciones, si hay una versión nueva publicada, la tele se recarga sola y sigue donde estaba.
function alDia() {
  if (modo !== 'espera' || dormida || !empezado) return;
  fetch('../version.txt?' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
    t = t.trim(); if (!/^\d+$/.test(t) || +t <= VERSION || modo !== 'espera' || presentando || dormida || location.search.indexOf('v=' + t) >= 0) return;
    publicar(); try { sessionStorage.setItem('sigue', '1'); } catch (e) {}
    location.replace(location.pathname + '?v=' + t + (/[?&]info/.test(location.search) ? '&info' : ''));
  }).catch(function () {});
}
setInterval(alDia, 60000);
// Si la tele no llega a 26 imágenes por segundo, los muñecos se quedan quietos.
function medir() {
  if (document.body.classList.contains('quieto')) return;
  var n = 0, t0 = 0; function f(t) { if (modo !== 'espera' && modo !== 'sala') return; if (!t0) t0 = t; n++; if (t - t0 < 4000) requestAnimationFrame(f); else if (!document.hidden && n < 104) document.body.classList.add('quieto'); }
  setTimeout(function () { requestAnimationFrame(f); }, 1500);
}
function dibujar() {
  var lista = cola.slice();
  if (lista.length > 16) lista = barajar(lista).slice(0, 16);
  preparar(lista);
}
// La cabeza se asoma por un agujero redondo del disco, con aro dorado y sombra por dentro.
function agujero(c, dev, x, y, r) {
  var im = cabezas[dev], g; c.save(); c.translate(x, y);
  c.beginPath(); c.arc(0, 0, r, 0, 7); g = c.createRadialGradient(0, r * .3, r * .1, 0, 0, r); g.addColorStop(0, '#8a3a22'); g.addColorStop(1, '#200a08'); c.fillStyle = g; c.fill();
  c.save(); c.clip();
  if (im) { var e = r * 1.72 / 270; c.drawImage(im, -150 * e, -160 * e, 300 * e, 400 * e); }
  g = c.createRadialGradient(0, r * .14, r * .74, 0, r * .1, r * 1.12); g.addColorStop(0, 'rgba(18,5,4,0)'); g.addColorStop(1, 'rgba(18,5,4,.8)'); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore();
  var w = Math.max(4, r * .075); g = c.createLinearGradient(0, -r, 0, r); g.addColorStop(0, '#8a5a1c'); g.addColorStop(.5, '#e9b95c'); g.addColorStop(1, '#fff0bd'); c.beginPath(); c.arc(0, 0, r, 0, 7); c.lineWidth = w; c.strokeStyle = g; c.stroke();
  c.restore();
}
function preparar(lista) {
  porciones = lista.slice();
  while (porciones.length && porciones.length < 6) porciones = porciones.concat(lista);
  var c = $('disco').getContext('2d'), N = porciones.length || 12, a = 2 * Math.PI / N, R = 499, aro = 84, ARR = -Math.PI / 2;
  c.clearRect(0, 0, 1000, 1000); c.save(); c.translate(500, 500);
  for (var i = 0; i < N; i++) {
    var p = porciones[i];
    c.save(); c.rotate(i * a); // la porción mira hacia arriba
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, ARR - a / 2, ARR + a / 2); c.closePath(); c.clip();
    var tono = N % 2 && i === N - 1 ? 2 : i % 2; c.fillStyle = COLORES[tono]; c.fillRect(-R, -R, 2 * R, R + 10);
    var D = p ? (p.con ? [p.dev, p.con] : [p.dev]) : [], T = R - aro - 14, k = Math.sin(Math.min(a, 1.6) / 2) * .88, r1 = Math.min(112, T * k / (1 + k)), y1 = T - r1;
    if (D.length === 1) agujero(c, D[0], 0, -y1, r1);
    else if (D.length) { // a dúo, dos agujeros: juntos si caben y, si no, uno debajo del otro
      var h = Math.sin(Math.min(a, 1.6) / 4) * .9, r2 = Math.min(96, T * h / (1 + h)), t2 = y1 - r1 - 14, r3 = t2 * k / (1 + k);
      if (r2 > r3) D.forEach(function (dev, j) { c.save(); c.rotate((j - .5) * a / 2); agujero(c, dev, 0, -(T - r2), r2); c.restore(); });
      else { agujero(c, D[0], 0, -y1, r1); agujero(c, D[1], 0, -(t2 - r3), r3); }
    }
    if (p) letrero(c, quien(p), R - aro * .53, a * .86, N > 10 ? 31 : 40, tono === 1 ? '#6d0f1e' : '#f6e7c8');
    c.restore();
    c.save(); c.rotate(i * a - a / 2); c.fillStyle = '#d9a54a'; c.fillRect(-2.5, -R, 5, R); c.restore();
  }
  c.strokeStyle = '#d9a54a'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, R - aro, 0, 7); c.stroke(); c.restore();
}
// Escribe un nombre siguiendo la curva del aro.
function letrero(c, t, r, angulo, cuerpo, color) {
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color;
  do { c.font = '900 ' + cuerpo + 'px Montserrat, sans-serif'; cuerpo -= 2; } while (cuerpo > 24 && c.measureText(t).width > r * angulo);
  t = corta(c, t, r * angulo); var total = c.measureText(t).width, x = -total / 2;
  Array.from(t).forEach(function (l) { var w = c.measureText(l).width; c.save(); c.rotate((x + w / 2) / r); c.fillText(l, 0, -r); c.restore(); x += w; });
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
  if (presentando) { finDesfile(true); return; }
  // Al azar entre todas, pero nadie canta dos seguidas si hay más gente.
  var otros = cola.filter(function (p) { return ultimo.indexOf(p.dev) < 0 && (!p.con || ultimo.indexOf(p.con) < 0); }), bombo = otros.length ? otros : cola;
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
function partes(c) { var i = c.search(/ [–—-] /); return i > 0 ? [c.slice(0, i), c.slice(i + 3)] : [c, '']; }
// El título de la canción, enorme, como decorado detrás de quien sale: se reparte en las líneas que dejen la letra más grande.
function titular(t) {
  var L = t.split(/\s+/), c = Caras.lienzo(1, 1).getContext('2d'), mejor = null; c.font = '900 100px Montserrat, sans-serif';
  var mide = function (x) { return c.measureText(x).width; };
  for (var n = 1; n <= Math.min(4, L.length); n++) {
    var lo = 0, hi = mide(L.join(' ')), R = null;
    for (var k = 0; k < 18; k++) { // el ancho mínimo con el que caben n líneas
      var m = (lo + hi) / 2, F = [], a = ''; L.forEach(function (w) { var j = a ? a + ' ' + w : w; if (mide(j) > m && a) { F.push(a); a = w; } else a = j; }); F.push(a);
      if (F.length <= n && F.every(function (x) { return mide(x) <= m + .5; })) { hi = m; R = F; } else lo = m;
    }
    if (!R) R = [L.join(' ')];
    var e = Math.min(330, 172000 / Math.max.apply(null, R.map(mide)), 440 / R.length / .98); if (!mejor || e > mejor[0] * 1.04) mejor = [e, R];
  }
  $('titulo').textContent = ''; $('titulo').style.fontSize = Math.floor(mejor[0]) + 'px'; mejor[1].forEach(function (x) { $('titulo').appendChild(el('b', '', x)); });
}
function revelar(p) {
  if (!cola.some(function (x) { return x.id === p.id; })) { esperar(); publicar(); return; } // la quitaron mientras giraba
  poner('gana'); cola = cola.filter(function (x) { return x.id !== p.id; }); ahora = p; ultimo = p.dev + (p.con || '');
  var t = quien(p); $('ganaNombre').textContent = t; var T = partes(p.cancion); $('ganaCancion').textContent = T[1]; $('ganaCancion').hidden = !T[1]; titular(T[0]); $('teToca').textContent = p.con ? 'Os toca' : 'Te toca';
  $('ganaNombre').style.fontSize = Math.min(84, 1500 / Math.max(7, t.length)) + 'px';
  $('estrellas').textContent = ''; $('estrellas').appendChild(figura(p.dev)); if (p.con) $('estrellas').appendChild(figura(p.con));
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
  poner('canta'); if (paradas >= 2) lineas = 360; talla(); suena = p.vid; reserva = (p.otros || []).slice(); $('seguir').textContent = 'Pausa'; pintarCuenta();
  $('cantaNombre').textContent = quien(p); $('cantaCancion').textContent = p.cancion;
  $('cantaFoto').textContent = ''; [p.dev, p.con].forEach(function (d) { if (d) $('cantaFoto').appendChild(figura(d)); }); publicar(); document.body.focus();
  if (ytListo) yt.loadVideoById(suena); else crearPlayer(suena);
  vigilar();
}
function sonando() { try { return yt.getPlayerState() === 1; } catch (e) { return false; } }
// Vigila el vídeo: si el navegador exige un OK se avisa en grande, y nunca se salta la canción por estar parada.
// En TV Bro arranca solo con Ajustes > Sitios > Reproducción automática.
var pulsoYT = 0, arrancado = false, bloqueo = false, mudo = 0, parada = false, regYT = [];
function apunta(t) { regYT.push(new Date().toTimeString().slice(0, 8) + ' ' + t); regYT = regYT.slice(-16); if (!$('info').hidden) informe(); }
function pide(f, a, b) { try { return yt[f] ? yt[f](a, b) : undefined; } catch (e) { apunta(f + ' falla'); } }
var subsEn = 0, subsHasta = 0;
function sinSubtitulos() { if (Date.now() - subsEn < 1500 || Date.now() > subsHasta) return; subsEn = Date.now(); pide('unloadModule', 'captions'); pide('unloadModule', 'cc'); pide('setOption', 'captions', 'track', {}); }
function avisoOK(t) { $('avisoOK').textContent = t || ''; $('avisoOK').hidden = !t; }
// Regla: si una canción ya ha sonado, nunca se cambia por otro vídeo. Si se corta, sigue la misma desde el mismo punto.
var pos = 0, cortes = 0, corteEn = 0, finales = 0;
function vigilar() {
  clearInterval(pulsoYT); arrancado = bloqueo = parada = false; mudo = pos = cortes = corteEn = finales = 0; avisoOK(''); var n = 0, espera = 0, fin = 0, cargado = 0, sinListo = 0; rehecho = 0; subsHasta = Date.now() + 60000;
  apunta('pone ' + suena);
  pulsoYT = setInterval(function () {
    if (modo !== 'canta') { clearInterval(pulsoYT); avisoOK(''); return; }
    n++; if (!ytListo) { if (arrancado && ++sinListo >= 40) { sinListo = 0; rehacer(); } if (n > 24 && !arrancado) avisoOK('YouTube tarda en cargar. Si no sale, pulsa Cortar en el mando del móvil'); return; }
    sinListo = 0; var e = pide('getPlayerState'), callado = pide('isMuted') === true, t = +pide('getCurrentTime') || 0, dur = +pide('getDuration') || 0;
    if (e === 1) {
      espera = fin = 0; bloqueo = false; if (t > pos) { pos = t; if (cortes && pos > corteEn + 10) cortes = finales = 0; }
      if (callado) { mudo++; if (mudo <= 3) { pide('unMute'); pide('setVolume', 100); apunta('subo el sonido'); } else avisoOK('Está sin sonido: pulsa OK encima del vídeo y sube el volumen'); }
      else if (!arrancado || !$('avisoOK').hidden) { arrancado = true; subsHasta = Date.now() + 30000; avisoOK(''); apunta('suena'); }
      if (n % 4 === 0 && n < 60) sinSubtitulos();
    } else if (e === 0 && arrancado) {
      fin++; // el final de un anuncio también puede llegar como final: solo vale si la canción estaba acabando
      if (fin >= 2 && (finales >= 3 || (dur > 60 && pos > dur - 12))) { clearInterval(pulsoYT); apunta('acaba en ' + Math.round(pos)); terminar(true); }
      else if (fin === 8) { fin = 0; finales++; retomar('final a medias'); }
    } else if (!parada && e !== 2 || !arrancado && !parada) {
      espera++;
      if (arrancado && !bloqueo) { // parado a media canción: primero play y, si no revive, un reproductor nuevo con la misma canción y en su sitio
        var f = +pide('getVideoLoadedFraction') || 0, hace = Date.now() - rehecho;
        if (e === 3 && f > cargado + .0005 && espera > 5) espera = 5; cargado = f; // si va bajando, se le deja
        if (hace < (e === 3 ? 12000 : 35000) && espera > 9) espera = 9; // recién hecho: tiempo para cargar, o para que pase un anuncio
        if (espera === 4) pide('playVideo');
        if (espera === 6) avisoOK('Esperando a YouTube. Sigue desde aquí en cuanto cargue');
        if (espera >= 10) { espera = 0; cargado = 0; apunta('parado en estado ' + e); rehacer(); }
      }
      else if (bloqueo || (e !== 3 && espera >= 14)) avisoOK('Si está parado, pulsa OK encima del vídeo');
    }
  }, 500);
}
function rehacer() {
  apunta('reproductor nuevo en ' + Math.round(pos)); atasco++; rehecho = Date.now(); if (paradas >= 2) lineas = 360; talla(); avisoOK('Se ha cortado. Sigue desde donde estaba…'); try { yt.destroy(); } catch (e) {}
  if (!$('yt')) { var d = el('div'); d.id = 'yt'; $('marco').textContent = ''; $('marco').appendChild(d); }
  yt = null; ytListo = false; bloqueo = false; subsHasta = Date.now() + 40000; crearPlayer(suena, Math.max(0, Math.floor(pos) - 2));
}
function retomar(por) {
  cortes++; corteEn = pos; apunta(por + ', sigo en ' + Math.round(pos)); if (cortes > 6) { avisoOK('El vídeo se ha cortado. En el mando del móvil: Probar otra versión'); return; }
  avisoOK('Se ha cortado. Sigue desde donde estaba…'); var v = suena;
  luego(function () { if (modo === 'canta' && suena === v) yt.loadVideoById({ videoId: v, startSeconds: Math.max(0, Math.floor(pos) - 2) }); }, Math.min(8000, 1000 * cortes));
}
function falla(c) {
  apunta('error ' + c + ' en ' + Math.round(pos)); if (modo !== 'canta') return;
  if (arrancado || pos > 0) { retomar('corte'); return; }
  if ([2, 100, 101, 150].indexOf(c) < 0) { retomar('reintento'); return; } // no es que el vídeo no exista: se insiste con el mismo
  if (reserva.length) { suena = reserva.shift(); yt.loadVideoById(suena); vigilar(); }
  else { toast('YouTube no deja poner ese vídeo aquí. ' + ahora.nombre + ', elige otra versión.'); terminar(); }
}
// Solo a mano, desde el mando.
function otraVersion() {
  if (modo !== 'canta' || !ahora || !ytListo) return; var L = [ahora.vid].concat(ahora.otros || []), i = L.indexOf(suena); if (L.length < 2) { toast('Esta canción no tiene otra versión'); return; }
  suena = L[(i + 1) % L.length]; reserva = []; yt.loadVideoById(suena); vigilar();
}
function crearPlayer(vid, desde) {
  if (!window.YT || !YT.Player) { luego(function () { if (modo === 'canta') crearPlayer(suena, desde); }, 500); return; }
  if (yt) { luego(function () { if (modo === 'canta' && ytListo) yt.loadVideoById(suena); }, 1500); return; }
  yt = new YT.Player('yt', {
    videoId: vid, width: '100%', height: '100%', playerVars: { autoplay: 1, rel: 0, playsinline: 1, iv_load_policy: 3, start: desde || 0, origin: location.origin },
    events: {
      onReady: function () { ytListo = true; apunta('listo'); if (modo === 'canta') { if (suena !== vid) yt.loadVideoById(suena); else yt.playVideo(); } else yt.stopVideo(); },
      onAutoplayBlocked: function () { bloqueo = true; apunta('bloqueado por el navegador'); },
      onApiChange: sinSubtitulos,
      onStateChange: function (e) {
        apunta('estado ' + e.data); if (e.data === 1) sinSubtitulos();
        if (modo !== 'canta') return;
        if (e.data === 3 && arrancado && pos > 3) { paradas++; }
        if (e.data === 1) { $('seguir').textContent = 'Pausa'; pintarCuenta(); }
        if (e.data === 2) { $('seguir').textContent = 'Seguir'; }
      },
      onError: function (e) { falla(e && e.data); }
    }
  });
}
function pausa() { if (modo !== 'canta' || !ytListo) return; if (sonando()) { parada = true; yt.pauseVideo(); } else { parada = false; yt.playVideo(); } }
// Si la canción acaba sola, el público aplaude; si se salta, se vuelve sin más.
function terminar(entera) {
  if (modo === 'aplauso') { esperar(); publicar(); return; }
  if (modo !== 'canta' && modo !== 'gana') return;
  if (ytListo) yt.stopVideo();
  if (ahora === SORPRESA) { ahora = null; dueto = true; telon(); publicar(); return; }
  var p = ahora; if (p) hechas.push(p.id);
  if (entera === true && p) { ahora = null; aplaudir(p); } else esperar();
  publicar();
}
function aplaudir(p) {
  poner('aplauso'); sentar(); var D = p.con ? [p.dev, p.con] : [p.dev];
  $('estrellas').textContent = ''; D.forEach(function (d, i) { // de pie junto al micro, a la escala del escenario
    var m = modelo(d); m.classList.add('posa'); m.style.transform = 'translate(' + (960 - 352 + (D.length > 1 ? (i ? 92 : -92) : 0)) + 'px,' + (590 - 1405) + 'px) scale(.29)'; $('estrellas').appendChild(m);
  });
  $('bravo').textContent = 'Bravo, ' + quien(p);
  Array.prototype.forEach.call($('gradas').children, function (s) { s.classList.toggle('fuera', D.indexOf(s.dataset.dev) >= 0); });
  aplauso(8, 1); confeti(3500); luego(function () { esperar(); publicar(); }, 8500);
}
// Aplauso sintetizado: cientos de palmadas cortas de ruido, cada una con su tono, repartidas por el estéreo.
var palmas = null;
function prepararPalmas() {
  if (!audio || palmas) return;
  var f = audio.sampleRate, S = 5, L = f * S; palmas = audio.createBuffer(2, L, f); var A = [palmas.getChannelData(0), palmas.getChannelData(1)];
  for (var persona = 0; persona < 34; persona++) {
    var ritmo = .19 + Math.random() * .12, pan = Math.random(), vol = .05 + Math.random() * .11, tono = .25 + Math.random() * .5;
    for (var t = Math.random() * ritmo; t < S; t += ritmo * (.88 + Math.random() * .24)) {
      var i0 = Math.floor(t * f), n = Math.floor(f * .035), y = 0, z = 0, v = vol * (.7 + Math.random() * .5);
      for (var i = 0; i < n; i++) { var x = Math.random() * 2 - 1; y += tono * (x - y); z += .06 * (y - z); var e = (y - z) * v * Math.exp(-i / (f * .006)) * Math.min(1, i / 12), k = (i0 + i) % L; A[0][k] += e * (1 - pan * .7); A[1][k] += e * (.3 + pan * .7); }
    }
  }
  var pico = 0, j; for (j = 0; j < L; j++) pico = Math.max(pico, Math.abs(A[0][j]), Math.abs(A[1][j]));
  for (j = 0; j < L; j++) { A[0][j] *= .75 / pico; A[1][j] *= .75 / pico; }
}
function aplauso(dur, vol) {
  if (!audio) return;
  try {
    prepararPalmas(); var o = audio.createBufferSource(), g = audio.createGain(), t = audio.currentTime; o.buffer = palmas; o.loop = true;
    g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + .5); g.gain.setValueAtTime(vol, t + dur * .55); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(audio.destination); o.start(t, Math.random() * 4); o.stop(t + dur);
  } catch (e) { console.error(e); }
}

/* ---------- arranque ---------- */
function qr(id) { var q = qrcode(0, 'M'); q.addData(URL_INVITADOS); q.make(); $(id).innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
qr('qr'); qr('qr2');
$('empezar').onclick = function () {
  try { audio = new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
  try { var r = document.documentElement.requestFullscreen(); if (r) r.catch(function () {}); } catch (e) {}
  despierta(); if (empezado) esperar(); else if (visto) sala(); else telon(); sonido('cabecera'); sonido('entrada'); sonido('ovacion'); ['pasarela.jpg?v=33', 'marco.jpg?v=33', 'club2.jpg?v=33', 'foco.jpg?v=33'].forEach(function (f) { new Image().src = '../img/' + f; });
  for (var t = 0; t < 9; t++) ['a', 'b'].forEach(function (p) { new Image().src = '../img/m' + t + p + '.webp?v=17'; });
  darLlave(); publicar(); publicarCaras(); setTimeout(prepararPalmas, 1500);
};
$('girar').onclick = girar;
// Algunos navegadores de tele mueven un cursor: OK en cualquier punto también vale.
document.addEventListener('click', function (e) { if (e.target.closest('button')) return; pulsar(); });
function pulsar() { if (modo === 'espera') girar(); else if (modo === 'sala' || modo === 'telon') inicio(); else if (modo === 'cabecera') finCabecera(); }
 $('seguir').onclick = pausa;
function despierta() { try { navigator.wakeLock.request('screen').catch(function () {}); } catch (e) {} }
document.addEventListener('visibilitychange', function () { if (!document.hidden && modo !== 'inicio') despierta(); });
document.addEventListener('keydown', function (e) {
  var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], b = Array.prototype.filter.call(document.querySelectorAll('button'), function (x) { return x.offsetParent && !x.disabled; });
  if (e.key === 'Enter' && (modo === 'telon' || modo === 'sala' || modo === 'cabecera')) { pulsar(); e.preventDefault(); return; }
  if (modo === 'canta') { if (e.key === 'Enter') { pausa(); e.preventDefault(); } return; }
  if (!b.length) return;
  var i = b.indexOf(document.activeElement);
  if (d) { b[(i + d + b.length) % b.length].focus(); e.preventDefault(); } else if (e.key === 'Enter' && i < 0) { b[0].focus(); b[0].click(); e.preventDefault(); }
});
if (document.fonts && document.fonts.load) document.fonts.load('900 40px Montserrat').then(function () { if (modo === 'espera') dibujar(); sentar(); }, function () {});
var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
// El club mide siempre 1920x1080 y se ajusta a la pantalla.
// innerWidth no vale: en Android crece con lo que se sale de la pantalla. Se toma lo que se ve de verdad.
// YouTube elige la calidad por el tamaño del reproductor: se le da uno pequeño y se amplía, para que pese menos de bajar y de pintar.
// Si aun así se para a cargar, la próxima vez que se cargue un vídeo se encoge un poco más. Nunca con uno sonando.
var lineas = 480, atasco = 0, rehecho = 0, paradas = 0, tallaYT = '';
function talla() {
  if (modo !== 'canta') return; var m = $('marco'), w = m.clientWidth, h = m.clientHeight; if (!w || !h) return;
  var z = Math.max(1, h * (window.devicePixelRatio || 1) / lineas), t = [w, h, z].join(); if (t === tallaYT) return; tallaYT = t;
  m.style.setProperty('--w', (w / z).toFixed(2) + 'px'); m.style.setProperty('--h', (h / z).toFixed(2) + 'px'); m.style.setProperty('--z', z);
}
var medida = '';
function encajar() {
  var d = document.documentElement, v = window.visualViewport, w = d.clientWidth, h = d.clientHeight, x = 0, y = 0;
  if (v && v.width > 0) { w = Math.min(w, v.width); h = Math.min(h, v.height); x = v.offsetLeft; y = v.offsetTop; }
  if (scrollX || scrollY) scrollTo(0, 0);
  if (!w || !h) return;
  var m = [w, h, x, y].join(); if (m !== medida) {
    medida = m; var k = Math.min(w / 1920, h / 1080), c = $('caja').style;
    c.width = w + 'px'; c.height = h + 'px'; c.left = x + 'px'; c.top = y + 'px'; c.setProperty('--u', h / 100 + 'px'); c.setProperty('--a', w / 100 + 'px');
    $('escena').style.transform = 'translate(' + (w - 1920 * k) / 2 + 'px,' + (h - 1080 * k) / 2 + 'px) scale(' + k + ')';
  }
  talla(); $('caja').scrollTop = $('caja').scrollLeft = 0; if (!$('info').hidden) informe();
}
function informe() {
  var d = document.documentElement, v = window.visualViewport || {};
  $('info').textContent = 'versión ' + VERSION + '\nventana ' + innerWidth + ' x ' + innerHeight + '\npágina ' + d.clientWidth + ' x ' + d.clientHeight + '\nvisible ' + Math.round(v.width) + ' x ' + Math.round(v.height) + ' (zoom ' + (v.scale || 1).toFixed(2) + ')\npantalla ' + screen.width + ' x ' + screen.height + ', densidad ' + devicePixelRatio + '\nescenario ' + $('escena').style.transform + '\n' + (document.body.classList.contains('quieto') ? 'animación reducida' : 'animación completa') + '\nparadas a cargar ' + paradas + ', atascos ' + atasco + ', reproductor a ' + lineas + ' líneas\nvídeo: ' + (regYT.join('\n  ') || 'sin abrir') + (ytListo && pide('isMuted') ? ' (sin sonido)' : '') + '\n' + navigator.userAgent;
}
if (/[?&]info/.test(location.search)) $('info').hidden = false;
if (window.visualViewport) visualViewport.addEventListener('resize', encajar);
addEventListener('load', encajar); setInterval(encajar, 1000);
// Si el navegador guardó una página antigua, antes de empezar se cambia por la publicada.
fetch('../version.txt?' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
  t = t.trim(); if (/^\d+$/.test(t) && +t > VERSION && modo === 'inicio' && location.search.indexOf('v=' + t) < 0) location.replace(location.pathname + '?v=' + t + (/[?&]info/.test(location.search) ? '&info' : ''));
}).catch(function () {});
addEventListener('resize', encajar); encajar(); sentar(); $('empezar').focus();
// Tras actualizarse sola no hace falta otro OK, salvo que el navegador lo exija para el sonido.
try {
  if (sessionStorage.getItem('sigue')) {
    sessionStorage.removeItem('sigue'); var prueba = new (window.AudioContext || window.webkitAudioContext)();
    setTimeout(function () { var va = prueba.state === 'running'; prueba.close(); if (va && modo === 'inicio' && empezado) $('empezar').click(); }, 900);
  }
} catch (e) {}
