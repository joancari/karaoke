// Conexión compartida: tele, invitados y mando hablan por dos servidores MQTT públicos a la vez.
// La tele manda: guarda la lista y publica el estado; los demás solo le envían peticiones.
var SALA = 'nochevieja-karaoke/313f164bb194f904';
var MANDO_HASH = '6d20911f102bbe6e61048a3c6060b1c591361089399124199ed958d2cb530f87';
var SERVIDORES = window.SERVIDORES || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];

function nuevoId() {
  var a = crypto.getRandomValues(new Uint8Array(8));
  return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
}
function guardar(k, v) { try { localStorage.setItem('karaoke-' + k, JSON.stringify(v)); } catch (e) {} }
function leer(k, d) { try { var v = JSON.parse(localStorage.getItem('karaoke-' + k)); return v == null ? d : v; } catch (e) { return d; } }

// canal: 'estado' o 'pedir'
function conectar(canal, alRecibir, alCambiar) {
  var clientes = SERVIDORES.map(function (url) {
    var c = mqtt.connect(url, { clientId: 'kn-' + nuevoId(), reconnectPeriod: 2500, connectTimeout: 10000, keepalive: 30 });
    c.on('connect', function () { c.subscribe(SALA + '/' + canal, { qos: 1 }); avisar(); });
    c.on('close', avisar);
    c.on('error', function () {});
    c.on('message', function (t, m) {
      var d; try { d = JSON.parse(m.toString()); } catch (e) { return; }
      if (d && typeof d === 'object') alRecibir(d);
    });
    return c;
  });
  function hay() { return clientes.some(function (c) { return c.connected; }); }
  function avisar() { if (alCambiar) alCambiar(hay()); }
  return {
    hay: hay,
    suscribir: function (otro) {
      clientes.forEach(function (c) {
        function s() { c.subscribe(SALA + '/' + otro, { qos: 1 }); }
        c.on('connect', s); if (c.connected) s();
      });
    },
    enviar: function (destino, d, retener) {
      var txt = JSON.stringify(d);
      clientes.forEach(function (c) { if (c.connected) c.publish(SALA + '/' + destino, txt, { qos: 1, retain: !!retener }); });
    }
  };
}
function el(tag, clase, texto) {
  var e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}
