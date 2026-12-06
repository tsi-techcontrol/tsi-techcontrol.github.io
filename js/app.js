/* Navegación y arranque. */
(function () {
  const { ui, vistas } = window.TSI;
  const MENU = [['inicio', 'Inicio'], ['ordenes', 'Órdenes'], ['equipos', 'Equipos'], ['clientes', 'Clientes'], ['consultas', 'Consultas'], ['gastos', 'Gastos'], ['inventario', 'Inventario'], ['servicios', 'Servicios'], ['garantias', 'Garantías'], ['estadisticas', 'Estadística'], ['ajustes', 'Ajustes']];
  const MOVIL = [['inicio', 'Inicio'], ['ordenes', 'Órdenes'], ['recibir', 'Recibir'], ['clientes', 'Clientes'], ['ajustes', 'Más']];
  const GRUPO = { orden: 'ordenes', cliente: 'clientes' };

  document.querySelector('#menu').innerHTML = MENU.map(([r, n]) => `<a href="#/${r}" data-r="${r}">${ui.icono(r)}<span>${n}</span></a>`).join('');
  document.querySelector('#barra').innerHTML = MOVIL.map(([r, n]) => (r === 'recibir'
    ? `<a href="#/recibir" class="central" data-r="recibir"><span>${ui.icono('mas')}</span>${n}</a>`
    : `<a href="#/${r}" data-r="${r}">${ui.icono(r)}${n}</a>`)).join('');

  let turno = 0;
  async function pintar(conservar) {
    const mio = ++turno;
    const [nombre = 'inicio', ...args] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    const vista = vistas[nombre] && !['contexto', 'fechaCorta'].includes(nombre) ? nombre : 'inicio';
    const y = window.scrollY;
    const main = document.querySelector('main');
    const caja = document.createElement('div');
    document.querySelectorAll('.modal').forEach((m) => m.remove());
    ui.liberarUrls();
    /* Se monta de una vez para que las vistas puedan medir su ancho. */
    main.replaceChildren(caja);
    try {
      await window.TSI.datos.cargarOpciones().catch(() => {});
      await vistas[vista](caja, ...args);
    } catch (e) {
      console.error(e);
      if (mio === turno) caja.innerHTML = `<div class="vacio">Algo falló al abrir esta pantalla.<br>${ui.esc(e.message)}<br><a class="btn" href="#/inicio">Volver al inicio</a></div>`;
    }
    if (mio !== turno) return;
    const grupo = GRUPO[vista] || vista;
    document.querySelectorAll('[data-r]').forEach((a) => a.classList.toggle('activo', a.dataset.r === grupo));
    window.scrollTo(0, conservar === true ? y : 0);
  }

  window.TSI.app = { pintar };
  window.addEventListener('hashchange', () => pintar(false));

  /* Primero el desbloqueo (si hay clave maestra) y después las pantallas. */
  (async () => {
    try {
      await window.TSI.seguridad.iniciar();
      await window.TSI.nube.cargar();
    } catch (e) {
      console.error(e);
      ui.aviso('Hubo un problema al arrancar: ' + e.message, true);
    }
    pintar();
  })();

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Sin modo sin conexión:', e));
})();
