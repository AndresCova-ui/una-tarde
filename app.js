(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Aviso a Andrés cuando responda: notificación push con ntfy (app gratuita "ntfy", suscrito a este tema)
  const AVISO = { servidor: 'https://ntfy.sh', tema: 'una-tarde-918504ffa9db39d44d' };
  const enPrueba = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.search.includes('prueba');

  const ORDEN = ['sobre', 'carta', 'lugar', 'plan', 'boleto'];
  let actual = 'sobre';

  // ---------- Cambio de paso ----------
  function ir(nombre) {
    const sale = $(`[data-paso="${actual}"]`);
    const entra = $(`[data-paso="${nombre}"]`);
    if (!entra || nombre === actual) return;
    const mostrar = () => {
      sale.hidden = true;
      sale.classList.remove('paso--sale', 'paso--entra');
      entra.hidden = false;
      entra.classList.add('paso--entra');
      actual = nombre;
      scrollTo(0, 0);
      revelarLineas(entra);
      pintarAvance();
      if (nombre === 'lugar') iniciarFotos();
    };
    if (quieto) return mostrar();
    sale.classList.add('paso--sale');
    setTimeout(mostrar, 420);
  }
  function revelarLineas(paso) {
    $$('[data-linea]', paso).forEach((l, i) => setTimeout(() => l.classList.add('visible'), quieto ? 0 : 350 + i * 520));
  }
  function pintarAvance() {
    const i = ORDEN.indexOf(actual);
    const avance = $('[data-avance]');
    avance.classList.toggle('avance--oculto', i < 0 || actual === 'sobre');
    $$('i', avance).forEach((p, j) => {
      p.classList.toggle('actual', j === i);
      p.classList.toggle('hecho', j < i);
    });
  }
  $$('[data-siguiente]').forEach((b) => b.addEventListener('click', () => ir(ORDEN[ORDEN.indexOf(actual) + 1])));

  // ---------- Sobre ----------
  const sobre = $('[data-abrir-sobre]');
  sobre.addEventListener('click', () => {
    if (sobre.classList.contains('sobre--abierto')) return;
    sobre.classList.add('sobre--abierto');
    $('.paso__pista').style.visibility = 'hidden';
    setTimeout(() => ir('carta'), quieto ? 0 : 1700);
  });

  // ---------- Fotos ----------
  let fotosListas = false;
  function iniciarFotos() {
    if (fotosListas) return;
    fotosListas = true;
    const pista = $('[data-pista]');
    const figuras = $$('figure', pista);
    const puntos = $('[data-puntos]');
    figuras.forEach((f, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `Ver foto ${i + 1}`);
      b.addEventListener('click', () => {
        pausar();
        mover(i);
        reanudar();
      });
      puntos.append(b);
    });
    const mover = (i) => pista.scrollTo({ left: figuras[i].offsetLeft - pista.offsetLeft, behavior: quieto ? 'auto' : 'smooth' });
    let indice = 0;
    const observador = new IntersectionObserver(
      (entradas) =>
        entradas.forEach((e) => {
          if (!e.isIntersecting) return;
          indice = figuras.indexOf(e.target);
          figuras.forEach((f, j) => f.classList.toggle('activa', j === indice));
          $$('button', puntos).forEach((b, j) => b.setAttribute('aria-current', String(j === indice)));
        }),
      { root: pista, threshold: 0.6 },
    );
    figuras.forEach((f) => observador.observe(f));
    // Avanza sola. Si ella toca las fotos (para deslizarlas o para bajar la página) se pausa
    // mientras tiene el dedo encima y retoma 5 s después de soltar, desde la foto en la que quedó.
    let reloj = null;
    let espera = null;
    const arrancar = () => {
      clearInterval(reloj);
      reloj = setInterval(() => actual === 'lugar' && !document.hidden && mover((indice + 1) % figuras.length), 3800);
    };
    function pausar() {
      clearInterval(reloj);
      clearTimeout(espera);
    }
    function reanudar() {
      clearTimeout(espera);
      espera = setTimeout(arrancar, 5000);
    }
    pista.addEventListener('pointerdown', pausar);
    pista.addEventListener('touchstart', pausar, { passive: true });
    ['pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach((ev) => pista.addEventListener(ev, reanudar, { passive: true }));
    arrancar();
  }

  // ---------- Respuesta ----------
  const yaAvisado = () => {
    try {
      return Boolean(localStorage.getItem('respuesta-cita'));
    } catch {
      return false;
    }
  };
  const guardar = (r) => {
    try {
      localStorage.setItem('respuesta-cita', r);
    } catch {}
  };
  async function avisar(respuesta) {
    const estado = $('[data-estado-aviso]');
    if (yaAvisado()) {
      if (estado) estado.textContent = 'Andrés ya tiene tu respuesta.';
      return;
    }
    const obvio = respuesta === 'obvio';
    const cuerpo = {
      topic: AVISO.tema,
      title: `${enPrueba ? '[Prueba] ' : ''}Desiree dijo que sí 💖`,
      message: obvio
        ? 'Eligió «¡Obvio sí! Ya quiero que sea sábado». Cita del sábado 5 en La Escondida; solo falta confirmarle la hora.'
        : 'Aceptó la cita del sábado 5 en La Escondida. Ahora solo falta confirmarle la hora.',
      tags: obvio ? ['heart', 'tada', 'evergreen_tree'] : ['heart', 'evergreen_tree'],
      priority: 5,
    };
    try {
      const r = await fetch(AVISO.servidor, { method: 'POST', body: JSON.stringify(cuerpo) });
      if (!r.ok) throw new Error(String(r.status));
      guardar(respuesta);
      if (estado) estado.textContent = 'Andrés ya tiene tu respuesta.';
    } catch {
      if (estado) estado.textContent = 'No pude avisarle a Andrés desde aquí; cuéntale tú por mensaje.';
    }
  }
  $$('[data-respuesta]').forEach((b) =>
    b.addEventListener('click', () => {
      const r = b.dataset.respuesta;
      if (r === 'obvio') {
        $('[data-ceja-final]').textContent = 'Dijiste que obvio sí';
        $('[data-bajada-final]').textContent = 'Yo también ya quiero que sea sábado. Te escribo para confirmarte la hora.';
      }
      lluvia();
      ir('si');
      avisar(r);
    }),
  );

  // Calendario: el botón despliega dos opciones. cita.ics es un archivo real (en iPhone, Safari lo abre
  // directo en "Agregar al calendario") y la otra abre Google Calendar con el evento ya lleno.
  // Evento de todo el día: la hora está por confirmar.
  const botonCal = $('[data-calendario]');
  const opcionesCal = $('[data-opciones-cal]');
  botonCal.addEventListener('click', () => {
    const abrir = opcionesCal.hidden;
    opcionesCal.hidden = !abrir;
    botonCal.setAttribute('aria-expanded', String(abrir));
  });

  // ---------- Luciérnagas de fondo ----------
  const luces = $('[data-luces]');
  const lc = luces.getContext('2d');
  let puntosLuz = [];
  function medir(c) {
    const r = devicePixelRatio || 1;
    c.width = innerWidth * r;
    c.height = innerHeight * r;
    c.getContext('2d').setTransform(r, 0, 0, r, 0, 0);
  }
  function crearLuces() {
    medir(luces);
    const n = Math.round(Math.min(46, (innerWidth * innerHeight) / 22000));
    puntosLuz = Array.from({ length: n }, () => ({
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      r: 1 + Math.random() * 2.2,
      v: 0.15 + Math.random() * 0.35,
      a: Math.random() * Math.PI * 2,
      f: 0.6 + Math.random() * 1.4,
    }));
  }
  // Paso de tiempo normalizado a 60 fps: misma velocidad en pantallas de 60, 120 o 165 Hz
  const ritmo = (t, antes) => Math.min(3, Math.max(0, (t - antes) / (1000 / 60)));
  let ultimoLuces = performance.now();
  function dibujarLuces(t) {
    const k = ritmo(t, ultimoLuces);
    ultimoLuces = t;
    lc.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of puntosLuz) {
      p.a += 0.004 * k;
      p.x += Math.cos(p.a) * p.v * 0.6 * k;
      p.y -= p.v * 0.35 * k;
      if (p.y < -10) {
        p.y = innerHeight + 10;
        p.x = Math.random() * innerWidth;
      }
      const brillo = 0.35 + 0.65 * Math.abs(Math.sin(t / 1000 * p.f + p.a));
      const g = lc.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 6);
      g.addColorStop(0, `rgba(255, 226, 150, ${0.9 * brillo})`);
      g.addColorStop(1, 'rgba(255, 226, 150, 0)');
      lc.fillStyle = g;
      lc.beginPath();
      lc.arc(p.x, p.y, p.r * 6, 0, Math.PI * 2);
      lc.fill();
    }
    if (!quieto) requestAnimationFrame(dibujarLuces);
  }
  crearLuces();
  addEventListener('resize', crearLuces);
  requestAnimationFrame(dibujarLuces);

  // ---------- Lluvia de pétalos y corazones (la sorpresa) ----------
  function lluvia() {
    const c = $('[data-confeti]');
    const x = c.getContext('2d');
    medir(c);
    const colores = ['#a33a4a', '#c4505f', '#f2d3d3', '#fbf3e6', '#c9a46a', '#e7a1ab'];
    const piezas = Array.from({ length: quieto ? 0 : 140 }, (_, i) => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 80,
      y: innerHeight * 0.55,
      vx: (Math.random() - 0.5) * 11,
      vy: -8 - Math.random() * 9,
      g: 0.16 + Math.random() * 0.08,
      giro: Math.random() * Math.PI,
      vg: (Math.random() - 0.5) * 0.2,
      t: 7 + Math.random() * 9,
      color: colores[i % colores.length],
      corazon: i % 4 === 0,
    }));
    const inicio = performance.now();
    let antes = inicio;
    const corazon = (cx, cy, s) => {
      x.beginPath();
      x.moveTo(cx, cy + s * 0.35);
      x.bezierCurveTo(cx - s, cy - s * 0.3, cx - s * 0.5, cy - s, cx, cy - s * 0.45);
      x.bezierCurveTo(cx + s * 0.5, cy - s, cx + s, cy - s * 0.3, cx, cy + s * 0.35);
      x.fill();
    };
    (function cuadro(t) {
      const k = ritmo(t, antes);
      antes = t;
      x.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of piezas) {
        p.vy += p.g * k;
        p.vx *= Math.pow(0.99, k);
        p.vy = Math.min(p.vy, 3.2);
        p.x += (p.vx + Math.sin((t - inicio) / 400 + p.giro) * 0.6) * k;
        p.y += p.vy * k;
        p.giro += p.vg * k;
        x.fillStyle = p.color;
        x.save();
        x.translate(p.x, p.y);
        x.rotate(p.giro);
        if (p.corazon) corazon(0, 0, p.t);
        else {
          x.beginPath();
          x.ellipse(0, 0, p.t * 0.5, p.t * 0.85, 0, 0, Math.PI * 2);
          x.fill();
        }
        x.restore();
      }
      if (t - inicio < 7000) requestAnimationFrame(cuadro);
      else x.clearRect(0, 0, innerWidth, innerHeight);
    })(inicio);
  }

  pintarAvance();
})();
