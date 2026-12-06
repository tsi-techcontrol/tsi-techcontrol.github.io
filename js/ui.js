/* Piezas de pantalla reutilizables. */
(function () {
  const { logica, datos } = window.TSI;

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pesos = (v) => (v < 0 ? '-' : '') + '$' + Math.abs(Math.round(v || 0)).toLocaleString('es-CO');
  const aFecha = (iso) => new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso + 'T00:00:00' : iso);
  const fecha = (iso) => (iso ? aFecha(iso).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
  const fechaHora = (iso) => (iso ? new Date(iso).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
  const hoy = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const nombreMes = (m, corto) => { const [a, n] = m.split('-').map(Number); const t = new Date(a, n - 1, 1).toLocaleDateString('es-CO', corto ? { month: 'short' } : { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1).replace('.', ''); };
  const equipoTexto = (o) => [o.equipo.tipo, o.equipo.marca, o.equipo.modelo].filter(Boolean).join(' ');

  const ICONOS = {
    inicio: 'M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5',
    ordenes: 'M9 4h6v3H9zM9 5H5v16h14V5h-4M8 12h8M8 16h6',
    equipos: 'M4 5h16v10H4zM2 19h20M9 15v4M15 15v4',
    servicios: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18v3h3l6.3-6.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.1-.6-.6-2.1z',
    inventario: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
    garantias: 'M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5zM9 12l2 2 4-4',
    gastos: 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
    consultas: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM8 9h8M8 13h5',
    clientes: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
    estadisticas: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    ajustes: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0M16 4v4M8 10v4M18 16v4',
    mas: 'M12 5v14M5 12h14'
  };
  const icono = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONOS[n]}"/></svg>`;

  const chip = (estado) => { const e = logica.estadoInfo(estado); return `<span class="chip" style="--c:${e.color}"><i></i>${esc(e.nombre)}</span>`; };

  function filaOrden(o, clientes, iva) {
    const c = clientes.get(o.clienteId);
    const t = logica.totales(o, iva);
    const vencida = logica.estaAbierta(o) && o.estado !== 'listo' && o.ingreso.fechaPromesa && o.ingreso.fechaPromesa < hoy();
    return `<a class="fila" href="#/orden/${esc(o.id)}">
      <div style="min-width:0"><b>${esc(equipoTexto(o))}</b>
        <div class="sub">${esc(o.numero)} · ${esc(c ? c.nombre : 'Sin cliente')} · ingresó ${fecha(o.ingreso.fecha)}</div>
        <div class="sub">${esc(o.ingreso.falla)}</div></div>
      <div class="der">${chip(o.estado)}${vencida ? '<span class="chip alerta"><i></i>Atrasada</span>' : ''}${t.total ? `<span class="sub">${pesos(t.total)}</span>` : ''}</div></a>`;
  }

  function aviso(texto, error) {
    document.querySelectorAll('.aviso').forEach((a) => a.remove());
    const d = document.createElement('div');
    d.className = 'aviso' + (error ? ' error' : '');
    d.setAttribute('role', 'status');
    d.textContent = texto;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), error ? 6000 : 3200);
  }

  /* Ventana emergente. alGuardar devuelve false para dejarla abierta. */
  function ventana({ titulo, cuerpo, boton = 'Guardar', alAbrir, alGuardar, peligro }) {
    const d = document.createElement('div');
    d.className = 'modal';
    d.innerHTML = `<div role="dialog" aria-modal="true"><h2>${esc(titulo)}</h2><form novalidate>${cuerpo}
      <div class="acciones"><button type="submit" class="btn ${peligro ? 'peligro' : ''}">${esc(boton)}</button><button type="button" class="btn sec" data-cerrar>Cancelar</button></div></form></div>`;
    document.body.appendChild(d);
    const form = d.querySelector('form');
    d.querySelector('[data-cerrar]').onclick = () => d.remove();
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      if (!valido(form)) return;
      const b = form.querySelector('[type=submit]');
      b.disabled = true;
      try {
        if ((await alGuardar(leer(form), form)) !== false) d.remove(); else b.disabled = false;
      } catch (e) { console.error(e); aviso(e.message || 'No se pudo guardar.', true); b.disabled = false; }
    };
    if (alAbrir) alAbrir(form);
    return d;
  }
  const confirmar = (titulo, texto, boton) => new Promise((ok) => {
    const d = ventana({ titulo, cuerpo: `<p>${esc(texto)}</p>`, boton, peligro: true, alGuardar: () => ok(true) });
    d.querySelector('[data-cerrar]').addEventListener('click', () => ok(false));
  });

  function valido(form) {
    for (const el of form.querySelectorAll('input,select,textarea')) {
      if (el.closest('.oculto')) continue;
      if (!el.checkValidity() || (el.required && !String(el.value).trim())) {
        const etiqueta = el.closest('div,label') && el.closest('div,label').querySelector('label');
        aviso('Revisa el campo: ' + (etiqueta ? etiqueta.textContent.replace('*', '').trim() : el.name), true);
        el.focus();
        return false;
      }
    }
    return true;
  }

  /* Lee un formulario: casillas sueltas -> booleano; grupos "nombre[]" -> lista. */
  function leer(form) {
    const r = {};
    for (const el of form.querySelectorAll('input[name],select[name],textarea[name]')) {
      if (el.name.endsWith('[]')) {
        const k = el.name.slice(0, -2);
        r[k] = r[k] || [];
        if (el.checked) r[k].push(el.value);
      } else if (el.type === 'checkbox') r[el.name] = el.checked;
      else if (el.type === 'radio') { if (el.checked) r[el.name] = el.value; }
      else if (el.dataset.dinero !== undefined) r[el.name] = Number(el.value.replace(/\D/g, '')) || 0;
      else if (el.type === 'number') r[el.name] = el.value === '' ? 0 : Number(el.value);
      else if (el.type !== 'file') r[el.name] = el.value.trim();
    }
    return r;
  }

  const campo = (etiqueta, nombre, valor = '', extra = '', clase = '') =>
    `<div class="${clase}"><label for="f-${nombre}">${etiqueta}</label><input id="f-${nombre}" name="${nombre}" value="${esc(valor)}" ${extra}></div>`;
  /* Campos de clave (todos menos la casilla de entrada, que sí se deja guardar: ver seguridad.js).
     En el PC van como texto tapado con puntos: así el navegador no los rellena ni ofrece guardarlos.
     En pantallas táctiles siguen como contraseña, para que el teclado del celular no aprenda la
     clave. El tapado va en el propio campo: nunca puede quedar a la vista por una hoja de estilos
     vieja. */
  const sinGestor = !!(window.CSS && CSS.supports('-webkit-text-security', 'disc')) && matchMedia('(pointer: fine)').matches;
  const tipoClave = (sinGestor
    ? 'type="text" style="-webkit-text-security:disc" autocapitalize="none" autocorrect="off" spellcheck="false"'
    : 'type="password"') + ' data-clave autocomplete="off"';
  ['copy', 'cut', 'dragstart'].forEach((nombre) => document.addEventListener(nombre, (e) => {
    const el = document.activeElement;
    if (el && el.matches('input[data-clave]')) e.preventDefault();
  }));
  /* Valores en pesos: siempre con separador de miles (85.000) mientras se escribe y al mostrarlos. */
  const formatoDinero = (v) => { const n = Number(String(v === undefined || v === null ? '' : v).replace(/\D/g, '')); return n ? n.toLocaleString('es-CO') : ''; };
  const campoDinero = (etiqueta, nombre, valor = '', extra = '', clase = '') =>
    campo(etiqueta, nombre, formatoDinero(valor), `data-dinero inputmode="numeric" autocomplete="off" ${extra}`, clase);
  document.addEventListener('input', (ev) => {
    const el = ev.target;
    if (!el.dataset || el.dataset.dinero === undefined) return;
    const digitosAntes = el.value.slice(0, el.selectionStart).replace(/\D/g, '').length;
    el.value = formatoDinero(el.value);
    let pos = 0, vistos = 0;
    while (pos < el.value.length && vistos < digitosAntes) { if (/\d/.test(el.value[pos])) vistos++; pos++; }
    try { el.setSelectionRange(pos, pos); } catch (e) { /* sin cursor */ }
  });
  const area = (etiqueta, nombre, valor = '', extra = '', clase = 'ancho') =>
    `<div class="${clase}"><label for="f-${nombre}">${etiqueta}</label><textarea id="f-${nombre}" name="${nombre}" ${extra}>${esc(valor)}</textarea></div>`;
  const selector = (etiqueta, nombre, opciones, valor, clase = '') =>
    `<div class="${clase}"><label for="f-${nombre}">${etiqueta}</label><select id="f-${nombre}" name="${nombre}">${opciones.map((o) => {
      const [v, t] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(v)}" ${v === valor ? 'selected' : ''}>${esc(t)}</option>`;
    }).join('')}</select></div>`;
  /* lista = { clave, grupo }: agrega el botón "+ Opción", para que el técnico guarde opciones propias. */
  const casillas = (nombre, opciones, marcadas = [], lista = null) =>
    `<div class="marcas">${opciones.map((o) => `<label><input type="checkbox" name="${nombre}[]" value="${esc(o)}" ${marcadas.includes(o) ? 'checked' : ''}>${esc(o)}</label>`).join('')}${lista ? `<button type="button" class="btn mini sec" data-nueva-opcion="${esc(lista.clave)}" data-grupo="${esc(lista.grupo || '')}" data-nombre="${esc(nombre)}">+ Opción</button>` : ''}</div>`;
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('[data-nueva-opcion]');
    if (!b) return;
    const { nuevaOpcion: clave, grupo, nombre } = b.dataset;
    ventana({
      titulo: 'Nueva opción para la lista', boton: 'Guardar y marcar',
      cuerpo: `<p class="sub">Se guarda para siempre en "${esc(window.TSI.catalogo.LISTAS[clave] || '')}" y queda marcada aquí.</p><div class="rejilla">${campo('Opción *', 'texto', '', 'required maxlength="80"', 'ancho')}</div>`,
      alGuardar: async (v) => {
        const texto = String(v.texto || '').trim();
        if (!texto) return false;
        const existentes = window.TSI.catalogo.propias.filter((p) => p.lista === clave && String(p.nombre).toLowerCase() === texto.toLowerCase());
        if (!existentes.length) await window.TSI.datos.guardarOpcion({ nombre: texto, lista: clave, para: window.TSI.catalogo.LISTAS_GLOBALES.includes(clave) ? '' : grupo });
        await window.TSI.datos.cargarOpciones();
        const marca = [...b.parentElement.querySelectorAll('input')].find((i) => i.value.toLowerCase() === texto.toLowerCase());
        if (marca) marca.checked = true;
        else b.insertAdjacentHTML('beforebegin', `<label><input type="checkbox" name="${esc(nombre)}[]" value="${esc(texto)}" checked>${esc(texto)}</label>`);
        aviso('Opción guardada');
      }
    });
  });

  /* ===== Fotos ===== */
  async function comprimir(archivo) {
    const img = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
    const f = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * f);
    c.height = Math.round(img.height * f);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    img.close();
    return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo procesar la imagen.'))), 'image/jpeg', 0.8));
  }

  const urls = [];
  const urlDe = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
  const liberarUrls = () => { urls.splice(0).forEach((u) => URL.revokeObjectURL(u)); };

  function visor(src) {
    const d = document.createElement('div');
    d.className = 'modal visor';
    const i = document.createElement('img');
    i.src = src; i.alt = 'Evidencia ampliada';
    d.appendChild(i);
    d.onclick = () => d.remove();
    document.body.appendChild(d);
  }

  /* Bloque de evidencias: tomar foto, elegir de la galería, ver y quitar. */
  function evidencias(contenedor, { lista, alAgregar, alQuitar }) {
    const pintar = () => {
      contenedor.innerHTML = `<div class="acciones" style="margin-top:0">
        <label class="btn sec mini">📷 Tomar foto<input type="file" accept="image/*" capture="environment" class="oculto"></label>
        <label class="btn sec mini">🖼 Subir imágenes<input type="file" accept="image/*" multiple class="oculto"></label></div>
        <div class="fotos">${lista().map((f, n) => `<figure class="foto"><img src="${urlDe(f.blob)}" alt="Evidencia ${n + 1}">
          <footer>${fechaHora(f.fecha || datos.ahora())}</footer>${alQuitar ? `<button type="button" class="x" data-n="${n}" aria-label="Quitar foto">✕</button>` : ''}</figure>`).join('')}</div>`;
      contenedor.querySelectorAll('input[type=file]').forEach((inp) => {
        inp.onchange = async () => {
          const archivos = [...inp.files];
          if (!archivos.length) return;
          aviso('Procesando imágenes…');
          for (const a of archivos) {
            try { await alAgregar(await comprimir(a)); } catch (e) { console.error(e); aviso('No se pudo leer ' + a.name, true); }
          }
          pintar();
          aviso('Evidencia agregada');
        };
      });
      contenedor.querySelectorAll('.foto img').forEach((i) => { i.onclick = () => visor(i.src); });
      contenedor.querySelectorAll('.x').forEach((b) => {
        b.onclick = async () => {
          if (!(await confirmar('Quitar evidencia', 'La foto se eliminará de esta orden.', 'Quitar'))) return;
          await alQuitar(lista()[Number(b.dataset.n)], Number(b.dataset.n));
          pintar();
        };
      });
    };
    pintar();
  }

  /* ===== Firma ===== */
  function firma(canvas) {
    const g = canvas.getContext('2d');
    let dibujando = false, hay = false;
    canvas.width = 600; canvas.height = 200;
    g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0d1421';
    const punto = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * canvas.width / r.width, (e.clientY - r.top) * canvas.height / r.height]; };
    canvas.onpointerdown = (e) => { dibujando = true; canvas.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...punto(e)); };
    canvas.onpointermove = (e) => { if (!dibujando) return; g.lineTo(...punto(e)); g.stroke(); hay = true; };
    canvas.onpointerup = canvas.onpointercancel = () => { dibujando = false; };
    return {
      valor: () => (hay ? canvas.toDataURL('image/png') : ''),
      limpiar: () => { g.clearRect(0, 0, canvas.width, canvas.height); hay = false; }
    };
  }
  const htmlFirma = (id, titulo) => `<label>${titulo}</label><canvas class="firma" id="${id}" aria-label="${titulo}"></canvas><button type="button" class="btn sec mini" data-limpiar="${id}" style="margin-top:8px">Borrar firma</button>`;
  function activarFirma(raiz, id) {
    const f = firma(raiz.querySelector('#' + id));
    raiz.querySelector(`[data-limpiar="${id}"]`).onclick = f.limpiar;
    return f;
  }

  const enlaceWhatsApp = (telefono, texto) => {
    let n = String(telefono || '').replace(/\D/g, '');
    if (n.length === 10) n = '57' + n;
    return n ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : '';
  };

  function descargar(blob, nombre) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  window.TSI.ui = {
    esc, pesos, fecha, fechaHora, hoy, nombreMes, equipoTexto, icono, chip, filaOrden, aviso, ventana, confirmar,
    valido, leer, campo, campoDinero, formatoDinero, tipoClave, area, selector, casillas, evidencias, urlDe, liberarUrls, visor, htmlFirma, activarFirma, enlaceWhatsApp, descargar
  };
  window.TSI.vistas = {};
})();
