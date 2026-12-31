var $ = function (i) { return document.getElementById(i); };
var MAX = 3, yo = leer('yo', null) || nuevoId(); guardar('yo', yo);
var mias = leer('mias', []), estado = null, avisoFijo = 0, foto = leer('perfil', null), caras = {}, nombre = leer('nombre', '');

// La clave de la fiesta llega en el QR; se recuerda por si se recarga la página.
var clave = location.hash.slice(1), llave = null;
if (/^[\w-]{22}$/.test(clave)) {
  if (leer('sala', '') !== clave) { mias = []; guardar('mias', mias); } // fiesta nueva
  guardar('sala', clave);
} else clave = leer('sala', '');
if (clave) llave = importar(clave);

var red = clave && conectar(['estado', 'caras'], function () { return llave; }, function (e, canal) {
  if (canal === 'caras') { caras = e; if ($('hoja').open) pintarParejas(); return; }
  if (!e.n || (estado && e.n < estado.n)) return;
  if (!estado) $('aviso').hidden = true;
  estado = e; repasar();
}, function (ok) { if (!ok) decir('Sin conexión, reintentando…'); else if (!avisoFijo) $('aviso').hidden = true; },
function () { decir('Este código ya no vale. Vuelve a escanear el QR de la tele.'); });

function ver(q) { ['sinqr', 'ficha', 'canciones'].forEach(function (i) { $(i).hidden = i !== q; }); scrollTo(0, 0); }
function fondo(e, f) { e.style.backgroundImage = f ? 'url(' + f.vista + ')' : ''; }
function pintarFicha() {
  fondo($('marcoFoto'), foto); $('textoFoto').hidden = $('textoFoto2').hidden = !!foto; $('nombre').value = nombre;
}
var normal = null, recortada = null, decorado = Math.floor(Math.random() * 4), turno = 0;
function usar(f) {
  foto = f; f.id = nuevoId(); pintarFicha();
  // Si ya ha entrado cuando termina el recorte, se actualiza sola.
  if ($('ficha').hidden) { guardar('perfil', foto); fondo($('miFoto'), foto); mandarFoto(); }
}
function usarNormal() { usar({ datos: Caras.jpeg(normal, 48000), vista: Caras.jpeg(normal, 48000), mini: Caras.mini(normal), c: 0, d: 0 }); }
function usarRecorte() {
  var t = turno, d = decorado % 4, p = recortada;
  return Caras.montar(p, d).then(function (c) { if (t === turno) usar({ datos: Caras.empaquetar(p), vista: Caras.jpeg(c, 48000), mini: Caras.mini(c), c: p.cabeza ? 2 : 1, d: d }); });
}
function botonesFoto(estado) { // 'recortando', 'recortada', 'normal'
  $('estadoFoto').hidden = estado !== 'recortando'; $('ajustes').hidden = !recortada;
  $('otroFondo').hidden = estado !== 'recortada'; $('conRecorte').textContent = estado === 'recortada' ? 'Sin recorte' : 'Con recorte';
}
$('otroFondo').onclick = function () { decorado++; usarRecorte(); };
$('conRecorte').onclick = function () {
  if (this.textContent === 'Sin recorte') { usarNormal(); botonesFoto('normal'); }
  else { usarRecorte(); botonesFoto('recortada'); }
};
$('foto').onchange = function () {
  var a = this.files[0], entrada = this; if (!a) return;
  var u = URL.createObjectURL(a), im = new Image(), t = ++turno;
  im.onload = function () {
    // Recorte vertical 3:4, algo por encima del centro, donde suele estar la cara.
    var W = 300, H = 400, s = Math.max(W / im.naturalWidth, H / im.naturalHeight), c = Caras.lienzo(W, H);
    c.getContext('2d').drawImage(im, (W - im.naturalWidth * s) / 2, (H - im.naturalHeight * s) * .4, im.naturalWidth * s, im.naturalHeight * s);
    recortada = null; normal = c; entrada.value = ''; usarNormal(); botonesFoto('recortando');
    // La foto normal ya vale; el recorte la sustituye si llega.
    var limite = new Promise(function (_, no) { setTimeout(no, 40000, new Error('tarda demasiado')); });
    setTimeout(function () {
      Promise.race([Recorte.persona(im), limite]).then(function (p) {
        if (t !== turno) return;
        if (!p) { botonesFoto('normal'); return; }
        recortada = p; return usarRecorte().then(function () { botonesFoto('recortada'); });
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
  nombre = n; guardar('nombre', n); guardar('perfil', foto); mandarFoto(); entrar();
};
$('editar').onclick = function () { pintarFicha(); ver('ficha'); };
function entrar() { fondo($('miFoto'), foto); $('miNombre').textContent = nombre; ver('canciones'); }
function mandarFoto() { red.enviar('pedir', { t: 'perfil', dev: yo, nombre: nombre, id: foto.id, datos: foto.datos, mini: foto.mini, c: foto.c, d: foto.d }); }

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
  var P = (estado.fotos || {})[yo]; if ((!P || P.f !== foto.id || P.n !== nombre) && $('ficha').hidden) mandarFoto();
  mias.forEach(function (p) { if (situacion(p) === 'enviando') red.enviar('pedir', p); });
}, 4000);

function pintarMias() {
  // Las que ha pedido él y los dúos a los que le han apuntado.
  var L = mias.concat(estado ? estado.cola.concat(estado.ahora || []).filter(function (p) { return p.con === yo; }) : []);
  $('mias').hidden = !L.length; $('listaMias').textContent = '';
  L.forEach(function (p) {
    var s = situacion(p), f = el('div', 'fila'), d = el('div'), otro = p.con ? (p.con === yo ? p.nombre : p.nombre2) : '';
    d.appendChild(el('b', '', p.cancion));
    d.appendChild(el('span', '', (otro ? 'A dúo con ' + otro + '. ' : '') + { ahora: otro ? '¡Os toca! Al micro' : '¡Te toca! Al micro', cola: 'En la ruleta', enviando: 'Enviando a la tele…' }[s]));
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
/* Al pedir se elige: en solitario o a dúo con alguien que ya tenga perfil. */
var pendiente = null;
function pedir(cancion, vid, otros, alPedir) {
  if (mias.length >= MAX) { decir('Ya tienes ' + MAX + ' canciones en la ruleta. Quita una o espera a que salga.', 5000); return; }
  if (mias.some(function (p) { return p.vid === vid; })) { decir('Esa ya la has pedido.', 4000); return; }
  pendiente = { cancion: cancion, vid: vid, otros: otros || [], fin: alPedir };
  $('hojaCancion').textContent = cancion; pintarParejas(); $('hoja').showModal();
}
function confirmar(con, nombre2) {
  var q = pendiente, p = { t: 'pedir', id: nuevoId(), dev: yo, nombre: nombre, cancion: q.cancion, vid: q.vid, otros: q.otros };
  if (con) { p.con = con; p.nombre2 = nombre2; }
  $('hoja').close(); mias.push(p); guardar('mias', mias); red.enviar('pedir', p); pintarMias();
  decir('¡Pedida! ' + q.cancion + (con ? ', a dúo con ' + nombre2 : ''), 4000); if (q.fin) q.fin();
}
function pintarParejas() {
  var F = estado && estado.fotos || {}, L = $('parejas'), K = Object.keys(F).filter(function (k) { return k !== yo && F[k].n; }); L.textContent = '';
  K.sort(function (a, b) { return F[a].n.localeCompare(F[b].n); }).forEach(function (k) {
    var b = el('button', 'pareja'), i = el('i'); if (/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(caras[k])) i.style.backgroundImage = 'url(' + caras[k] + ')';
    b.appendChild(i); b.appendChild(el('b', '', F[k].n)); b.onclick = function () { confirmar(k, F[k].n); }; L.appendChild(b);
  });
  if (!K.length) L.appendChild(el('p', 'nota', 'Aún no hay nadie más. Cuando los demás creen su perfil, saldrán aquí.'));
}
$('solo').onclick = function () { confirmar(); };
$('cancelar').onclick = function () { $('hoja').close(); };
function plano(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function pintarLista() {
  var q = plano($('buscar').value).split(/\s+/).filter(Boolean), l = $('lista'), hay = 0; l.textContent = '';
  CANCIONES.forEach(function (c) {
    var t = plano(c[0] + ' ' + c[1]);
    if (!q.every(function (w) { return t.indexOf(w) >= 0; })) return;
    hay++;
    var f = el('div', 'fila'), d = el('div'), b = el('button', '', 'Pedir');
    d.appendChild(el('b', '', c[0])); d.appendChild(el('span', '', c[1]));
    b.onclick = function () { pedir(c[0] + ' – ' + c[1], c[2][0], c[2].slice(1), function () { $('buscar').value = ''; pintarLista(); }); };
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
    pedir((t || d.title || 'Canción de YouTube').slice(0, 90), m[1], [], function () { $('enlace').value = ''; $('titulo').value = ''; });
  });
};
pintarLista(); pintarMias(); pintarFicha();
if (!clave) ver('sinqr'); else if (foto && nombre) entrar(); else { ver('ficha'); Recorte.preparar().catch(function () {}); }
addEventListener('hashchange', function () { location.reload(); });
