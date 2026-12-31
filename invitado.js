var $ = function (i) { return document.getElementById(i); };
var MAX = 3, yo = leer('yo', null) || nuevoId(); guardar('yo', yo);
var mias = leer('mias', []), estado = null, avisoFijo = 0;
$('nombre').value = leer('nombre', '');
$('nombre').oninput = function () { guardar('nombre', this.value); };

var red = conectar('estado', function (e) {
  if (!e.n || (estado && e.n < estado.n)) return;
  estado = e; repasar();
}, function (ok) { if (!ok) decir('Sin conexión, reintentando…'); else if (!avisoFijo) $('aviso').hidden = true; });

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
  var nombre = $('nombre').value.trim();
  if (!nombre) { decir('Pon tu nombre primero.', 4000); $('nombre').focus(); scrollTo(0, 0); return false; }
  if (mias.length >= MAX) { decir('Ya tienes ' + MAX + ' canciones en la ruleta. Quita una o espera a que salga.', 5000); scrollTo(0, 0); return false; }
  if (mias.some(function (p) { return p.vid === vid; })) { decir('Esa ya la has pedido.', 4000); scrollTo(0, 0); return false; }
  var p = { t: 'pedir', id: nuevoId(), dev: yo, nombre: nombre, cancion: cancion, vid: vid, otros: otros || [] };
  mias.push(p); guardar('mias', mias); red.enviar('pedir', p);
  pintarMias(); decir('¡Pedida! ' + cancion, 4000); scrollTo(0, 0); return true;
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
  if (!m) { decir('Ese enlace no parece de un vídeo de YouTube.', 5000); scrollTo(0, 0); return; }
  var b = this; b.disabled = true;
  // YouTube dice el título, y responde con error si el vídeo no se puede poner fuera de YouTube.
  fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + m[1])).then(function (r) {
    if (r.status === 401 || r.status === 403 || r.status === 404 || r.status === 400) return null;
    return r.ok ? r.json() : {};
  }, function () { return {}; }).then(function (d) {
    b.disabled = false;
    if (!d) { decir('YouTube no deja poner ese vídeo aquí. Prueba con otra versión.', 6000); scrollTo(0, 0); return; }
    if (pedir((t || d.title || 'Canción de YouTube').slice(0, 90), m[1])) { $('enlace').value = ''; $('titulo').value = ''; }
  });
};
pintarLista(); pintarMias();
