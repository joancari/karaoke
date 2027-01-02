// Personajes de dibujo animado con la cara del selfie: el resto son trazos propios pintados en un lienzo. Lo usan el móvil (para elegir) y la tele.
// Un personaje es un objeto corto de índices: {piel, pelo, tinte, gorro, pendientes, ropa, tela}; la cara va aparte, como imagen.
var Dibujo = (function () {
  var PIELES = [['Muy clara', '#fbdcc4'], ['Clara', '#f3c09a'], ['Media', '#dd9c68'], ['Tostada', '#bb7744'], ['Oscura', '#8b5030'], ['Muy oscura', '#5f3722']];
  var TINTES = [['Negro', '#2a2226'], ['Castaño oscuro', '#4a2c20'], ['Castaño', '#77452a'], ['Castaño claro', '#b0713a'], ['Rubio', '#f0c052'], ['Pelirrojo', '#d2592b'], ['Canoso', '#cfd2d8'], ['Rosa', '#f067ae'], ['Azul', '#3f8ce8'], ['Verde', '#3fae72']];
  var TELAS = [['Rojo', '#d8323c'], ['Mostaza', '#eaa52c'], ['Verde', '#2f9a63'], ['Turquesa', '#27a7b0'], ['Azul', '#3566c8'], ['Morado', '#8148bd'], ['Rosa', '#ee6fa4'], ['Crema', '#f4ead6'], ['Negro', '#33303a']];
  var R = {
    piel: PIELES, tinte: TINTES, tela: TELAS,
    pelo: ['Corto', 'Tupé', 'Raya en medio', 'Flequillo', 'Media melena', 'Largo', 'Moño', 'Trenzas', 'Rizado', 'Afro', 'Cresta', 'Sin pelo'],
    pendientes: ['Sin pendientes', 'Con pendientes'],
    gorro: ['Nada', 'Sombrero', 'Gorra', 'Gorro', 'Boina'],
    ropa: ['Camiseta', 'Rayas', 'Americana', 'Cuello alto', 'Camisa', 'Peto']
  };
  function tez(r) { return r.piel >= 0 ? PIELES[r.piel][1] : '#c3bccb'; } // sin elegir todavía: color de maniquí
  var LINEA = '#2b1712', CLAVES = Object.keys(R);
  // Solo se aceptan índices que existen; lo que falte sale siempre igual para la misma persona.
  function limpiar(r, semilla) {
    var o = {}, h = 7; String(semilla || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
    CLAVES.forEach(function (k, i) { var v = r && r[k]; o[k] = typeof v === 'number' && v >= 0 && v < R[k].length && v % 1 === 0 ? v : /gorro|pendientes/.test(k) ? 0 : (h >>> i) % R[k].length; });
    return o;
  }
  function azar() {
    var o = {}; CLAVES.forEach(function (k) { o[k] = Math.floor(Math.random() * R[k].length); });
    if (Math.random() < .7) o.gorro = 0; if (o.tinte > 6 && Math.random() < .6) o.tinte -= 6;
    return o;
  }
  function tono(h, k, frio) { var n = parseInt(h.slice(1), 16), f = frio ? [.94, .96, 1.1] : [1, .9, .93]; return 'rgb(' + [n >> 16, n >> 8 & 255, n & 255].map(function (v, i) { return Math.max(0, Math.min(255, Math.round(v * k * (k < 1 ? f[i] : 1)))); }) + ')'; }
  function sombraPiel(h) { var n = parseInt(h.slice(1), 16); return 'rgb(' + [(n >> 16) * .88, (n >> 8 & 255) * .74, (n & 255) * .68].map(Math.round) + ')'; }
  function claro(h) { var n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; }
  function camino(d) { return new Path2D(d); }
  // Una pieza: contorno por fuera, color liso y, recortada dentro, la sombra de borde duro.
  function pieza(x, d, color, sombra, borde, oscuro) {
    var p = typeof d === 'string' ? camino(d) : d; x.lineJoin = x.lineCap = 'round'; x.strokeStyle = LINEA; x.lineWidth = borde === undefined ? 5 : borde; if (x.lineWidth && borde !== 0) x.stroke(p);
    x.fillStyle = color; x.fill(p); if (sombra) { x.save(); x.clip(p); x.fillStyle = oscuro || tono(color, .74); x.fill(typeof sombra === 'string' ? camino(sombra) : sombra); x.restore(); }
  }
  function raya(x, d, g, color) { x.lineCap = x.lineJoin = 'round'; x.lineWidth = g; x.strokeStyle = color || LINEA; x.stroke(camino(d)); }
  function bolas(L) { var p = new Path2D(); L.forEach(function (b) { p.moveTo(b[0] + b[2], b[1]); p.arc(b[0], b[1], b[2], 0, 7); }); return p; }
  function espejo(x, f) { f(); x.save(); x.translate(300, 0); x.scale(-1, 1); f(); x.restore(); }

  /* ---------- cabeza: lienzo de 300x400, cara centrada en (150,200) ---------- */
  var CARA = 'M62 184C60 124 98 96 150 96C202 96 240 124 238 184C241 250 204 293 150 293C96 293 59 250 62 184Z', SCARA = 'M206 90C220 130 204 160 216 200C222 240 196 272 140 290L150 310H270V80Z', SPELO = 'M196 40C214 90 206 130 226 170C236 220 214 300 226 400H320V30Z';
  var RIZO = [], AFRO = []; (function () { for (var i = 0; i <= 12; i++) { var a = Math.PI * (1.06 + i * .0733 * 1.0 - .03 * 0); a = Math.PI * (.93 + i * 1.14 / 12); RIZO.push([150 + 90 * Math.cos(a), 176 + 88 * Math.sin(a), 25]); } for (i = 0; i < 18; i++) { var b = i * Math.PI / 9; AFRO.push([150 + 96 * Math.cos(b), 154 + 90 * Math.sin(b), 31]); } AFRO.push([150, 154, 98]); RIZO.push([112, 122, 24], [150, 114, 26], [188, 122, 24]); })();
  // at: capa de detrás de la cara; de: la de delante; li: mechones.
  var PELO = [
    { de: 'M58 200C46 120 84 72 148 72C216 70 254 118 242 200C236 192 232 178 228 164C214 158 200 148 192 132C160 156 112 162 78 158C70 170 64 186 58 200Z', li: 'M192 132C186 122 184 112 184 104' },
    { de: 'M60 196C52 150 62 116 84 104C78 74 124 48 176 54C226 58 246 90 238 122C246 146 244 176 240 196C232 176 230 158 222 146C186 152 130 148 92 128C78 146 68 170 60 196Z', li: 'M92 128C106 100 150 84 196 88M126 138C146 120 176 110 210 112' },
    { de: 'M150 78C132 66 104 68 84 84C58 104 50 140 52 176C52 206 44 224 28 240C52 246 78 238 88 218C92 180 112 144 150 118C188 144 208 180 212 218C222 238 248 246 272 240C256 224 248 206 248 176C250 140 242 104 216 84C196 68 168 66 150 78Z', li: 'M150 78C148 92 149 106 150 118' },
    { at: 'M52 180C44 100 90 68 150 68C210 68 256 100 248 180C252 220 250 246 244 262H56C50 246 48 220 52 180Z', de: 'M54 206C42 110 90 68 150 68C210 68 258 110 246 206L232 210C234 190 232 176 228 166C178 176 122 176 72 166C68 176 66 190 68 210Z', li: 'M108 168C106 150 108 138 112 128M150 172C149 156 150 144 152 134M192 168C194 152 192 140 188 130' },
    { at: 'M50 180C40 92 92 66 150 66C208 66 260 92 250 180C254 230 262 270 252 300C226 312 74 312 48 300C38 270 46 230 50 180Z', de: 'M52 220C40 112 88 66 150 66C214 66 260 112 248 220C240 218 234 206 232 190C226 164 212 148 190 138C160 158 112 166 78 164C72 184 64 212 52 220Z', li: 'M190 138C176 128 168 112 166 98' },
    { at: 'M150 64C82 62 46 106 46 180C46 260 30 320 38 384C90 402 210 402 262 384C270 320 254 260 254 180C254 106 218 62 150 64Z', de: 'M150 84C132 64 100 68 80 86C52 110 46 160 48 250C62 244 72 226 74 200C80 166 108 138 150 114C192 138 220 166 226 200C228 226 238 244 252 250C254 160 248 110 220 86C200 68 168 64 150 84Z', li: 'M150 84C149 94 149 104 150 114' },
    { at: bolas([[150, 56, 38]]), de: 'M58 198C44 118 88 76 150 76C212 76 256 118 242 198C236 166 206 128 150 126C94 128 64 166 58 198Z', li: 'M150 126C148 110 148 96 150 82M104 138C108 118 120 100 132 88M196 138C192 118 180 100 168 88M128 54C138 42 160 40 172 50' },
    { at: bolas([[46, 232, 24], [42, 268, 23], [44, 302, 21], [48, 334, 18], [254, 232, 24], [258, 268, 23], [256, 302, 21], [252, 334, 18]]), de: 'M150 82C132 64 98 68 78 88C54 112 50 160 52 216C64 210 70 196 74 180C88 150 112 128 150 112C188 128 212 150 226 180C230 196 236 210 248 216C250 160 246 112 222 88C202 68 168 64 150 82Z', li: 'M150 82V112', lazo: 1 },
    { at: bolas([[60, 196, 24], [56, 228, 22], [240, 196, 24], [244, 228, 22]].concat(RIZO)), de: bolas(RIZO), li: 'M96 108C104 98 116 100 118 110M140 92C150 84 162 88 162 98M184 106C194 98 206 104 204 116M70 150C76 140 88 142 90 152M212 148C220 140 232 146 230 156' },
    { at: bolas(AFRO), de: 'M58 196C44 130 78 84 150 84C222 84 256 130 242 196C236 166 214 146 192 142C164 134 136 134 108 142C86 146 64 166 58 196Z', li: 'M70 90C80 78 92 78 96 88M140 54C152 46 164 50 164 62M214 92C226 86 236 94 234 106' },
    { de: 'M124 126C112 100 116 76 106 58C122 62 126 56 126 34C138 48 148 44 156 22C164 44 172 48 186 40C180 58 184 66 196 66C184 84 188 104 176 126C160 136 140 136 124 126Z', li: 'M138 118C134 96 138 78 142 66M162 118C166 98 164 82 168 70', rapado: 1 },
    { nada: 1 }
  ];
  // El selfie llega recortado a su óvalo; se pinta sin retocar y solo se funde el borde con la cabeza.
  var CX = 150, CY = 197, RX = 84, RY = 103;
  function rostro(x, cara, K) {
    var c = document.createElement('canvas'), g, d; c.width = Math.round(2 * RX * K); c.height = Math.round(2 * RY * K); g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cara, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in'; g.scale(RX * K, RY * K); d = g.createRadialGradient(1, 1, .74, 1, 1, 1); d.addColorStop(0, '#000'); d.addColorStop(.5, 'rgba(0,0,0,.55)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(0, 0, 2, 2);
    x.save(); x.clip(camino(CARA)); x.drawImage(c, CX - RX, CY - RY, 2 * RX, 2 * RY); x.restore();
  }
  function gorro(x, t, tela) {
    var c = t === 1 ? (claro(tela) > .8 ? '#3a2a2c' : tono(tela, .62)) : tela; if (t === 1) c = { 'true': '#4a3530', 'false': '#332a30' }[claro(tela) > .5];
    if (t === 1) { pieza(x, 'M78 142C74 90 84 44 112 40C130 38 140 50 150 50C160 50 170 38 188 40C216 44 226 90 222 142Z', c, SPELO); pieza(x, 'M76 120C120 132 180 132 224 120L223 144C180 156 120 156 77 144Z', tela, 'M196 100H260V170H206Z', 0); pieza(x, 'M30 146C60 134 76 140 80 142C124 156 176 156 220 142C224 140 240 134 270 146C256 172 200 176 150 176C100 176 44 172 30 146Z', c, 'M190 130C200 150 196 170 190 190H290V130Z'); }
    if (t === 2) { pieza(x, 'M56 158C50 92 90 58 150 58C210 58 250 92 244 158Z', tela, SPELO); raya(x, 'M150 60C132 84 126 120 126 156M150 60C168 84 174 120 174 156', 3, tono(tela, .55)); pieza(x, bolas([[150, 58, 8]]), tela, 0); pieza(x, 'M70 156C96 144 204 144 230 156C244 170 232 182 214 180C176 166 124 166 86 180C68 182 56 170 70 156Z', tono(tela, .86), 'M196 130L206 200H280V130Z', 5, tono(tela, .6)); }
    if (t === 3) { pieza(x, bolas([[150, 40, 20]]), '#fff6e4', 'M156 10H190V70H160Z', 5, '#d8c6ac'); pieza(x, 'M58 150C52 86 92 54 150 54C208 54 248 86 242 150Z', tela, SPELO); pieza(x, 'M54 140Q54 132 62 132H238Q246 132 246 140V160Q246 170 238 170H62Q54 170 54 160Z', tela, 'M200 120H260V180H208Z'); raya(x, 'M82 138V164M106 138V164M130 138V164M154 138V164M178 138V164M202 138V164M224 138V164', 3, tono(tela, .6)); }
    if (t === 4) { raya(x, 'M156 62L160 46', 8); pieza(x, 'M50 150C18 120 54 64 142 58C228 54 280 92 264 126C256 146 234 152 234 152C180 138 110 138 50 150Z', tela, 'M206 40C226 90 214 130 210 170H300V40Z'); raya(x, 'M62 150C112 140 180 140 232 152', 5, tono(tela, .55)); }
  }
  function cabeza(r, K, cara) {
    K = K || 1; var c = document.createElement('canvas'), x, piel = tez(r), pe = TINTES[r.tinte][1], P = PELO[r.pelo], so = sombraPiel(piel), sp = tono(pe, claro(pe) < .2 ? .55 : .68); c.width = Math.round(300 * K); c.height = Math.round(400 * K); x = c.getContext('2d'); x.scale(K, K);
    var techo = r.gorro ? [0, 128, 118, 124, 108][r.gorro] : 0;
    function conGorro(f) { x.save(); if (techo) { x.beginPath(); x.rect(0, techo, 300, 400); x.clip(); } f(); x.restore(); }
    if (P.at) conGorro(function () { pieza(x, P.at, tono(pe, .86), SPELO, 5, sp); if (P.lazo) [[46, 346], [254, 346]].forEach(function (q) { pieza(x, bolas([[q[0], q[1], 9]]), TELAS[r.tela][1], 0, 4); }); });
    pieza(x, 'M122 270H178V372H122Z', piel, 'M100 280C130 312 170 312 200 280V400H156V330L100 322Z', 5, so); // cuello, con la sombra de la barbilla
    espejo(x, function () { pieza(x, 'M66 190C50 180 42 196 48 212C52 226 64 228 70 220Z', piel, 0); raya(x, 'M58 198C54 202 56 210 61 212', 3.5, so); });
    x.save(); var or = camino('M234 190C250 180 258 196 252 212C248 226 236 228 230 220Z'); x.clip(or); x.fillStyle = so; x.fillRect(225, 180, 40, 60); x.restore();
    if (r.pendientes) [[53, 232], [247, 232]].forEach(function (q) { pieza(x, bolas([[q[0], q[1], 7]]), '#ffd25a', 0, 4); });
    pieza(x, CARA, piel, SCARA, 5, so); if (cara) rostro(x, cara, K);
    if (P.rapado) { x.save(); x.clip(camino(CARA)); x.fillStyle = pe; x.globalAlpha = .35; x.fill(camino('M50 190C66 170 76 140 110 128H190C224 140 234 170 250 190V60H50Z')); x.restore(); }
    if (P.de) { x.save(); x.clip(camino(CARA)); x.translate(0, 9); x.fillStyle = so; conGorro(function () { x.fill(typeof P.de === 'string' ? camino(P.de) : P.de); }); x.restore(); } // sombra del pelo en la frente
    if (r.gorro) { x.save(); x.clip(camino(CARA)); x.fillStyle = so; x.fillRect(50, 90, 200, r.gorro === 1 ? 80 : r.gorro === 4 ? 56 : 80); x.restore(); }
    if (P.de) conGorro(function () { pieza(x, P.de, pe, SPELO, 5, sp); if (P.li) raya(x, P.li, 3.5, sp); });
    if (r.gorro) { x.translate(0, -12); gorro(x, r.gorro, TELAS[r.tela][1]); } // algo alto, para no tapar las cejas
    return c;
  }

  /* ---------- cuerpo: caja de 644x897; con los brazos delante (a) o arriba (b) ---------- */
  var TORSO = 'M276 606C250 612 226 628 222 672L212 818C250 834 394 834 432 818L422 672C418 628 394 612 368 606C350 622 294 622 276 606Z', STORSO = 'M352 590C378 660 350 740 366 850H460V590Z';
  function telas(r) { var c = TELAS[r.tela][1], n = r.tela === 8; return { c: c, otra: r.tela === 7 ? '#c94a3c' : '#f7efe0', pan: r.ropa === 2 ? (n ? '#33303a' : tono2(c)) : n ? '#6b5a4c' : r.tela === 4 ? '#3a3038' : '#39435f', zap: r.ropa === 1 ? '#d8323c' : '#2a2024' }; }
  function tono2(h) { var n = parseInt(h.slice(1), 16); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(function (v) { return ('0' + Math.round(v * .72).toString(16)).slice(-2); }).join(''); }
  function tubo(x, d, g, c, dx) { raya(x, d, g + 5, LINEA); raya(x, d, g, (c === '#c3bccb' || PIELES.some(function (q) { return q[1] === c; })) ? sombraPiel(c) : tono(c, .74)); x.save(); x.translate(dx === undefined ? -g * .15 : dx, -g * .08); raya(x, d, g * .68, c); x.restore(); }
  function manoD(x, mx, my, piel, lado) { var p = bolas([[mx, my, 29], [mx - lado * 19, my - 17, 12]]); pieza(x, p, piel, bolas([[mx + 24, my + 16, 30]]), 5, sombraPiel(piel)); }
  function cuerpo(r, pose, K) {
    K = K || 1; var c = document.createElement('canvas'), x, T = telas(r), piel = tez(r), t = r.ropa; c.width = Math.round(644 * K); c.height = Math.round(897 * K); x = c.getContext('2d'); x.scale(K, K);
    pieza(x, 'M222 790H422L430 900H214Z', T.pan, 'M340 780H460V900H352Z'); if (t !== 5) raya(x, 'M322 850V897', 4, tono(T.pan, .55));
    var manga = t === 5 || t === 1 ? T.otra : T.c, tor = camino(TORSO);
    pieza(x, tor, t === 5 ? manga : T.c, STORSO);
    x.save(); x.clip(tor);
    if (t === 1) for (var i = 0; i < 5; i++) { x.fillStyle = T.otra; var y = 648 + i * 40; x.fillRect(200, y, 250, 19); x.save(); x.clip(camino(STORSO)); x.fillStyle = tono(T.otra, .78); x.fillRect(200, y, 250, 19); x.restore(); }
    if (t === 2) { pieza(x, 'M284 600H360L322 760Z', '#fffaf0', 'M330 590H370V700L322 760Z', 0, '#d9cdbf'); pieza(x, 'M312 640H332L338 720L322 742L306 720Z', r.tela === 0 ? '#2a2024' : '#c42b38', 0, 3); pieza(x, 'M270 596L322 764L286 742L250 660L270 644L246 628Z', tono2(T.c), 0, 4); pieza(x, 'M374 596L322 764L358 742L394 660L374 644L398 628Z', tono2(tono2(T.c)), 0, 4); raya(x, 'M322 764V830', 4, tono(T.c, .5)); pieza(x, bolas([[312, 790, 5]]), '#ffd25a', 0, 2); }
    if (t === 4) { raya(x, 'M322 650V830', 4, tono(T.c, .5)); [680, 725, 770].forEach(function (q) { x.fillStyle = T.otra; x.beginPath(); x.arc(322, q, 6, 0, 7); x.fill(); }); pieza(x, 'M346 690H392V738Q369 752 346 738Z', T.c, 0, 3); }
    if (t === 5) { pieza(x, 'M248 700H396V840H240Z', T.c, STORSO); pieza(x, 'M254 590H276V712H254Z', T.c, 0, 4); pieza(x, 'M368 590H390V712H368Z', T.c, 'M360 580H400V720H360Z', 4); pieza(x, 'M290 740H354V786Q322 800 290 786Z', T.c, 0, 3); x.fillStyle = '#ffd25a'; x.fill(bolas([[265, 714, 7], [379, 714, 7]])); }
    if (t === 0) { x.fillStyle = T.otra; x.beginPath(); for (i = 0; i < 10; i++) { var a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? 15 : 34; x.lineTo(318 + q * Math.cos(a), 715 + q * Math.sin(a)); } x.fill(); }
    x.restore();
    if (t === 3) pieza(x, 'M272 578Q322 594 372 578L376 624Q322 644 268 624Z', T.c, 'M344 570H390V650H350Z'); else if (t === 4 || t === 2) { pieza(x, 'M322 634L276 600L262 622L292 660Z', t === 2 ? '#fffaf0' : T.c, 0, 4); pieza(x, 'M322 634L368 600L382 622L352 660Z', t === 2 ? '#e3d8ca' : tono2(T.c), 0, 4); } else raya(x, 'M274 606C292 630 352 630 370 606', 9, t === 1 ? T.c : tono(t === 5 ? manga : T.c, .74));
    if (t !== 5) manga = T.c;
    var corta = t === 0, arr = pose === 'b', I = arr ? 'M246 660C206 668 166 650 146 610C132 580 122 560 112 532' : 'M242 660C214 690 196 724 206 748C216 766 240 766 268 758', D = arr ? 'M398 660C438 668 478 650 498 610C512 580 522 560 532 532' : 'M402 660C430 690 448 724 438 748C428 766 404 766 376 758';
    [[I, 1], [D, -1]].forEach(function (b) {
      if (corta) { tubo(x, b[0], 36, piel); var m = arr ? (b[1] > 0 ? 'M246 660C214 668 190 658 172 642' : 'M398 660C430 668 454 658 472 642') : (b[1] > 0 ? 'M242 660C224 682 212 698 208 714' : 'M402 660C420 682 432 698 436 714'); tubo(x, m, 54, manga); }
      else { tubo(x, b[0], 48, manga); if (t === 1) { x.setLineDash([.1, 46]); x.lineCap = 'butt'; x.lineDashOffset = -20; x.setLineDash([14, 20]); x.lineWidth = 48; x.strokeStyle = b[1] > 0 ? T.otra : tono(T.otra, .84); x.stroke(camino(b[0])); x.setLineDash([]); } }
    });
    if (arr) { manoD(x, 104, 506, piel, -1); manoD(x, 540, 506, piel, 1); } else { manoD(x, 284, 750, piel, -1); manoD(x, 360, 750, piel, 1); }
    return c;
  }
  // Pierna suelta, para andar por la pasarela y para el escenario: 267x400.
  function pierna(r, K) {
    K = K || 1; var c = document.createElement('canvas'), x, T = telas(r); c.width = Math.round(267 * K); c.height = Math.round(400 * K); x = c.getContext('2d'); x.scale(K, K);
    pieza(x, 'M80 346C80 326 186 326 190 346C206 362 204 390 186 392H84C66 390 64 362 80 346Z', T.zap, 'M142 320C152 350 152 372 148 396H214V320Z'); raya(x, 'M74 387H196', 7, '#f3e7d6');
    pieza(x, 'M78 -10H188L183 346C160 356 106 356 83 346Z', T.pan, 'M142 -10C150 120 138 230 147 366H210V-10Z'); return c;
  }
  // Medio cuerpo para el móvil: 300x400.
  function retrato(r, K, cara) {
    K = K || 1; var c = document.createElement('canvas'), x; c.width = Math.round(300 * K); c.height = Math.round(400 * K); x = c.getContext('2d'); var z = .55 * K;
    x.save(); x.translate((150 - 322 * .55) * K, (400 - 790 * .55) * K); x.drawImage(cabeza(r, 2 * K, cara), 44.5 * z, 46 * z, 555 * z, 740 * z); x.drawImage(cuerpo(r, 'a', K), 0, 0, 644 * z, 897 * z); x.restore(); return c;
  }
  return { R: R, limpiar: limpiar, azar: azar, cabeza: cabeza, cuerpo: cuerpo, pierna: pierna, retrato: retrato };
})();
