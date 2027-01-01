// Sorteo desde el mando, sin la tele: este móvil guarda la lista, elige al azar y abre la canción en YouTube.
// Hace el papel de la tele ante los invitados, con su mismo enlace. Todo queda guardado aquí por si iOS cierra la página al salir a YouTube.
var casa = leer('sorteo', null), secreta = casa ? casa.clave : '', vistos = {}, carasV = {}, buzones = {}, girando = 0;
function esJpeg(x) { return typeof x === 'string' && x.length < 5000 && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x); }
function cual(p) { return p.nombre + (p.nombre2 ? ' y ' + p.nombre2 : ''); }
function buena(p) { return p && typeof p.id === 'string' && typeof p.dev === 'string' && typeof p.nombre === 'string' && typeof p.cancion === 'string' && /^[\w-]{11}$/.test(p.vid); }
function enlaceDe(k) { return new URL('../', location.href).href.split('#')[0] + '#' + k; }

var seguroSorteo = 0;
function empezarSorteo() {
  var b = $('empezarSorteo'); // dos toques: aparta la tele y pararía la canción que suene
  if (!seguroSorteo) { b.textContent = 'Se parará la tele. Pulsa otra vez para sortear aquí'; seguroSorteo = setTimeout(function () { seguroSorteo = 0; b.textContent = 'Sortear en este móvil y cantar en YouTube'; }, 5000); return; }
  clearTimeout(seguroSorteo); seguroSorteo = 0; b.textContent = 'Sortear en este móvil y cantar en YouTube';
  if (!secreta) { secreta = b64(crypto.getRandomValues(new Uint8Array(16))); llave = importar(secreta); invitados = enlaceDe(secreta); }
  var e = estado || {};
  casa = { clave: secreta, tele: nuevoId(), n: e.n || 0, cola: [], hechas: e.hechas || [], cantadas: e.cantadas || {}, fotos: e.fotos || {}, caras: carasV, ahora: null, ultimo: '', buz: {}, visto: !!e.visto, empezado: !!e.empezado, dueto: !!e.dueto, auto: e.auto !== false };
  juntar(e); guardarCasa(true);
}
// Lo que tuviera la tele pasa aquí; la que se quedó a medias vuelve a la lista.
function juntar(e) {
  (e.cola || []).concat(e.ahora || []).forEach(function (p) { if (buena(p) && casa.hechas.indexOf(p.id) < 0 && !(casa.ahora && casa.ahora.id === p.id) && !casa.cola.some(function (x) { return x.id === p.id; })) casa.cola.push(p); });
  Object.keys(e.fotos || {}).forEach(function (k) { if (!casa.fotos[k]) casa.fotos[k] = e.fotos[k]; });
}
var pendCasa = 0;
function guardarCasa(ya) {
  casa.n = Math.max(Date.now(), casa.n + 1); casa.hechas = casa.hechas.slice(-200); guardar('sorteo', casa); pintar();
  clearTimeout(pendCasa); pendCasa = setTimeout(publicarCasa, ya ? 0 : 150);
}
function publicarCasa() {
  if (!casa) return;
  red.enviar('estado', { tele: casa.tele, n: casa.n, modo: 'sorteo', ahora: casa.ahora, cola: casa.cola, hechas: casa.hechas, cantadas: casa.cantadas, empezado: casa.empezado, visto: casa.visto, dueto: casa.dueto, auto: casa.auto, solas: 1, fotos: casa.fotos }, true);
}
function volverTele() {
  var antes = JSON.stringify(casa);
  if (casa.ahora) { casa.hechas.push(casa.ahora.id); casa.ahora = null; }
  casa.n = Math.max(Date.now(), casa.n + 1); publicarCasa(); $('que').textContent = 'Pasando la lista a la tele…';
  setTimeout(function () { if (!red.hay()) { casa = JSON.parse(antes); pintar(); return; } localStorage.removeItem('karaoke2-sorteo'); location.reload(); }, 900);
}
function perfilDe(dev, f) {
  if (typeof dev !== 'string' || dev.length > 40 || !f || typeof f.id !== 'string' || typeof f.nombre !== 'string' || !f.nombre.trim()) return;
  if (!casa.fotos[dev] && Object.keys(casa.fotos).length >= 60) return;
  casa.fotos[dev] = { f: f.id, n: f.nombre.slice(0, 18) };
  if (esJpeg(f.mini) && casa.caras[dev] !== f.mini) { casa.caras[dev] = f.mini; red.enviar('caras', casa.caras, true); }
}
function anota(d) {
  if (!buena(d) || !casa.fotos[d.dev] || casa.hechas.indexOf(d.id) >= 0 || (casa.ahora && casa.ahora.id === d.id) || casa.cola.some(function (p) { return p.id === d.id; })) return;
  if (casa.cola.filter(function (p) { return p.dev === d.dev; }).length >= 3 || casa.cola.length >= 150) return;
  var con = typeof d.con === 'string' && d.con !== d.dev && casa.fotos[d.con] ? d.con : null;
  casa.cola.push({ id: d.id, dev: d.dev, con: con, nombre: casa.fotos[d.dev].n, nombre2: con ? casa.fotos[con].n : '', cancion: d.cancion.slice(0, 90), vid: d.vid, otros: (Array.isArray(d.otros) ? d.otros : []).filter(function (v) { return /^[\w-]{11}$/.test(v); }).slice(0, 3) });
}
function borra(id, dev) {
  var L = casa.cola.filter(function (p) { return !(p.id === id && (!dev || p.dev === dev || p.con === dev)); });
  if (L.length !== casa.cola.length) { casa.cola = L; casa.hechas.push(id); }
}
// Devuelve true si el mensaje ya queda atendido aquí.
function alSorteo(d, canal) {
  if (!d) return true;
  if (canal === 'caras') { Object.keys(d).forEach(function (k) { if (esJpeg(d[k])) carasV[k] = d[k]; }); if (casa) Object.keys(carasV).forEach(function (k) { if (!casa.caras[k]) casa.caras[k] = carasV[k]; }); return true; }
  if (d.t === 'buzon' && typeof d.dev === 'string') { // lo que cada invitado deja guardado, también si llegó con esta página cerrada
    if (canal !== d.dev || !(d.n > 0)) return true; buzones[d.dev] = 1; if (!casa || d.n <= (casa.buz[d.dev] || 0) || !Array.isArray(d.pedidos)) return true;
    casa.buz[d.dev] = d.n; perfilDe(d.dev, d.perfil);
    casa.cola = casa.cola.filter(function (p) { return p.dev !== d.dev || d.pedidos.some(function (x) { return x && x.id === p.id; }); });
    d.pedidos.slice(0, 3).forEach(function (p) { if (p && p.dev === d.dev) anota(p); }); guardarCasa(); return true;
  }
  if (canal === 'pedir') {
    if (!casa) return true;
    if (d.mid) { if (vistos[d.mid]) return true; vistos[d.mid] = 1; }
    if (d.t === 'perfil') perfilDe(d.dev, d); else if (d.t === 'pedir') anota(d); else if (d.t === 'quitar') borra(d.id, d.dev); else return true;
    guardarCasa(); return true;
  }
  if (!casa) return false;
  if (canal === 'estado' && d.tele && d.tele !== casa.tele && d.n) { juntar(d); casa.n = Math.max(casa.n, d.n); guardarCasa(); } // una tele abierta: manda este móvil
  return true;
}
function sortear() {
  if (girando || !casa.cola.length) return;
  if (casa.ahora) { casa.hechas.push(casa.ahora.id); casa.ahora = null; }
  // Al azar entre todas, pero nadie repite seguido si hay más gente.
  var otros = casa.cola.filter(function (p) { return casa.ultimo.indexOf(p.dev) < 0 && (!p.con || casa.ultimo.indexOf(p.con) < 0); }), b = otros.length ? otros : casa.cola;
  var gana = b[crypto.getRandomValues(new Uint32Array(1))[0] % b.length].id, k = 0, L = casa.cola.slice(); pintar();
  girando = setInterval(function () {
    var p = L[k++ % L.length]; tarjeta(p, true);
    if (k < 16) return;
    clearInterval(girando); girando = 0; p = casa.cola.find(function (x) { return x.id === gana; }); if (!p) { guardarCasa(); return; }
    casa.cola = casa.cola.filter(function (x) { return x !== p; }); casa.ahora = p; casa.ultimo = p.dev + (p.con || ''); guardarCasa();
  }, 110);
}
function tarjeta(p, gira) {
  var t = $('toca'); t.textContent = ''; t.hidden = !p; if (!p) return;
  var c = el('div', 'carasToca'); [p.dev, p.con].forEach(function (d) { if (d && esJpeg(casa.caras[d])) { var i = el('i'); i.style.backgroundImage = 'url(' + casa.caras[d] + ')'; c.appendChild(i); } }); t.appendChild(c);
  t.appendChild(el('p', '', gira ? 'Sorteando…' : p.con ? 'Os toca' : 'Te toca')); t.appendChild(el('strong', '', cual(p))); t.appendChild(el('span', '', p.cancion)); if (gira) return;
  var abre = function (v, texto, clase) { var a = el('a', clase, texto); a.href = 'https://www.youtube.com/watch?v=' + v; t.appendChild(a); };
  abre(p.vid, 'Abrir en YouTube', 'abrir'); (p.otros || []).slice(0, 1).forEach(function (v) { abre(v, 'Abrir otra versión', 'abrir otra'); });
  var b = el('button', 'sec', 'Devolver a la lista'); b.onclick = function () { casa.cola.push(casa.ahora); casa.ahora = null; guardarCasa(); }; t.appendChild(b);
}
function pintarSorteo() {
  document.body.classList.toggle('sorteo', !!casa); $('empezarSorteo').hidden = !!casa || !clave; $('volver').hidden = $('toca').hidden = true; if (!casa) return false;
  $('que').textContent = Object.keys(casa.fotos).length + ' en la fiesta. Sorteas tú desde este móvil.'; $('pie').textContent = casa.cola.length ? '' : 'Aún no hay canciones pedidas.';
  var g = $('principal'); g.hidden = false; g.textContent = casa.ahora ? '¡Siguiente canción!' : '¡Sortear canción!'; g.disabled = !casa.cola.length || !!girando;
  document.querySelectorAll('[data-en],#sorpresa').forEach(function (b) { b.hidden = true; }); $('compartir').hidden = $('volver').hidden = false;
  if (!girando) tarjeta(casa.ahora); else $('toca').hidden = false;
  lista(casa.cola, function (p) { borra(p.id); guardarCasa(); }); return true;
}
// Al volver de YouTube la conexión suele estar muerta aunque no lo parezca: se rehace.
var fuera = 0;
document.addEventListener('visibilitychange', function () { if (document.hidden) fuera = Date.now(); else if (casa && fuera && Date.now() - fuera > 3000) red.revivir(); });
