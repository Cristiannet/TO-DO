(() => {
  const LIMITE = 4;
  const TITULO_PAGINA = document.title;

  const $ = (s) => document.querySelector(s);

  const guardar = (clave, valor) => {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
    } catch (e) {}
  };

  const leer = (clave, porDefecto) => {
    try {
      return JSON.parse(localStorage.getItem(clave)) ?? porDefecto;
    } catch (e) {
      return porDefecto;
    }
  };

  const dosDigitos = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
  const formatear = (fecha, opciones) => new Date(`${fecha}T00:00`).toLocaleDateString('es-CO', opciones);
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const hoy = new Date();

  class TaskManager {
    constructor(clave) {
      this.clave = clave;
      this.tasks = leer(clave, null);
      if (!this.tasks) {
        this.tasks = [
          { id: 1, titulo: 'Terminar el taller', desc: 'Entregar antes de la noche', fecha: iso(hoy), hecha: false },
          { id: 2, titulo: 'Estudiar JavaScript', desc: 'Repasar eventos y storage', fecha: iso(hoy), hecha: true },
        ];
        this.save();
      }
    }

    save() {
      guardar(this.clave, this.tasks);
    }

    addTask(tarea) {
      this.tasks.push(tarea);
      this.save();
    }

    toggleTask(taskId) {
      const tarea = this.tasks.find((t) => t.id === taskId);
      if (!tarea) return;
      tarea.hecha = !tarea.hecha;
      this.save();
    }

    deleteTask(taskId) {
      this.tasks = this.tasks.filter((t) => t.id !== taskId);
      this.save();
    }
  }

  const manager = new TaskManager('tareas');
  let diaSel = null;
  let verTodas = false;
  let mes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

  if (leer('tema', 'oscuro') === 'claro') document.body.classList.add('claro');

  $('#tema').addEventListener('click', () => {
    const claro = document.body.classList.toggle('claro');
    guardar('tema', claro ? 'claro' : 'oscuro');
  });

  $('#fechaHoy').textContent = hoy.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const plantillaTarea = (t) => `
    <div class="col-md-6 anim">
      <article class="tarjeta ${t.hecha ? 'hecha' : ''}" data-id="${t.id}" tabindex="0" role="button" aria-pressed="${t.hecha}">
        <span class="badge-b">${t.hecha ? 'Completada' : 'Pendiente'}</span>
        <h3>${esc(t.titulo)}</h3>
        ${t.desc ? `<p>${esc(t.desc)}</p>` : ''}
        <div class="acciones">
          <span class="fecha">${formatear(t.fecha, { day: 'numeric', month: 'short' })}</span>
          <button type="button" class="borrar" data-borrar="${t.id}" aria-label="Eliminar tarea: ${esc(t.titulo)}">Eliminar</button>
        </div>
      </article>
    </div>`;

  function pintarTareas() {
    const tareas = manager.tasks;
    const lista = diaSel ? tareas.filter((t) => t.fecha === diaSel) : tareas;
    const ordenadas = [...lista].sort((a, b) => a.hecha - b.hecha || a.fecha.localeCompare(b.fecha));
    const visibles = verTodas ? ordenadas : ordenadas.slice(0, LIMITE);
    const completadas = tareas.filter((t) => t.hecha).length;

    $('#listaTitulo').textContent = diaSel
      ? `Tareas del ${formatear(diaSel, { day: 'numeric', month: 'long' })}`
      : 'Tareas';

    $('#listaTareas').innerHTML = visibles.length
      ? visibles.map(plantillaTarea).join('')
      : '<div class="col-12"><div class="vacio">No hay tareas aquí. ¡Crea una nueva!</div></div>';

    $('#verMas').hidden = ordenadas.length <= LIMITE;
    $('#verMas').textContent = verTodas ? 'Ver menos' : `Ver más (${ordenadas.length - LIMITE})`;
    $('#nComp').textContent = completadas;
    $('#nPend').textContent = tareas.length - completadas;
    $('#quitarFiltro').hidden = !diaSel;

    pintarCalendario();
  }

  function alternar(id) {
    manager.toggleTask(id);
    pintarTareas();
  }

  $('#listaTareas').addEventListener('click', (e) => {
    const botonBorrar = e.target.closest('[data-borrar]');
    if (botonBorrar) {
      manager.deleteTask(Number(botonBorrar.dataset.borrar));
      pintarTareas();
      return;
    }

    const tarjeta = e.target.closest('.tarjeta');
    if (tarjeta) alternar(Number(tarjeta.dataset.id));
  });

  $('#listaTareas').addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('tarjeta')) {
      e.preventDefault();
      alternar(Number(e.target.dataset.id));
    }
  });

  $('#verMas').addEventListener('click', () => {
    verTodas = !verTodas;
    pintarTareas();
  });

  const modal = $('#modalTarea');

  modal.addEventListener('show.bs.modal', () => {
    const fecha = $('#tFecha');
    fecha.min = iso(new Date());
    if (fecha.value < fecha.min) fecha.value = fecha.min;
  });

  modal.addEventListener('shown.bs.modal', () => $('#tTitulo').focus());

  $('#formTarea').addEventListener('submit', (e) => {
    e.preventDefault();
    const titulo = $('#tTitulo').value.trim();
    if (!titulo) return;

    manager.addTask({ id: Date.now(), titulo, desc: $('#tDesc').value.trim(), fecha: $('#tFecha').value, hecha: false });
    e.target.reset();
    bootstrap.Modal.getInstance(modal).hide();
    pintarTareas();
  });

  function pintarCalendario() {
    const anio = mes.getFullYear();
    const numeroMes = mes.getMonth();
    const vaciosIniciales = (mes.getDay() + 6) % 7;
    const totalDias = new Date(anio, numeroMes + 1, 0).getDate();
    const conTarea = new Set(manager.tasks.map((t) => t.fecha));

    let html = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<div class="dow">${d}</div>`).join('');
    html += '<div></div>'.repeat(vaciosIniciales);

    for (let dia = 1; dia <= totalDias; dia++) {
      const fecha = iso(new Date(anio, numeroMes, dia));
      const clases = [
        fecha === iso(hoy) ? 'hoy' : '',
        fecha === diaSel ? 'sel' : '',
        conTarea.has(fecha) ? 'tiene' : '',
      ].join(' ');
      html += `<button class="${clases}" data-f="${fecha}" aria-label="${fecha}">${dia}</button>`;
    }

    $('#mesTitulo').textContent = mes.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
    $('#calendario').innerHTML = html;
  }

  function cambiarMes(pasos) {
    mes = new Date(mes.getFullYear(), mes.getMonth() + pasos, 1);
    pintarCalendario();
  }

  $('#mesAnt').addEventListener('click', () => cambiarMes(-1));
  $('#mesSig').addEventListener('click', () => cambiarMes(1));

  $('#calendario').addEventListener('click', (e) => {
    const boton = e.target.closest('[data-f]');
    if (!boton) return;

    diaSel = diaSel === boton.dataset.f ? null : boton.dataset.f;
    verTodas = false;
    pintarTareas();
  });

  $('#quitarFiltro').addEventListener('click', () => {
    diaSel = null;
    pintarTareas();
  });

  const clavePomodoros = `pomos_${iso(hoy)}`;
  let pomodoros = leer(clavePomodoros, 0);
  let modo = 25;
  let segundos = modo * 60;
  let cronometro = null;
  let audio = null;

  function pintarReloj() {
    const tiempo = `${dosDigitos(Math.floor(segundos / 60))}:${dosDigitos(segundos % 60)}`;
    $('#reloj').textContent = tiempo;
    document.title = cronometro ? `${tiempo} · TO DO` : TITULO_PAGINA;
  }

  function parar() {
    clearInterval(cronometro);
    cronometro = null;
    $('#pomoInicio').textContent = 'Iniciar';
  }

  function reiniciar() {
    parar();
    segundos = modo * 60;
    pintarReloj();
  }

  function prepararAudio() {
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
    } catch (e) {}
  }

  function sonar() {
    if (!audio) return;
    const oscilador = audio.createOscillator();
    const volumen = audio.createGain();
    oscilador.frequency.value = 880;
    volumen.gain.value = 0.2;
    oscilador.connect(volumen).connect(audio.destination);
    oscilador.start();
    oscilador.stop(audio.currentTime + 0.8);
  }

  function terminar() {
    reiniciar();
    if (modo === 25) {
      pomodoros++;
      guardar(clavePomodoros, pomodoros);
      $('#pomoCont').textContent = pomodoros;
    }
    sonar();
    alert(modo === 25 ? '¡Pomodoro terminado! Toma un descanso.' : 'Descanso terminado. ¡A trabajar!');
  }

  function avanzar() {
    segundos--;
    pintarReloj();
    if (segundos <= 0) terminar();
  }

  $('#pomoCont').textContent = pomodoros;

  $('#pomoInicio').addEventListener('click', () => {
    if (cronometro) {
      parar();
      pintarReloj();
      return;
    }

    prepararAudio();
    $('#pomoInicio').textContent = 'Pausar';
    cronometro = setInterval(avanzar, 1000);
  });

  $('#pomoReset').addEventListener('click', reiniciar);

  const pildoras = document.querySelectorAll('.pill');
  pildoras.forEach((pildora) => pildora.addEventListener('click', () => {
    pildoras.forEach((p) => p.classList.remove('activo'));
    pildora.classList.add('activo');
    modo = Number(pildora.dataset.min);
    reiniciar();
  }));

  $('#spotifyBtn').addEventListener('click', () => {
    const contenedor = $('#spotifyWrap');
    const reproductor = contenedor.querySelector('iframe');
    const abrir = contenedor.hidden;

    reproductor.src = abrir ? reproductor.dataset.src : '';
    contenedor.hidden = !abrir;
    $('#spotifyBtn').textContent = abrir ? 'Ocultar Spotify ■' : 'Reproducir Spotify ▶';
  });

  pintarTareas();
})();
