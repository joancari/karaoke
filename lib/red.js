// Conexión compartida: tele, invitados y mando hablan por dos servidores MQTT públicos a la vez.
// Todo va cifrado con una clave que crea la tele y que solo viaja en el QR.
// El mando recibe esa clave cifrada para él (MANDO_PUB); su clave privada está solo en su enlace.
var SALA = 'nochevieja-karaoke/313f164bb194f904/v2';
var MANDO_PUB = { kty: 'EC', crv: 'P-256', x: 'zNAW1ydoFNbT9PfLSEhafgClzpw3MtZqnYZnMGTcEmM', y: '3gcLq2ANwqxAFFZlyweqGORsmUMuPjySrK9Z6OM4W5Y' };
var MANDO_HASH = '12f32bc5f9ee3207435fe6fa0c236a1fd8e395d39a9a7b76e730e105caf5104d';
var SERVIDORES = window.SERVIDORES || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];

function hex(b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
function b64(b) { return btoa(String.fromCharCode.apply(null, new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function deB64(s) { return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); }
function nuevoId() { return hex(crypto.getRandomValues(new Uint8Array(8))); }
function guardar(k, v) { try { localStorage.setItem('karaoke2-' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function leer(k, d) { try { var v = JSON.parse(localStorage.getItem('karaoke2-' + k)); return v == null ? d : v; } catch (e) { return d; } }

var ALG = 'AES-GCM';
function importar(clave) { return crypto.subtle.importKey('raw', deB64(clave), ALG, false, ['encrypt', 'decrypt']); }
function cifrar(llave, bytes) {
  var iv = crypto.getRandomValues(new Uint8Array(12));
  return crypto.subtle.encrypt({ name: ALG, iv: iv }, llave, bytes).then(function (c) {
    var r = new Uint8Array(12 + c.byteLength); r.set(iv); r.set(new Uint8Array(c), 12); return r;
  });
}
function descifrar(llave, b) { return crypto.subtle.decrypt({ name: ALG, iv: b.slice(0, 12) }, llave, b.slice(12)); }
function acordar(privada, publica) { // clave común entre la tele y el mando
  return crypto.subtle.importKey('jwk', publica, { name: 'ECDH', namedCurve: 'P-256' }, false, []).then(function (p) {
    return crypto.subtle.deriveKey({ name: 'ECDH', public: p }, privada, { name: ALG, length: 128 }, false, ['encrypt', 'decrypt']);
  });
}

// canales: 'estado' y 'pedir' van cifrados; 'llave' es JSON con la clave envuelta para el mando.
function conectar(canales, llave, alRecibir, alCambiar, alFallar) {
  var clientes = SERVIDORES.map(function (url) {
    var c = mqtt.connect(url, { clientId: 'kn-' + nuevoId(), reconnectPeriod: 2500, connectTimeout: 10000, keepalive: 30 });
    c.on('connect', function () { canales.forEach(function (x) { c.subscribe(SALA + '/' + x, { qos: 1 }); }); avisar(); });
    c.on('close', avisar);
    c.on('error', function () {});
    c.on('message', function (t, m) {
      var canal = t.split('/').pop();
      if (canal === 'llave') { try { alRecibir(JSON.parse(m.toString()), canal); } catch (e) {} return; }
      Promise.resolve(llave()).then(function (k) {
        if (!k) return;
        return descifrar(k, new Uint8Array(m)).then(function (b) {
          var d = JSON.parse(new TextDecoder().decode(b));
          if (d && typeof d === 'object') alRecibir(d, canal);
        }, function () { if (alFallar) alFallar(canal); });
      }).catch(function (e) { console.error(e); });
    });
    return c;
  });
  function hay() { return clientes.some(function (c) { return c.connected; }); }
  function avisar() { if (alCambiar) alCambiar(hay()); }
  function publicar(canal, datos, retener) {
    clientes.forEach(function (c) { if (c.connected) c.publish(SALA + '/' + canal, datos, { qos: 1, retain: !!retener }); });
  }
  return {
    hay: hay,
    revivir: function () { clientes.forEach(function (c) { c.end(true, {}, function () { c.reconnect(); }); }); },
    claro: function (canal, d) { publicar(canal, JSON.stringify(d), true); },
    enviar: function (canal, d, retener) {
      return Promise.resolve(llave()).then(function (k) {
        if (k) return cifrar(k, new TextEncoder().encode(JSON.stringify(d))).then(function (b) { publicar(canal, mqtt.Buffer ? mqtt.Buffer.from(b) : b, retener); });
      });
    }
  };
}
function el(tag, clase, texto) {
  var e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto != null) e.textContent = texto;
  return e;
}
