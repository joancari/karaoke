var $ = function (i) { return document.getElementById(i); };
var MAX = 3, yo = leer('yo', null) || nuevoId(); guardar('yo', yo);
var mias = leer('mias', []), estado = null, avisoFijo = 0, foto = leer('foto', null), nombre = leer('nombre', '');

// La clave de la fiesta llega en el QR; se recuerda por si se recarga la página.
var clave = location.hash.slice(1), llave = null;
if (/^[\w-]{22}$/.test(clave)) {
  if (leer('sala', '') !== clave) { mias = []; guardar('mias', mias); } // fiesta nueva
  guardar('sala', clave);
} else clave = leer('sala', '');
if (clave) llave = importar(clave);

var red = clave && conectar(['estado'], function () { return llave; }, function (e) {
  if (!e.n || (estado && e.n < estado.n)) return;
  if (!estado) $('aviso').hidden = true;
  estado = e; repasar();
}, function (ok) { if (!ok) decir('Sin conexión, reintentando…'); else if (!avisoFijo) $('aviso').hidden = true; },
function () { decir('Este código ya no vale. Vuelve a escanear el QR de la tele.'); });

function ver(q) { ['sinqr', 'ficha', 'canciones'].forEach(function (i) { $(i).hidden = i !== q; }); scrollTo(0, 0); }
function fondo(e, f) { e.style.backgroundImage = f ? 'url(' + f.datos + ')' : ''; }
function pintarFicha() {
  fondo($('marcoFoto'), foto); $('textoFoto').hidden = $('textoFoto2').hidden = !!foto; $('nombre').value = nombre;
}
var normal = '', recortada = null, decorado = Math.floor(Math.random() * Recorte.fondos), turno = 0;
function comprimir(c) { var q = .8, d; do { d = c.toDataURL('image/jpeg', q); q -= .1; } while (d.length > 48000 && q > .2); return d; }
function usar(datos) {
  foto = { id: nuevoId(), datos: datos }; pintarFicha();
  // Si ya ha entrado cuando termina el recorte, se actualiza sola.
  if ($('ficha').hidden) { guardar('foto', foto); fondo($('miFoto'), foto); mandarFoto(); }
}
function botonesFoto(estado) { // 'nada', 'recortando', 'recortada', 'normal'
  $('estadoFoto').hidden = estado !== 'recortando'; $('ajustes').hidden = !recortada;
  $('otroFondo').hidden = estado !== 'recortada'; $('conRecorte').textContent = estado === 'recortada' ? 'Sin recorte' : 'Con recorte';
}
$('otroFondo').onclick = function () { decorado++; usar(comprimir(Recorte.montar(recortada, decorado))); };
$('conRecorte').onclick = function () {
  if (this.textContent === 'Sin recorte') { usar(normal); botonesFoto('normal'); }
  else { usar(comprimir(Recorte.montar(recortada, decorado))); botonesFoto('recortada'); }
};
$('foto').onchange = function () {
  var a = this.files[0], entrada = this; if (!a) return;
  var u = URL.createObjectURL(a), im = new Image(), t = ++turno;
  im.onload = function () {
    // Recorte vertical 3:4, algo por encima del centro, donde suele estar la cara.
    var W = 300, H = 400, s = Math.max(W / im.naturalWidth, H / im.naturalHeight), c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').drawImage(im, (W - im.naturalWidth * s) / 2, (H - im.naturalHeight * s) * .4, im.naturalWidth * s, im.naturalHeight * s);
    recortada = null; normal = comprimir(c); entrada.value = ''; usar(normal); botonesFoto('recortando');
    // La foto normal ya vale; el recorte la sustituye si llega.
    var limite = new Promise(function (_, no) { setTimeout(no, 40000, new Error('tarda demasiado')); });
    setTimeout(function () {
      Promise.race([Recorte.persona(im), limite]).then(function (p) {
        if (t !== turno) return;
        if (!p) { botonesFoto('normal'); return; }
        recortada = p; usar(comprimir(Recorte.montar(p, decorado))); botonesFoto('recortada');
      }).catch(function (e) { console.warn(e); if (t === turno) botonesFoto('normal'); }).then(function () { URL.revokeObjectURL(u); });
    }, 60);
  };
  im.onerror = function () { decir('No he podido abrir esa foto. Prueba con otra.', 5000); URL.revokeObjectURL(u); entrada.value = ''; };
  im.src = u;
};
$('entrar').onclick = function () {
  var n = $('nombre').value.trim();
  if (!foto) { decir('Falta tu foto.', 4000); return; }
  if (!n) { decir('Falta tu nombre.', 4000); $('nombre').focus(); return; }
  nombre = n; guardar('nombre', n); guardar('foto', foto); mandarFoto(); entrar();
};
$('editar').onclick = function () { pintarFicha(); ver('ficha'); };
function entrar() { fondo($('miFoto'), foto); $('miNombre').textContent = nombre; ver('canciones'); }
function mandarFoto() { red.enviar('pedir', { t: 'foto', dev: yo, id: foto.id, datos: foto.datos }); }

