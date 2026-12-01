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

  // ---------- Fotos, estilo historias ----------
  // En la tarjeta avanzan solas con barritas de progreso; con el dedo encima se pausan y al soltar siguen.
  // Un toque abre la foto completa a pantalla entera, con el mismo comportamiento: tocar a la izquierda
  // regresa, a la derecha avanza, y deslizar hacia abajo cierra.
  const DURACION_TARJETA = 4500;
  const DURACION_VISOR = 5000;

  // Temporizador que se pausa y sigue sin perder lo que ya avanzó
  function temporizador(duracion, alProgreso, alTerminar) {
    let acumulado = 0;
    let desde = 0;
    let corriendo = false;
    let id = 0;
    const cuadro = (t) => {
      const p = Math.min(1, Math.max(0, (acumulado + t - desde) / duracion));
      alProgreso(p);
      if (p < 1) {
        id = requestAnimationFrame(cuadro);
        return;
      }
      corriendo = false;
      acumulado = 0;
      alTerminar();
    };
    return {
      reiniciar() {
        cancelAnimationFrame(id);
        corriendo = false;
        acumulado = 0;
        alProgreso(0);
      },
      seguir() {
        if (corriendo) return;
        corriendo = true;
        desde = performance.now();
        id = requestAnimationFrame(cuadro);
      },
      pausar() {
        if (!corriendo) return;
        cancelAnimationFrame(id);
        acumulado += performance.now() - desde;
        corriendo = false;
      },
    };
  }

  function crearBarras(contenedor, total) {
    contenedor.innerHTML = '<i><b></b></i>'.repeat(total);
    const rellenos = $$('b', contenedor);
    return (indice, p) => rellenos.forEach((b, j) => (b.style.transform = `scaleX(${j < indice ? 1 : j === indice ? p : 0})`));
  }

  // Distingue un toque corto, dejar el dedo encima y deslizar (dedo o mouse)
  function gestos(el, { alBajar, alSoltar, alTocar, alDeslizar }) {
    let x0 = 0;
    let y0 = 0;
    let t0 = 0;
    let dx = 0;
    let dy = 0;
    let movido = false;
    let conMouse = false;
    const empezar = (x, y) => {
      x0 = x;
      y0 = y;
      t0 = performance.now();
      dx = dy = 0;
      movido = false;
      alBajar();
    };
    const seguirDedo = (x, y) => {
      dx = x - x0;
      dy = y - y0;
      if (Math.hypot(dx, dy) > 10) movido = true;
    };
    const terminar = (x) => {
      if (!movido && performance.now() - t0 < 300) alTocar(x);
      else if (!(movido && alDeslizar && alDeslizar(dx, dy))) alSoltar();
    };
    el.addEventListener('touchstart', (e) => empezar(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    el.addEventListener('touchmove', (e) => seguirDedo(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    el.addEventListener(
      'touchend',
      (e) => {
        if (!movido && e.cancelable) e.preventDefault(); // sin clic fantasma ni menú de "guardar imagen"
        terminar(e.changedTouches[0].clientX);
      },
      { passive: false },
    );
    el.addEventListener('touchcancel', () => alSoltar(), { passive: true });
    el.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      conMouse = true;
      empezar(e.clientX, e.clientY);
    });
    addEventListener('mousemove', (e) => conMouse && seguirDedo(e.clientX, e.clientY));
    addEventListener('mouseup', (e) => {
      if (!conMouse) return;
      conMouse = false;
      terminar(e.clientX);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      alTocar(null);
    });
  }

  // Tarjeta
  const visor = $('[data-visor]');
  let carrusel = null;
  let fotosListas = false;
  function iniciarFotos() {
    if (fotosListas) return;
    fotosListas = true;
    const pista = $('[data-pista]');
    const figuras = $$('figure', pista);
    const pintar = crearBarras($('[data-barras]'), figuras.length);
    let indice = -1;
    let dedo = false;
    const mover = (i) => pista.scrollTo({ left: figuras[i].offsetLeft - pista.offsetLeft, behavior: quieto ? 'auto' : 'smooth' });
    const reloj = temporizador(DURACION_TARJETA, (p) => pintar(indice, p), () => mover((indice + 1) % figuras.length));
    const seguir = () => actual === 'lugar' && !dedo && !visor.open && reloj.seguir();
    const observador = new IntersectionObserver(
      (entradas) =>
        entradas.forEach((e) => {
          const nuevo = figuras.indexOf(e.target);
          if (!e.isIntersecting || nuevo === indice) return;
          indice = nuevo;
          figuras.forEach((f, j) => f.classList.toggle('activa', j === indice));
          reloj.reiniciar();
          seguir();
        }),
      { root: pista, threshold: 0.6 },
    );
    figuras.forEach((f) => {
      observador.observe(f);
      f.tabIndex = 0;
      f.setAttribute('role', 'button');
      f.setAttribute('aria-label', `Ver completa: ${$('figcaption', f).textContent}`);
    });
    gestos(pista, {
      alBajar: () => {
        dedo = true;
        reloj.pausar();
      },
      alSoltar: () => {
        dedo = false;
        seguir();
      },
      alTocar: () => {
        dedo = false;
        abrirVisor(Math.max(0, indice));
      },
    });
    carrusel = { pausar: () => reloj.pausar(), ir: (i) => (i === indice ? seguir() : mover(i)) };
  }

  // Vista completa
  const visorFoto = $('[data-visor-foto]');
  const visorFondo = $('[data-visor-fondo]');
  const visorPie = $('[data-visor-pie]');
  let fotosVisor = null;
  let relojVisor = null;
  let iv = 0;
  function mostrarEnVisor(i) {
    iv = i;
    const f = fotosVisor[i];
    visorFoto.src = visorFondo.src = f.src;
    visorFoto.alt = f.alt;
    visorPie.textContent = f.pie;
    if (fotosVisor[i + 1]) new Image().src = fotosVisor[i + 1].src;
    relojVisor.reiniciar();
    relojVisor.seguir();
  }
  const siguienteEnVisor = () => (iv < fotosVisor.length - 1 ? mostrarEnVisor(iv + 1) : cerrarVisor());
  const anteriorEnVisor = () => mostrarEnVisor(Math.max(0, iv - 1));
  function abrirVisor(i) {
    if (!fotosVisor) {
      fotosVisor = $$('[data-pista] figure').map((f) => ({ src: $('img', f).getAttribute('src'), alt: $('img', f).alt, pie: $('figcaption', f).textContent }));
      const pintar = crearBarras($('[data-visor-barras]'), fotosVisor.length);
      relojVisor = temporizador(DURACION_VISOR, (p) => pintar(iv, p), siguienteEnVisor);
    }
    carrusel?.pausar();
    document.documentElement.classList.add('visor-abierto');
    if (visor.showModal) visor.showModal();
    else visor.setAttribute('open', '');
    mostrarEnVisor(i);
  }
  function cerrarVisor() {
    relojVisor.pausar();
    visor.classList.remove('visor--pausa');
    if (visor.close) visor.close();
    else {
      visor.removeAttribute('open');
      visor.dispatchEvent(new Event('close'));
    }
  }
  // Al cerrar (botón, gesto o tecla Esc) la tarjeta sigue desde la foto que estaba viendo
  visor.addEventListener('close', () => {
    relojVisor?.pausar();
    document.documentElement.classList.remove('visor-abierto');
    carrusel?.ir(iv);
  });
  $('[data-visor-cerrar]').addEventListener('click', cerrarVisor);
  gestos($('[data-visor-toque]'), {
    alBajar: () => {
      relojVisor.pausar();
      visor.classList.add('visor--pausa');
    },
    alSoltar: () => {
      visor.classList.remove('visor--pausa');
      relojVisor.seguir();
    },
    alTocar: (x) => {
      visor.classList.remove('visor--pausa');
      if (x !== null && x < innerWidth * 0.3) anteriorEnVisor();
      else siguienteEnVisor();
    },
    alDeslizar: (dx, dy) => {
      visor.classList.remove('visor--pausa');
      if (dy > 80 && dy > Math.abs(dx)) {
        cerrarVisor();
        return true;
      }
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) siguienteEnVisor();
        else anteriorEnVisor();
        return true;
      }
      return false;
    },
  });
  addEventListener('keydown', (e) => {
    if (!visor.open) return;
    if (e.key === 'ArrowRight') siguienteEnVisor();
    if (e.key === 'ArrowLeft') anteriorEnVisor();
  });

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
        ? 'Eligió «¡Obvio sí!». Cita del sábado 5 en La Escondida; solo falta confirmarle la hora.'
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
      if (r === 'obvio') $('[data-ceja-final]').textContent = 'Dijiste que obvio sí';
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
