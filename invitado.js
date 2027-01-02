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
/* ---------- tu personaje ---------- */
// Lo que se está eligiendo; no se envía hasta pulsar el botón de abajo. El tono de piel empieza sin elegir: no se adivina por la foto.
var per = null, cruda = '', cara = null, parte = 0;
// Cada pestaña: título y sus grupos [rasgo, rótulo, recorte que enseña la miniatura]. Sin recorte son colores.
var ENT = [0, 6, 300, 330], PARTES = [['Cara', []], ['Piel', [['piel', 'Tono de piel']]], ['Pelo', [['pelo', 'Peinado', ENT], ['tinte', 'Color del pelo']]], ['Ropa', [['ropa', 'Ropa', 'cuerpo'], ['tela', 'Color de la ropa']]], ['Extras', [['gorro', 'En la cabeza', ENT], ['pendientes', 'Pendientes', ENT]]]];
function pintarFicha() {
  $('nombre').value = nombre; per = partida(); cara = null; cruda = foto && (foto.cruda || foto.per && foto.per.cruda) || ''; parte = 0; $('entrar').textContent = foto && nombre ? 'Guardar y seguir' : 'Entrar y elegir canción';
  if (cruda) { var i = new Image(); i.onload = function () { cara = Personaje.recortar(i); pintarPer(); }; i.src = cruda; }
  pintarPer();
}
function partida() {
  if (foto && foto.r) return Object.assign({}, foto.r);
  var r = Dibujo.azar(), v = foto && foto.per; r.piel = -1; r.gorro = r.pendientes = 0;
  if (v) { // perfil hecho con la versión anterior: se aprovecha lo que eligió
    r.piel = ['#f6d3bd', '#ecb894', '#d79a6f', '#b5754a', '#8a5232', '#5c3423'].indexOf(v.piel);
    r.pelo = Math.max(0, { corto: 0, media: 2, rizado: 8, flequillo: 3, larga: 5, mono: 6, trenzas: 7, cresta: 10, '': 11 }[v.pelo] | 0);
    r.tinte = Math.max(0, ['#1b1513', '#38211a', '#5b3420', '#96643a', '#e3b04b', '#c0522a', '#c9ccd2', '#ec5aa6', '#2f7fe0'].indexOf(v.color));
  }
  return r;
}
function pintarPer() {
  var x = $('vista').getContext('2d'); x.clearRect(0, 0, 600, 800); x.drawImage(Dibujo.retrato(per, 2, cara), 0, 0);
  $('tuCara').hidden = parte !== 0; $('selfie').textContent = cruda ? 'Repetir el selfie' : 'Hacerme un selfie'; $('selfie').classList.toggle('sec', !!cruda); $('ajustar').hidden = !cruda; $('elegir').classList.toggle('ancho', !cruda);
  $('partes').textContent = ''; PARTES.forEach(function (P, i) { var b = el('button', 'sec', P[0]); b.type = 'button'; b.setAttribute('aria-pressed', i === parte ? 'true' : 'false'); b.onclick = function () { ir(i); }; $('partes').appendChild(b); });
  $('opciones').textContent = ''; PARTES[parte][1].forEach(function (G) {
    var k = G[0], h = el('h3', '', G[1]), c = el('div', G[2] ? 'peinados' : 'colores'); h.id = 't-' + k; c.id = 'o-' + k; c.setAttribute('role', 'radiogroup'); c.setAttribute('aria-labelledby', h.id);
    Dibujo.R[k].forEach(function (o, i) { c.appendChild(opcion(k, i, G[2], o)); }); $('opciones').appendChild(h); $('opciones').appendChild(c);
  });
}
function ir(i) { parte = i; pintarPer(); subir(); }
function conCara(c) { cruda = Caras.jpeg(c, 42000); cara = Personaje.recortar(c); ir(per.piel < 0 ? 1 : parte); }
$('selfie').onclick = function () { Personaje.selfie(conCara, function () { decir('No puedo usar la cámara aquí. Elige una foto y encájala en el óvalo.', 7000); $('foto').click(); }); };
$('elegir').onclick = function () { $('foto').click(); };
$('ajustar').onclick = function () { Personaje.reajustar(cruda, conCara); };
$('foto').onchange = function () {
  var a = this.files[0], entrada = this; if (!a) return;
  var u = URL.createObjectURL(a), im = new Image();
  im.onload = function () { entrada.value = ''; Personaje.deFoto(im, conCara); URL.revokeObjectURL(u); };
  im.onerror = function () { decir('No he podido abrir esa foto. Prueba con otra.', 5000); URL.revokeObjectURL(u); entrada.value = ''; };
  im.src = u;
};
function subir() { var y = $('ficha').getBoundingClientRect().top + scrollY; if (scrollY > y) scrollTo(0, y); }
function opcion(k, i, corte, o) {
  var b = el('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', per[k] === i ? 'true' : 'false'); b.onclick = function () { per[k] = i; pintarPer(); $('o-' + k).children[i].focus({ preventScroll: true }); };
  if (!corte) { b.setAttribute('aria-label', o[0]); b.style.background = o[1]; return b; }
  var q = Object.assign({}, per), c = el('canvas'), x = c.getContext('2d'); q[k] = i; c.width = 200; c.height = 220;
  if (k === 'pelo') q.gorro = 0; // que se vea lo que se elige
  if (corte === 'cuerpo') x.drawImage(Dibujo.cuerpo(q, 'a', .5), 90, 275, 142, 156, 0, 0, 200, 220); else x.drawImage(Dibujo.cabeza(q, 1, cara), corte[0], corte[1], corte[2], corte[3], 0, 0, 200, 220);
  b.appendChild(c); b.appendChild(el('span', '', o)); return b;
}
$('azar').onclick = function () { var p = per.piel; per = Dibujo.azar(); per.piel = p; pintarPer(); };
$('entrar').onclick = function () {
  var n = $('nombre').value.trim(), b = this, r = Object.assign({}, per);
  if (!cara) { decir('Falta tu cara: hazte un selfie o elige una foto.', 4000); ir(0); return; }
  if (per.piel < 0) { decir('Elige el tono de piel de tu personaje.', 4000); ir(1); return; }
  if (!n) { decir('Falta tu nombre.', 4000); $('nombre').focus(); return; }
  b.disabled = true; var d = foto ? foto.d : Math.floor(Math.random() * 4), q = cruda, z = Caras.jpeg(cara, 32000);
  Caras.montar(Dibujo.retrato(r, 1, cara), d).then(function (c) { foto = { id: nuevoId(), r: r, d: d, cara: z, cruda: q, vista: Caras.jpeg(c, 48000) }; nombre = n; guardar('nombre', n); guardar('perfil', foto); mandarFoto(); entrar(); })
    .catch(function (e) { console.error(e); decir('No he podido montar tu personaje. Prueba otra vez.', 5000); }).then(function () { b.disabled = false; });
};
$('editar').onclick = function () { ver('ficha'); pintarFicha(); };
function entrar() { fondo($('miFoto'), foto); $('miNombre').textContent = nombre; ver('canciones'); }
function mandarFoto() { red.enviar('pedir', { t: 'perfil', dev: yo, nombre: nombre, id: foto.id, r: foto.r, cara: foto.cara, d: foto.d }); }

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
  if (!red || !foto || !foto.r || !nombre || !estado) return;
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
if (!clave) ver('sinqr'); else if (foto && foto.r && nombre) entrar(); else { ver('ficha'); pintarFicha(); }
addEventListener('hashchange', function () { location.reload(); });
