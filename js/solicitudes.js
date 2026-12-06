/* Formulario del cliente (solicitud.html): enviar el enlace por WhatsApp y pegar la respuesta para llenar la consulta o la recepción. */
(function () {
  const { logica, ui } = window.TSI;
  const { esc } = ui;

  const enlace = (negocio) => {
    const tel = String(negocio.telefono || '').replace(/\D/g, '');
    const base = location.origin + location.pathname.replace(/[^/]*$/, '') + 'solicitud.html';
    return `${base}?${tel ? 't=' + tel + '&' : ''}n=${encodeURIComponent(negocio.nombre || '')}`;
  };

  /* Ventana para mandarle el formulario al cliente. */
  function enviar(negocio) {
    const url = enlace(negocio);
    const texto = (nombre) => `Hola${nombre ? ' ' + nombre : ''}, te escribe ${negocio.nombre || 'el taller'}. Para atenderte más rápido, llena este formulario con los datos de tu equipo (toma un minuto) y se envía por WhatsApp: ${url}`;
    ui.ventana({
      titulo: 'Formulario para el cliente', boton: 'Enviar por WhatsApp',
      cuerpo: `<p class="sub">El cliente llena sus datos y el equipo en su celular y te los manda por WhatsApp. Después los pegas aquí y se llena todo solo.</p>
        <div class="rejilla">${ui.campo('Nombre del cliente (opcional)', 'nombre')}${ui.campo('Celular del cliente', 'telefono', '', 'inputmode="tel"')}
        <div class="ancho"><label>Enlace del formulario</label><input readonly value="${esc(url)}" data-enlace></div></div>
        <p class="interno" style="margin-top:8px">Sin celular, se copia el mensaje para que lo pegues donde quieras.</p>`,
      alAbrir: (form) => { const e = form.querySelector('[data-enlace]'); e.onclick = () => e.select(); },
      alGuardar: async (v) => {
        const msg = texto(String(v.nombre || '').trim().split(/\s+/)[0]);
        const wa = ui.enlaceWhatsApp(v.telefono, msg);
        if (wa) { window.open(wa, '_blank', 'noopener'); return; }
        try { await navigator.clipboard.writeText(msg); ui.aviso('Mensaje copiado'); } catch (e) { ui.aviso('Copia el enlace de arriba.', true); return false; }
      }
    });
  }

  /* Ventana para pegar lo que envió el cliente. */
  function pegar(alLeer) {
    ui.ventana({
      titulo: 'Pegar solicitud del cliente', boton: 'Leer solicitud',
      cuerpo: `<div class="rejilla"><div class="ancho"><label for="f-texto">Mensaje que envió el cliente *</label><textarea id="f-texto" name="texto" rows="9" required placeholder="SOLICITUD DE SERVICIO&#10;Nombre: …"></textarea></div></div>`,
      alGuardar: async (v) => {
        const r = logica.leerSolicitud(v.texto);
        if (!r) { ui.aviso('No reconozco ese mensaje. Debe ser el que genera el formulario.', true); return false; }
        alLeer(r);
      }
    });
  }

  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const marcar = (form, nombre, valores) => {
    const sobran = [];
    for (const v of valores) {
      const c = [...form.querySelectorAll(`[name="${nombre}[]"]`)].find((i) => norm(i.value) === norm(v));
      if (c) c.checked = true; else sobran.push(v);
    }
    return sobran;
  };

  /* Llena el formulario de recepción con la solicitud. */
  function llenarRecepcion(form, r, clientes) {
    const poner = (n, v) => { if (form.elements[n] && v) form.elements[n].value = v; };
    const digitos = (s) => String(s || '').replace(/\D/g, '').slice(-10);
    const conocido = clientes.find((c) => digitos(c.telefono) && digitos(c.telefono) === digitos(r.telefono));
    if (conocido) form.elements.clienteId.value = conocido.id; else form.elements.clienteId.value = '';
    if (form.elements.clienteId.onchange) form.elements.clienteId.onchange();
    if (!conocido) { poner('nombre', r.nombre); poner('documento', r.documento); poner('telefono', r.telefono); poner('correo', r.correo); poner('direccion', [r.direccion, r.barrio && 'Barrio ' + r.barrio].filter(Boolean).join(', ')); }
    const tipo = form.elements.tipo;
    tipo.value = [...tipo.options].some((o) => o.value === r.tipo) ? r.tipo : 'Otro';
    if (tipo.onchange) tipo.onchange();
    poner('marca', r.marca); poner('modelo', r.modelo);
    const otras = marcar(form, 'fallaSel', String(r.falla || '').split(';').map((s) => s.trim()).filter(Boolean));
    const extra = [...otras, r.necesita && !/^reparaci/i.test(r.necesita) ? 'Necesita: ' + r.necesita : '', r.detalle].filter(Boolean).join('. ');
    poner('fallaExtra', extra);
    if (r.enciende === 'Sí' || r.enciende === 'No') poner('enciende', r.enciende);
    marcar(form, 'accesorios', String(r.trae || '').split(/[;,]/).map((s) => s.trim()).filter(Boolean));
    if (/^s[ií]/i.test(r.respaldo || '')) poner('respaldoInfo', 'Sí, el cliente lo solicita'); else if (/ya tengo/i.test(r.respaldo || '')) poner('respaldoInfo', 'El cliente ya tiene respaldo');
    return { conocido };
  }

  /* Datos para una consulta nueva. */
  const comoConsulta = (r) => ({
    nombre: r.nombre, telefono: r.telefono, canal: 'WhatsApp', fecha: /^\d{4}-\d{2}-\d{2}$/.test(r.fecha || '') ? r.fecha : undefined,
    asunto: [r.necesita, [r.tipo, r.marca, r.modelo].filter(Boolean).join(' '), r.falla].filter(Boolean).join(' · '),
    nota: [r.detalle, r.hora && 'Hora: ' + r.hora, r.documento && 'Documento: ' + r.documento, [r.direccion, r.barrio].filter(Boolean).join(', barrio ') && 'Dirección: ' + [r.direccion, r.barrio].filter(Boolean).join(', barrio '), r.cuando && 'Disponibilidad: ' + r.cuando, r.enciende && 'Enciende: ' + r.enciende, r.trae && 'Trae: ' + r.trae].filter(Boolean).join(' | ')
  });

  window.TSI.solicitudes = { enlace, enviar, pegar, llenarRecepcion, comoConsulta };
})();
