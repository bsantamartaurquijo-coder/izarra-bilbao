/* IZARRA · Erlea Studio
   1. Iconos de puntos (como si los dibujaran drones)
   2. Animación del enjambre en el hero
   3. Votación (prototipo con localStorage)
   4. Aviso de vídeo si aún no está subido */

(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------
     1. ICONOS DE PUNTOS
     Cada icono es una lista de trazos. El código recorre cada trazo y
     pone un punto cada "paso" unidades. Así parecen dibujados por drones.
     --------------------------------------------------------------- */

  var ICONOS = {
    camello: [
      { d: 'M20 50 C24 32 40 26 46 39 C51 28 63 27 68 41 L73 41 C77 35 79 27 83 22 L92 23 L92 29 L86 31 C84 41 81 50 76 55 L74 58 L74 82 M69 82 L69 60 L40 60 L39 82 M34 82 L32 58 C25 57 20 55 20 50 Z', paso: 5.2 },
      { d: 'M20 51 L15 63', paso: 5 },
      { d: 'M49 20 L61 20 L61 32 L49 32 Z', paso: 4.8 }
    ],
    gabarra: [
      { d: 'M8 62 L92 62 L81 77 L19 77 Z', paso: 5, color: 'rojo' },
      { d: 'M50 62 L50 18', paso: 5, color: 'blanco' },
      { d: 'M50 16 L84 28 L50 40', paso: 5, color: 'rojo' },
      { d: 'M55 28 L72 28', paso: 5.5, color: 'blanco' },
      { d: 'M10 88 C18 84 24 84 30 88 C36 92 42 92 50 88 C58 84 64 84 70 88 C76 92 82 92 90 88', paso: 5.5, color: 'azul' }
    ],
    corazon: [
      { d: 'M50 84 C20 64 8 44 22 29 C32 19 46 22 50 35 C54 22 68 19 78 29 C92 44 80 64 50 84 Z', paso: 5.2, color: 'rojo' }
    ],
    reloj: [
      { d: 'M50 12 A38 38 0 1 1 49.9 12 Z', paso: 7.5 },
      { d: 'M50 50 L50 26 M50 50 L67 60', paso: 6 }
    ],
    vista: [
      { d: 'M8 50 C24 26 76 26 92 50 C76 74 24 74 8 50 Z', paso: 7 },
      { d: 'M50 38 A12 12 0 1 1 49.9 38 Z', paso: 6 }
    ],
    lluvia: [
      { d: 'M24 58 C10 58 10 38 26 38 C28 24 48 18 56 32 C66 24 84 30 80 44 C92 46 90 58 78 58 Z', paso: 7 },
      { d: 'M32 68 L28 80 M52 68 L48 80 M72 68 L68 80', paso: 6, color: 'azul' }
    ],
    movil: [
      { d: 'M32 10 L68 10 Q74 10 74 16 L74 84 Q74 90 68 90 L32 90 Q26 90 26 84 L26 16 Q26 10 32 10 Z', paso: 7.2 },
      { d: 'M44 80 L56 80', paso: 6 }
    ]
  };

  function dibujarIcono(svg) {
    var trazos = ICONOS[svg.getAttribute('data-icono')];
    if (!trazos) return;
    var radio = svg.classList.contains('consejo__icono') ? 3 : 2.4;

    trazos.forEach(function (t) {
      var path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', t.d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', 'none');
      svg.appendChild(path);

      var largo = path.getTotalLength();
      var n = Math.max(2, Math.round(largo / t.paso));
      var frag = document.createDocumentFragment();
      for (var i = 0; i <= n; i++) {
        var p = path.getPointAtLength((largo * i) / n);
        var c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('cx', p.x.toFixed(2));
        c.setAttribute('cy', p.y.toFixed(2));
        c.setAttribute('r', radio);
        c.setAttribute('class', 'icono-punto' + (t.color ? ' icono-punto--' + t.color : ''));
        frag.appendChild(c);
      }
      svg.removeChild(path);
      svg.appendChild(frag);
    });
  }

  try {
    Array.prototype.forEach.call(document.querySelectorAll('svg[data-icono]'), dibujarIcono);
  } catch (e) { /* si algo falla, la web sigue funcionando sin iconos */ }

  /* ---------------------------------------------------------------
     2. ENJAMBRE DEL HERO
     ~150 puntos dorados que se juntan en una estrella de 5 puntas
     con estela hacia la izquierda.
     --------------------------------------------------------------- */

  function iniciarEnjambre() {
    var canvas = document.getElementById('enjambre');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var N_ESTRELLA = 105;
    var N_ESTELA = 45;
    var DURACION = 2500;
    var drones = [];
    var ancho = 0, alto = 0, dpr = 1;
    var sprite = null;
    var visible = true;
    var animando = false;
    var inicio = 0;
    var frame = 0;

    // Halo pre-dibujado una sola vez: mucho más barato que shadowBlur en cada punto
    function crearSprite() {
      var s = document.createElement('canvas');
      var tam = Math.round(28 * dpr);
      s.width = s.height = tam;
      var g = s.getContext('2d');
      var r = tam / 2;
      var grad = g.createRadialGradient(r, r, 0, r, r, r);
      grad.addColorStop(0, 'rgba(255, 244, 214, 1)');
      grad.addColorStop(0.12, 'rgba(255, 214, 128, 0.95)');
      grad.addColorStop(0.3, 'rgba(255, 200, 97, 0.35)');
      grad.addColorStop(1, 'rgba(255, 200, 97, 0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, tam, tam);
      sprite = s;
    }

    // Puntos repartidos a lo largo del contorno de una estrella de 5 puntas
    function puntosEstrella(cx, cy, R, n) {
      var r = R * 0.42;
      var vertices = [];
      for (var i = 0; i < 10; i++) {
        var ang = -Math.PI / 2 + (i * Math.PI) / 5;
        var rad = i % 2 === 0 ? R : r;
        vertices.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad]);
      }
      var lados = [], total = 0;
      for (var j = 0; j < 10; j++) {
        var a = vertices[j], b = vertices[(j + 1) % 10];
        var l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        lados.push([a, b, l]);
        total += l;
      }
      var out = [], paso = total / n, acum = 0, k = 0, recorrido = 0;
      for (var m = 0; m < n; m++) {
        var objetivo = m * paso;
        while (k < lados.length - 1 && recorrido + lados[k][2] < objetivo) { recorrido += lados[k][2]; k++; }
        var t = (objetivo - recorrido) / lados[k][2];
        out.push([
          lados[k][0][0] + (lados[k][1][0] - lados[k][0][0]) * t,
          lados[k][0][1] + (lados[k][1][1] - lados[k][0][1]) * t
        ]);
      }
      return out;
    }

    // Estela: tres hilos curvos que salen hacia la izquierda y se apagan
    function puntosEstela(cx, cy, R, n) {
      var out = [];
      var hilos = [-0.16, 0.04, 0.24];
      for (var i = 0; i < n; i++) {
        var h = hilos[i % 3];
        var t = (Math.floor(i / 3) + 1) / Math.ceil(n / 3);
        var x = cx - R * 0.55 - t * R * 2.6;
        var y = cy + R * h + t * t * R * 0.55 + (Math.random() - 0.5) * R * 0.06;
        out.push([x, y, 1 - t * 0.82]);
      }
      return out;
    }

    function calcularObjetivos() {
      var R = Math.min(ancho * 0.24, alto * 0.17, 210);
      var cx = ancho * (ancho < 700 ? 0.6 : 0.56);
      var cy = alto * (ancho < 700 ? 0.27 : 0.3);
      var est = puntosEstrella(cx, cy, R, N_ESTRELLA);
      var ste = puntosEstela(cx, cy, R, N_ESTELA);
      var todos = est.map(function (p) { return [p[0], p[1], 1]; }).concat(ste);
      for (var i = 0; i < todos.length; i++) {
        var d = drones[i];
        if (!d) {
          d = drones[i] = {
            sx: Math.random() * ancho,
            sy: Math.random() * alto,
            fase: Math.random() * Math.PI * 2,
            vel: 0.6 + Math.random() * 0.9,
            retraso: Math.random() * 0.25,
            tam: 1.5 + Math.random()
          };
        }
        d.tx = todos[i][0];
        d.ty = todos[i][1];
        d.brillo = todos[i][2];
      }
    }

    function ajustarTamano() {
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      var rect = canvas.getBoundingClientRect();
      ancho = Math.max(1, rect.width);
      alto = Math.max(1, rect.height);
      canvas.width = Math.round(ancho * dpr);
      canvas.height = Math.round(alto * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      crearSprite();
      calcularObjetivos();
    }

    function suavizar(t) { return 1 - Math.pow(1 - t, 3); }

    function pintar(ahora, estatico) {
      ctx.clearRect(0, 0, ancho, alto);
      var seg = ahora / 1000;
      var progreso = estatico ? 1 : Math.min(1, (ahora - inicio) / DURACION);
      for (var i = 0; i < drones.length; i++) {
        var d = drones[i];
        var x, y, alfa;
        if (estatico) {
          x = d.tx; y = d.ty; alfa = d.brillo;
        } else {
          var local = Math.min(1, Math.max(0, (progreso - d.retraso) / (1 - d.retraso)));
          var e = suavizar(local);
          var ox = Math.sin(seg * d.vel + d.fase) * 1.5;
          var oy = Math.cos(seg * d.vel * 0.8 + d.fase) * 1.5;
          x = d.sx + (d.tx - d.sx) * e + ox * e;
          y = d.sy + (d.ty - d.sy) * e + oy * e;
          var parpadeo = 0.78 + 0.22 * Math.sin(seg * (1.4 + d.vel) + d.fase * 3);
          alfa = (0.45 + 0.55 * e) * d.brillo * parpadeo;
        }
        var s = d.tam * 6 * (0.75 + 0.25 * d.brillo);
        ctx.globalAlpha = Math.max(0, Math.min(1, alfa));
        ctx.drawImage(sprite, x - s / 2, y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    }

    function bucle(ahora) {
      if (!animando) return;
      if (!inicio) inicio = ahora;
      pintar(ahora, false);
      frame = window.requestAnimationFrame(bucle);
    }

    function arrancar() {
      if (animando || reduceMotion || !visible || document.hidden) return;
      animando = true;
      frame = window.requestAnimationFrame(bucle);
    }

    function parar() {
      animando = false;
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
    }

    ajustarTamano();

    if (reduceMotion) {
      pintar(0, true);
    } else {
      arrancar();
    }

    var timer = null;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var anteriorAncho = ancho;
        ajustarTamano();
        if (reduceMotion || !animando) pintar(performance.now(), reduceMotion);
        // En móvil la barra del navegador cambia la altura al hacer scroll: no reiniciamos.
        if (Math.abs(anteriorAncho - ancho) > 1 && !reduceMotion) { /* objetivos ya recalculados */ }
      }, 150);
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entradas) {
        visible = entradas[0].isIntersecting;
        if (visible) arrancar(); else parar();
      }).observe(canvas);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) parar(); else arrancar();
    });
  }

  try { iniciarEnjambre(); } catch (e) { /* sin animación, el resto sigue */ }

  /* ---------------------------------------------------------------
     3. VOTACIÓN
     Web estática: los recuentos base son fijos y el voto se guarda
     solo en este navegador. Es un prototipo de demostración.
     --------------------------------------------------------------- */

  var CLAVE = 'izarra_voto';
  var BASE = { camello: 1243, gabarra: 1388, corazon: 702 };
  var NOMBRES = { camello: 'Camello', gabarra: 'Gabarra', corazon: 'Corazón' };
  var ORDEN = ['camello', 'gabarra', 'corazon'];
  var MENSAJE = '¡Voto registrado! Mira al cielo el 5 de enero a las 20:00.';

  var tarjetas = document.querySelectorAll('.opcion');
  var panel = document.getElementById('resultados-panel');
  var msg = document.getElementById('resultados-msg');
  var lista = document.getElementById('barras');
  var botonCambiar = document.getElementById('cambiar-voto');

  function leerVoto() {
    try {
      var v = window.localStorage.getItem(CLAVE);
      return BASE.hasOwnProperty(v) ? v : null;
    } catch (e) { return null; }
  }

  function guardarVoto(v) {
    try { window.localStorage.setItem(CLAVE, v); } catch (e) { /* modo privado: vale solo para esta visita */ }
  }

  function borrarVoto() {
    try { window.localStorage.removeItem(CLAVE); } catch (e) { /* nada */ }
  }

  function formatoPct(n) {
    var txt;
    try {
      txt = n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    } catch (e) {
      txt = n.toFixed(1).replace('.', ',');
    }
    return txt + ' %';
  }

  function marcarTarjetas(elegida) {
    Array.prototype.forEach.call(tarjetas, function (t) {
      var esta = t.getAttribute('data-opcion') === elegida;
      t.setAttribute('aria-pressed', esta ? 'true' : 'false');
      t.disabled = !!elegida;
    });
  }

  function mostrarResultados(elegida, animar) {
    var votos = {}, total = 0;
    ORDEN.forEach(function (k) {
      votos[k] = BASE[k] + (k === elegida ? 1 : 0);
      total += votos[k];
    });

    lista.innerHTML = '';
    var rellenos = [];
    ORDEN.forEach(function (k) {
      var pct = (votos[k] / total) * 100;
      var li = document.createElement('li');
      li.className = 'barra' + (k === elegida ? ' barra--mia' : '');
      li.innerHTML =
        '<div class="barra__cab"><span class="barra__nombre"></span><span class="barra__pct"></span></div>' +
        '<div class="barra__pista"><div class="barra__relleno"></div></div>';
      li.querySelector('.barra__nombre').textContent = NOMBRES[k] + (k === elegida ? ' · tu voto' : '');
      li.querySelector('.barra__pct').textContent = formatoPct(pct);
      lista.appendChild(li);
      rellenos.push([li.querySelector('.barra__relleno'), pct]);
    });

    msg.textContent = MENSAJE;
    panel.hidden = false;

    function aplicar() {
      rellenos.forEach(function (r) { r[0].style.width = r[1].toFixed(2) + '%'; });
    }

    if (animar && !reduceMotion) {
      // Doble frame: el navegador pinta primero al 0 % y luego anima hasta el valor
      window.requestAnimationFrame(function () { window.requestAnimationFrame(aplicar); });
    } else {
      rellenos.forEach(function (r) { r[0].style.transition = 'none'; });
      aplicar();
    }
  }

  function votar(opcion) {
    if (!BASE.hasOwnProperty(opcion) || leerVotoActual()) return;
    votoActual = opcion;
    guardarVoto(opcion);
    marcarTarjetas(opcion);
    mostrarResultados(opcion, true);
  }

  // El voto vive también en memoria, por si localStorage no funciona
  var votoActual = null;
  function leerVotoActual() { return votoActual; }

  function cambiarVoto() {
    votoActual = null;
    borrarVoto();
    marcarTarjetas(null);
    panel.hidden = true;
    lista.innerHTML = '';
    msg.textContent = '';
    if (tarjetas[0]) tarjetas[0].focus();
  }

  if (tarjetas.length && panel && lista && msg) {
    Array.prototype.forEach.call(tarjetas, function (t) {
      t.addEventListener('click', function () { votar(t.getAttribute('data-opcion')); });
    });
    if (botonCambiar) botonCambiar.addEventListener('click', cambiarVoto);

    var guardado = leerVoto();
    if (guardado) {
      votoActual = guardado;
      marcarTarjetas(guardado);
      mostrarResultados(guardado, false);
    }
  }

  /* ---------------------------------------------------------------
     4. VÍDEO
     Si el póster o el vídeo no están todavía en assets/, se muestra
     el aviso "Vídeo próximamente". Cuando copies los archivos,
     el aviso desaparece solo.
     --------------------------------------------------------------- */

  var video = document.getElementById('video-show');
  var aviso = document.getElementById('video-aviso');

  if (video && aviso) {
    var mostrarAviso = function () {
      aviso.hidden = false;
      video.setAttribute('tabindex', '-1');
      video.removeAttribute('controls');
    };
    video.addEventListener('error', mostrarAviso);
    var prueba = new Image();
    prueba.onerror = mostrarAviso;
    prueba.src = video.getAttribute('poster');
  }
})();