function decir(t, ms) {
  $('aviso').textContent = t; $('aviso').hidden = false;
  clearTimeout(avisoFijo); avisoFijo = 0;
  if (ms) avisoFijo = setTimeout(function () { avisoFijo = 0; $('aviso').hidden = true; }, ms);
}
function situacion(p) {
  if (!estado) return 'enviando';
  if (estado.ahora && estado.ahora.id === p.id) return 'ahora';
  if (estado.cola.some(function (c) { return c.id === p.id; })) return 'cola';
  if (estado.hechas.indexOf(p.id) >= 0) return 'hecha';
  return 'enviando';
}
function repasar() {
  mias = mias.filter(function (p) { return situacion(p) !== 'hecha'; });
  guardar('mias', mias); pintarMias();
}
// Se reenvía hasta que la tele confirma que la tiene.
setInterval(function () {
  if (!red || !foto || !nombre || !estado) return;
  if ((estado.fotos || {})[yo] !== foto.id && $('ficha').hidden) mandarFoto();
  mias.forEach(function (p) { if (situacion(p) === 'enviando') red.enviar('pedir', p); });
}, 4000);

function pintarMias() {
  $('mias').hidden = !mias.length; $('listaMias').textContent = '';
  mias.forEach(function (p) {
    var s = situacion(p), f = el('div', 'fila'), d = el('div');
    d.appendChild(el('b', '', p.cancion));
    d.appendChild(el('span', '', { ahora: '¡Te toca! Al micro', cola: 'En la ruleta', enviando: 'Enviando a la tele…' }[s]));
    f.appendChild(d);
    if (s !== 'ahora') {
      var b = el('button', 'sec', 'Quitar');
      b.onclick = function () {
        red.enviar('pedir', { t: 'quitar', mid: nuevoId(), id: p.id, dev: yo });
        mias = mias.filter(function (x) { return x !== p; }); guardar('mias', mias); pintarMias();
      };
      f.appendChild(b);
    }
    $('listaMias').appendChild(f);
  });
}
function pedir(cancion, vid, otros) {
  if (mias.length >= MAX) { decir('Ya tienes ' + MAX + ' canciones en la ruleta. Quita una o espera a que salga.', 5000);  return false; }
  if (mias.some(function (p) { return p.vid === vid; })) { decir('Esa ya la has pedido.', 4000);  return false; }
  var p = { t: 'pedir', id: nuevoId(), dev: yo, nombre: nombre, cancion: cancion, vid: vid, otros: otros || [] };
  mias.push(p); guardar('mias', mias); red.enviar('pedir', p);
  pintarMias(); decir('¡Pedida! ' + cancion, 4000);  return true;
}
function plano(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function pintarLista() {
  var q = plano($('buscar').value).split(/\s+/).filter(Boolean), l = $('lista'), hay = 0; l.textContent = '';
  CANCIONES.forEach(function (c) {
    var t = plano(c[0] + ' ' + c[1]);
    if (!q.every(function (w) { return t.indexOf(w) >= 0; })) return;
    hay++;
    var f = el('div', 'fila'), d = el('div'), b = el('button', '', 'Pedir');
    d.appendChild(el('b', '', c[0])); d.appendChild(el('span', '', c[1]));
    b.onclick = function () { if (pedir(c[0] + ' – ' + c[1], c[2][0], c[2].slice(1))) { $('buscar').value = ''; pintarLista(); } };
    f.appendChild(d); f.appendChild(b); l.appendChild(f);
  });
  if (!hay) l.appendChild(el('p', 'nota', 'No está en la lista. Puedes pegar un enlace de YouTube aquí arriba.'));
}
$('buscar').oninput = pintarLista;
$('pegar').onclick = function () {
  var m = $('enlace').value.match(/(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})(?![\w-])/), t = $('titulo').value.trim();
  if (!m) { decir('Ese enlace no parece de un vídeo de YouTube.', 5000);  return; }
  var b = this; b.disabled = true;
  // YouTube dice el título, y responde con error si el vídeo no se puede poner fuera de YouTube.
  fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + m[1])).then(function (r) {
    if (r.status === 401 || r.status === 403 || r.status === 404 || r.status === 400) return null;
    return r.ok ? r.json() : {};
  }, function () { return {}; }).then(function (d) {
    b.disabled = false;
    if (!d) { decir('YouTube no deja poner ese vídeo aquí. Prueba con otra versión.', 6000);  return; }
    if (pedir((t || d.title || 'Canción de YouTube').slice(0, 90), m[1])) { $('enlace').value = ''; $('titulo').value = ''; }
  });
};
pintarLista(); pintarMias(); pintarFicha();
if (!clave) ver('sinqr'); else if (foto && nombre) entrar(); else { ver('ficha'); Recorte.preparar().catch(function () {}); }
addEventListener('hashchange', function () { location.reload(); });
