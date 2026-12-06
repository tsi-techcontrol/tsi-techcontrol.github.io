/* Formulario público para el cliente: no guarda nada ni usa servidor.
   Arma un mensaje con los datos y lo abre en WhatsApp hacia el taller (?t=teléfono&n=nombre del taller). */
(function () {
  const { logica, catalogo } = window.TSI;
  const q = new URLSearchParams(location.search);
  const taller = (q.get('n') || 'el taller').slice(0, 60);
  let tel = String(q.get('t') || '').replace(/\D/g, '');
  if (tel.length === 10) tel = '57' + tel;
  if (tel.length < 11 || tel.length > 15) tel = '';

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TIPOS = ['Portátil', 'PC de escritorio', 'Todo en uno', 'Celular', 'Tablet', 'Impresora', 'Monitor / TV', 'DVR / NVR', 'Cámara', 'Control de acceso', 'Alarma', 'Router / Red', 'Otro'];
  const NECESITA = ['Reparación', 'Mantenimiento', 'Cotización o consulta', 'Instalación o configuración', 'Servicio en sitio'];
  const TRAE = ['Cargador', 'Cable de poder', 'Batería', 'Maletín / funda', 'Mouse', 'Teclado', 'Memoria USB', 'Disco externo', 'Caja', 'Control remoto'];
  const campo = (et, n, extra = '', clase = '') => `<div class="${clase}"><label for="f-${n}">${et}</label><input id="f-${n}" name="${n}" ${extra}></div>`;
  const selector = (et, n, ops, clase = '') => `<div class="${clase}"><label for="f-${n}">${et}</label><select id="f-${n}" name="${n}">${ops.map((o) => `<option>${esc(o)}</option>`).join('')}</select></div>`;
  const marcas = (n, ops) => `<div class="marcas">${ops.map((o) => `<label><input type="checkbox" name="${n}" value="${esc(o)}">${esc(o)}</label>`).join('')}</div>`;

  const raiz = document.getElementById('formulario');
  raiz.innerHTML = `<div class="marca-form"><img src="img/icon-192.png" alt=""><div><h1>Solicitud de servicio</h1><div class="sub">${esc(taller)}</div></div></div>
    <form id="f" novalidate autocomplete="off">
      <section class="card"><h2>Tus datos</h2><p class="sub" style="margin-bottom:12px">Así no tenemos que preguntarte todo de nuevo. Toma un minuto.</p><div class="rejilla">
        ${campo('Fecha', 'fecha', 'readonly')}${campo('Hora', 'hora', 'readonly')}
        ${campo('Nombre completo o empresa (cliente) *', 'nombre', 'required autocomplete="name"', 'ancho')}
        ${campo('Cédula / NIT *', 'documento', 'required inputmode="numeric"')}
        ${campo('Celular / WhatsApp *', 'telefono', 'required inputmode="tel" autocomplete="tel"')}
        ${campo('Dirección *', 'direccion', 'required autocomplete="street-address"', 'ancho')}
        ${campo('Barrio *', 'barrio', 'required')}
        ${campo('Correo', 'correo', 'type="email" autocomplete="email"')}</div></section>
      <section class="card"><h2>Tu equipo</h2><div class="rejilla">
        ${selector('¿Qué necesitas? *', 'necesita', NECESITA, 'ancho')}
        ${selector('Tipo de equipo *', 'tipo', TIPOS)}
        ${campo('Marca', 'marca', 'placeholder="Ej: Lenovo"')}
        ${campo('Modelo', 'modelo', 'placeholder="Ej: IdeaPad 3"')}
        ${selector('¿Enciende?', 'enciende', ['Sí', 'No', 'A veces'])}
        <div class="ancho"><label>¿Qué le pasa? <span class="sub">(marca lo que aplique)</span></label><div id="fallas"></div></div>
        <div class="ancho"><label for="f-detalle">Cuéntanos más (opcional)</label><textarea id="f-detalle" name="detalle" rows="3" placeholder="Desde cuándo pasa, qué estabas haciendo, si se mojó o se cayó…"></textarea></div>
        <div class="ancho"><label>¿Qué traes con el equipo?</label>${marcas('trae', TRAE)}</div>
        ${selector('¿Hay información importante que no quieres perder?', 'respaldo', ['No sé', 'Sí, es importante', 'No, ya tengo copia'], 'ancho')}
        ${campo('¿Cuándo puedes traerlo o necesitas que te atiendan?', 'cuando', 'placeholder="Ej: hoy en la tarde, el sábado…"', 'ancho')}</div></section>
      <section class="card"><label class="check" style="display:flex;gap:10px;align-items:flex-start;text-transform:none;letter-spacing:0;font-size:13.5px;color:var(--text);font-weight:500"><input type="checkbox" id="acepto" style="width:18px;height:18px;margin-top:2px">
        <span>Autorizo que ${esc(taller)} use mis datos solo para gestionar este servicio (Ley 1581 de 2012).</span></label>
        <p class="nota-fin">Por seguridad, <b>no escribas aquí claves ni PIN</b> del equipo: si hace falta, te las pedimos en persona.</p>
        <div class="acciones" style="margin-top:14px"><button class="btn" id="enviar">${tel ? 'Enviar por WhatsApp' : 'Preparar mensaje'}</button></div></section>
      <section class="card oculto" id="salida"><h2>Tu mensaje</h2><p class="sub" id="salida-info"></p><textarea id="texto" rows="10" readonly></textarea>
        <div class="acciones"><button type="button" class="btn" id="copiar">Copiar mensaje</button></div></section>
    </form>`;

  const f = raiz.querySelector('#f');
  /* Fecha y hora de quien llena el formulario (la del propio celular), al abrir y al enviar. */
  const ponerFechaHora = () => {
    const a = new Date(), p = (n) => String(n).padStart(2, '0');
    f.elements.fecha.value = `${a.getFullYear()}-${p(a.getMonth() + 1)}-${p(a.getDate())}`;
    f.elements.hora.value = `${p(a.getHours())}:${p(a.getMinutes())}`;
  };
  ponerFechaHora();
  const pintarFallas = () => { raiz.querySelector('#fallas').innerHTML = marcas('falla', catalogo.para(f.elements.tipo.value).fallas); };
  pintarFallas();
  f.elements.tipo.onchange = pintarFallas;
  const leer = (n) => [...f.querySelectorAll(`[name="${n}"]:checked`)].map((i) => i.value).join('; ');

  f.onsubmit = (ev) => {
    ev.preventDefault();
    const v = (n) => (f.elements[n] ? f.elements[n].value.trim() : '');
    const falta = (el, msg) => { el.focus(); el.reportValidity && (el.setCustomValidity(msg), el.reportValidity(), el.setCustomValidity('')); };
    if (!v('nombre')) return falta(f.elements.nombre, 'Escribe tu nombre');
    if (!v('documento')) return falta(f.elements.documento, 'Escribe tu cédula o NIT');
    if (v('telefono').replace(/\D/g, '').length < 7) return falta(f.elements.telefono, 'Escribe tu celular');
    if (!v('direccion')) return falta(f.elements.direccion, 'Escribe tu dirección');
    if (!v('barrio')) return falta(f.elements.barrio, 'Escribe tu barrio');
    ponerFechaHora();
    if (!f.querySelector('#acepto').checked) return alert('Marca la autorización de datos para continuar.');
    const texto = logica.armarSolicitud({ fecha: v('fecha'), hora: v('hora'), nombre: v('nombre'), telefono: v('telefono'), documento: v('documento'), direccion: v('direccion'), barrio: v('barrio'), correo: v('correo'), necesita: v('necesita'), tipo: v('tipo'), marca: v('marca'), modelo: v('modelo'),
      falla: leer('falla'), detalle: v('detalle'), enciende: v('enciende'), trae: leer('trae'), respaldo: v('respaldo'), cuando: v('cuando') }, taller);
    raiz.querySelector('#texto').value = texto;
    raiz.querySelector('#salida').classList.remove('oculto');
    raiz.querySelector('#salida-info').textContent = tel ? 'Si WhatsApp no se abrió, copia este mensaje y envíalo al taller.' : 'Copia este mensaje y envíalo por WhatsApp al taller.';
    raiz.querySelector('#salida').scrollIntoView({ behavior: 'smooth' });
    if (tel) window.open(`https://wa.me/${tel}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  };
  raiz.querySelector('#copiar').onclick = async () => {
    const t = raiz.querySelector('#texto');
    try { await navigator.clipboard.writeText(t.value); } catch (e) { t.select(); document.execCommand('copy'); }
    raiz.querySelector('#copiar').textContent = '¡Copiado!';
  };
})();
