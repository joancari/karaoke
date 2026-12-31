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
}, function (ok) { if (ok) buzon(); if (!ok) decir('Sin conexión, reintentando…'); else if (!avisoFijo) $('aviso').hidden = true; },
function () { caducada = true; decir('Este código ya no vale. Vuelve a escanear el QR de la tele.'); });

function ver(q) { ['sinqr', 'ficha', 'canciones'].forEach(function (i) { $(i).hidden = i !== q; }); scrollTo(0, 0); }
function fondo(e, f) { e.style.backgroundImage = f ? 'url(' + f.vista + ')' : ''; }
/* ---------- tu personaje ---------- */
// Lo que se está eligiendo; no se envía hasta pulsar el botón de abajo.
var per = null, turno = 0;
function pintarFicha() {
  $('nombre').value = nombre; per = foto && foto.per ? Object.assign({}, foto.per) : { cruda: '', piel: '', pelo: null, color: '#5b3420' };
  $('entrar').textContent = foto && nombre ? 'Guardar y seguir' : 'Entrar y elegir canción'; per.img = null;
  if (per.cruda) { var i = new Image(); i.onload = function () { per.img = i; pintarPer(); }; i.src = per.cruda; }
  pintarPer();
}
function pintarPer() {
  var t = ++turno, hay = !!per.cruda; $('estilo').hidden = $('ajustar').hidden = !hay; $('elegir').classList.toggle('ancho', !hay); $('pideCara').hidden = hay;
  $('selfie').textContent = hay ? 'Repetir el selfie' : 'Hacerme un selfie'; $('selfie').classList.toggle('sec', hay);
  $('antigua').hidden = hay || !foto; fondo($('antigua'), foto);
  Promise.all([Personaje.componer(per.img, per.piel, per.pelo, per.color, 2), Personaje.capa('busto')]).then(function (v) { var c = v[0], b = v[1]; if (t !== turno) return; var x = $('vista').getContext('2d'); x.clearRect(0, 0, 600, 800); x.drawImage(c, 0, 0); if (b) x.drawImage(b, 0, 0, 600, 800); }).catch(function (e) { console.warn(e); });
  if (hay) pintarOpciones();
}
function opcion(caja, nombre_, elegida, f) { var b = el('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', elegida ? 'true' : 'false'); b.setAttribute('aria-label', nombre_); b.onclick = function () { f(); pintarPer(); }; caja.appendChild(b); return b; }
function pintarOpciones() {
  $('pieles').textContent = $('pelos').textContent = $('colores').textContent = '';
  Personaje.PIELES.forEach(function (p) { opcion($('pieles'), p[0], per.piel === p[1], function () { per.piel = p[1]; }).style.background = p[1]; });
  Personaje.COLORES.forEach(function (p) { opcion($('colores'), p[0], per.color === p[1], function () { per.color = p[1]; }).style.background = p[1]; });
  Personaje.PELOS.forEach(function (p) {
    var b = opcion($('pelos'), p[1], per.pelo === p[0], function () { per.pelo = p[0]; }), c = el('canvas'); c.width = 120; c.height = 160; b.appendChild(c); b.appendChild(el('span', '', p[1]));
    Personaje.componer(null, per.piel, p[0], per.color, .4).then(function (o) { c.getContext('2d').drawImage(o, 0, 0); }).catch(function () {});
  });
}
function conCara(c) { per.cruda = Caras.jpeg(c, 42000); per.img = c; pintarPer(); scrollTo(0, 0); }
$('selfie').onclick = function () { Personaje.selfie(conCara, function () { decir('No puedo usar la cámara aquí. Elige una foto y encájala en el óvalo.', 7000); $('foto').click(); }); };
$('elegir').onclick = function () { $('foto').click(); };
$('ajustar').onclick = function () { Personaje.reajustar(per.cruda, conCara); };
$('foto').onchange = function () {
  var a = this.files[0], entrada = this; if (!a) return;
  var u = URL.createObjectURL(a), im = new Image();
  im.onload = function () { entrada.value = ''; Personaje.deFoto(im, conCara); URL.revokeObjectURL(u); };
  im.onerror = function () { decir('No he podido abrir esa foto. Prueba con otra.', 5000); URL.revokeObjectURL(u); entrada.value = ''; };
  im.src = u;
};
$('entrar').onclick = function () {
  var n = $('nombre').value.trim(), b = this;
  if (!per.cruda && !(foto && !foto.per)) { decir('Falta tu cara: hazte un selfie o elige una foto.', 4000); return; }
  if (per.cruda && !per.piel) { decir('Elige el tono de piel de tu muñeco.', 4000); $('tPiel').scrollIntoView({ block: 'center' }); return; }
  if (per.cruda && per.pelo === null) { decir('Elige un peinado, o «Sin pelo».', 4000); $('tPelo').scrollIntoView({ block: 'center' }); return; }
  if (!n) { decir('Falta tu nombre.', 4000); $('nombre').focus(); return; }
  var sigue = function () { nombre = n; guardar('nombre', n); guardar('perfil', foto); mandarFoto(); buzon(); entrar(); };
  if (!per.cruda) { sigue(); return; }
  b.disabled = true; var d = Math.floor(Math.random() * 4), g = { cruda: per.cruda, piel: per.piel, pelo: per.pelo, color: per.color };
  Personaje.componer(per.img, per.piel, per.pelo, per.color, 1).then(function (p) {
    return Caras.vestir(p).then(function (q) { return Caras.montar(q, d); }).then(function (c) { foto = { id: nuevoId(), datos: Caras.empaquetar(p), vista: Caras.jpeg(c, 48000), mini: Caras.mini(c), c: 3, d: d, per: g }; sigue(); });
  }).catch(function (e) { console.error(e); decir('No he podido montar tu personaje. Prueba otra vez.', 5000); }).then(function () { b.disabled = false; });
};
$('editar').onclick = function () { ver('ficha'); pintarFicha(); };
function entrar() { fondo($('miFoto'), foto); $('miNombre').textContent = nombre; ver('canciones'); }
// Copia de lo suyo que se queda guardada en el servidor, cifrada: así llega aunque quien lleva la lista no esté mirando.
var caducada = false;
function buzon() { if (red && foto && nombre && !caducada) red.enviar('b/' + yo, { t: 'buzon', dev: yo, n: Date.now(), perfil: { id: foto.id, nombre: nombre, mini: foto.mini }, pedidos: mias }, true); }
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
  var habia = mias.length; mias = mias.filter(function (p) { return situacion(p) !== 'hecha'; }); if (mias.length !== habia) buzon();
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
    d.appendChild(el('span', '', (otro ? 'A dúo con ' + otro + '. ' : '') + { ahora: otro ? '¡Os toca! Al micro' : '¡Te toca! Al micro', cola: 'En la ruleta', enviando: 'Enviada, entra en un momento' }[s]));
    f.appendChild(d);
    if (s !== 'ahora') {
      var b = el('button', 'sec', 'Quitar');
      b.onclick = function () {
        red.enviar('pedir', { t: 'quitar', mid: nuevoId(), id: p.id, dev: yo });
        mias = mias.filter(function (x) { return x !== p; }); guardar('mias', mias); buzon(); pintarMias();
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
  $('hoja').close(); mias.push(p); guardar('mias', mias); red.enviar('pedir', p); buzon(); pintarMias();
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
if (!clave) ver('sinqr'); else if (foto && nombre) entrar(); else { ver('ficha'); pintarFicha(); }
addEventListener('hashchange', function () { location.reload(); });
