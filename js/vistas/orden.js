/* Expediente de una orden: seguimiento, diagnóstico, trabajo, costos, evidencias, documentos y entrega. */
(function () {
  const { logica, datos, ui, vistas } = window.TSI;
  const { esc, pesos, fecha, fechaHora, campo, area, selector, casillas } = ui;

  const PESTANAS = [['resumen', 'Resumen'], ['diagnostico', 'Diagnóstico'], ['trabajo', 'Trabajo'], ['costos', 'Costos y pagos'], ['evidencias', 'Evidencias'], ['documentos', 'Documentos'], ['entrega', 'Entrega']];
  const FASES = [['ingreso', 'Cómo se recibió'], ['diagnostico', 'Fotos del daño (salen en la cotización)'], ['proceso', 'Durante el trabajo'], ['salida', 'Cómo se entrega']];

  vistas.orden = async (raiz, id, pestana) => {
    const o = await datos.orden(id);
    if (!o || o.borrado) { raiz.innerHTML = '<div class="vacio">Esta orden no existe.<br><a class="btn" href="#/ordenes">Volver</a></div>'; return; }
    const [c, negocio] = await Promise.all([datos.cliente(o.clienteId), datos.negocio()]);
    const cliente = c || { nombre: 'Sin cliente' };
    const actual = PESTANAS.some((p) => p[0] === pestana) ? pestana : 'resumen';
    const cerrada = !logica.estaAbierta(o);
    const iva = negocio.ivaPorcentaje;
    const t = logica.totales(o, iva);
    const recargar = () => window.TSI.app.pintar(true);
    const guardar = async (mensaje) => { await datos.guardarOrden(o); if (mensaje) ui.aviso(mensaje); recargar(); };

    /* El mensaje cambia según el momento de la orden; se puede retocar en WhatsApp antes de enviarlo. */
    const mensaje = (opciones) => logica.mensajeCliente(o, Object.assign({ cliente: c ? c.nombre : '', negocio }, opciones));
    const enlaceCliente = (opciones) => ui.enlaceWhatsApp(cliente.telefono, mensaje(opciones));
    const wa = enlaceCliente();

    raiz.innerHTML = `
      <div class="cabecera"><div><div class="sub"><a href="#/ordenes">Órdenes</a> / ${esc(o.numero)}</div><h1>${esc(ui.equipoTexto(o))}</h1>
        <div class="sub"><a href="#/cliente/${esc(o.clienteId)}">${esc(cliente.nombre)}</a>${cliente.telefono ? ' · ' + esc(cliente.telefono) : ''}</div></div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${ui.chip(o.estado)}${wa ? `<a class="btn sec mini" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div></div>
      <nav class="pestanas">${PESTANAS.map(([v, n]) => `<button data-p="${v}" class="${v === actual ? 'activo' : ''}">${n}</button>`).join('')}</nav>
      <div id="cuerpo"></div>`;
    raiz.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => location.replace(`#/orden/${o.id}/${b.dataset.p}`); });
    const activo = raiz.querySelector('.pestanas .activo');
    activo.parentNode.scrollLeft = activo.offsetLeft - 40;
    const cuerpo = raiz.querySelector('#cuerpo');
    const al = (sel, fn) => cuerpo.querySelectorAll(sel).forEach((el) => { el.onclick = () => fn(el); });

    const paneles = {
      resumen() {
        const abiertos = logica.ESTADOS.filter((e) => !logica.CERRADOS.includes(e.id));
        cuerpo.innerHTML = `<div class="dos"><div>
          <section class="card"><h2>Ficha del equipo <button class="btn sec mini" id="editar">Editar</button></h2><dl class="datos">
            <dt>Serie</dt><dd>${esc(o.equipo.serie || '—')}</dd><dt>Color</dt><dd>${esc(o.equipo.color || '—')}</dd>
            <dt>Clave</dt><dd>${o.equipo.clave ? '<button class="btn sec mini" id="verclave">Mostrar</button>' : '—'}</dd>
            <dt>Falla / solicitud</dt><dd>${esc(o.ingreso.falla)}</dd><dt>Ingreso</dt><dd>${fechaHora(o.ingreso.fecha)}</dd>
            <dt>Entrega estimada</dt><dd>${fecha(o.ingreso.fechaPromesa)}</dd><dt>Técnico</dt><dd>${esc(o.tecnico || '—')}</dd>
            <dt>Enciende</dt><dd>${esc(o.ingreso.enciende)}</dd><dt>Estado físico</dt><dd>${esc(o.ingreso.estadoFisico.join(', ') || 'Sin novedades marcadas')}</dd>
            <dt>Accesorios</dt><dd>${esc(o.ingreso.accesorios.join(', ') || 'Ninguno')}</dd><dt>Información</dt><dd>${esc(o.ingreso.respaldoInfo || '—')}</dd>
            <dt>Observaciones</dt><dd>${esc(o.ingreso.observaciones || '—')}</dd></dl></section>
          </div><div>
          <section class="card"><h2>Avanzar el trabajo</h2>
            ${cerrada ? `<p class="sub">Orden cerrada el ${fechaHora(o.salida && o.salida.fecha)}</p><div class="acciones"><button class="btn sec mini" id="reabrir">Reabrir (garantía o corrección)</button></div>`
              : `<form id="estado">${selector('Nuevo estado', 'estado', abiertos.map((e) => [e.id, e.nombre]), o.estado)}<div style="margin-top:12px">${campo('Nota (opcional)', 'nota')}</div>
                 <div class="acciones"><button class="btn">Actualizar</button><a class="btn ok" href="#/orden/${esc(o.id)}/entrega">Entregar equipo</a></div></form>`}</section>
          <section class="card"><h2>Seguimiento</h2><ul class="linea">${[...o.historial].reverse().map((h) => `<li style="--c:${logica.estadoInfo(h.estado).color}"><b>${esc(logica.estadoInfo(h.estado).nombre)}</b><div class="sub">${fechaHora(h.fecha)}</div><p>${esc(h.nota)}</p></li>`).join('')}</ul></section>
          <button class="btn peligro mini" id="borrar">Eliminar orden</button></div></div>`;

        al('#verclave', (b) => { b.replaceWith(document.createTextNode(o.equipo.clave)); });
        const f = cuerpo.querySelector('#estado');
        if (f) f.onsubmit = async (ev) => {
          ev.preventDefault();
          const v = ui.leer(f);
          if (v.estado === o.estado && !v.nota) return ui.aviso('Cambia el estado o escribe una nota.', true);
          datos.cambiarEstado(o, v.estado, v.nota);
          await guardar('Seguimiento actualizado');
        };
        al('#reabrir', () => ui.ventana({
          titulo: 'Reabrir orden', cuerpo: campo('Motivo *', 'motivo', '', 'required'), boton: 'Reabrir',
          alGuardar: async (v) => {
            o.salidasAnteriores = [...(o.salidasAnteriores || []), o.salida];
            o.salida = null;
            datos.cambiarEstado(o, 'recibido', 'Reabierta: ' + v.motivo);
            await guardar('Orden reabierta');
          }
        }));
        al('#borrar', async () => {
          if (t.pagado > 0) return ui.aviso('Tiene pagos registrados. Anúlalos antes de eliminar la orden.', true);
          if (!(await ui.confirmar('Eliminar orden', `Se eliminará ${o.numero} con sus evidencias. No se puede deshacer.`, 'Eliminar'))) return;
          await datos.borrarOrden(o);
          location.replace('#/ordenes');
        });
        al('#editar', () => ui.ventana({
          titulo: 'Editar datos del equipo',
          cuerpo: `<div class="rejilla">${selector('Tipo', 'tipo', datos.TIPOS, o.equipo.tipo)}${campo('Marca *', 'marca', o.equipo.marca, 'required')}${campo('Modelo', 'modelo', o.equipo.modelo)}
            ${campo('Serie', 'serie', o.equipo.serie)}${campo('Color', 'color', o.equipo.color)}${campo('Clave o PIN', 'clave', o.equipo.clave)}
            ${campo('Entrega estimada', 'fechaPromesa', o.ingreso.fechaPromesa, 'type="date"')}${campo('Técnico', 'tecnico', o.tecnico)}
            ${selector('¿Enciende?', 'enciende', ['Sí', 'No', 'No se pudo probar'], o.ingreso.enciende)}
            ${selector('Respaldo de información', 'respaldoInfo', ['No requiere', 'Sí, el cliente lo solicita', 'El cliente ya tiene respaldo'], o.ingreso.respaldoInfo)}
            <div class="ancho"><label>Estado físico observado</label>${casillas('estadoFisico', window.TSI.catalogo.con('estadoFisico', datos.ESTADO_FISICO), o.ingreso.estadoFisico, { clave: 'estadoFisico' })}</div>
            <div class="ancho"><label>Accesorios que entregó</label>${casillas('accesorios', window.TSI.catalogo.con('accesorios', datos.ACCESORIOS), o.ingreso.accesorios, { clave: 'accesorios' })}</div>
            ${area('Falla / solicitud *', 'falla', o.ingreso.falla, 'required')}${area('Observaciones de ingreso', 'observaciones', o.ingreso.observaciones)}</div>
            <p class="interno" style="margin-top:8px">Los datos del cliente se cambian en su ficha; los pagos, en Costos y pagos; las fotos, en Evidencias.</p>`,
          alGuardar: async (v) => {
            for (const k of ['tipo', 'marca', 'modelo', 'serie', 'color', 'clave']) o.equipo[k] = v[k];
            for (const k of ['fechaPromesa', 'falla', 'observaciones', 'enciende', 'respaldoInfo']) o.ingreso[k] = v[k];
            o.ingreso.estadoFisico = v.estadoFisico || []; o.ingreso.accesorios = v.accesorios || [];
            o.tecnico = v.tecnico;
            await guardar('Datos actualizados');
          }
        }));
      },

      async diagnostico() {
        const d = o.diagnostico || {};
        const cat = window.TSI.catalogo.para(o.equipo.tipo), grupoEq = window.TSI.catalogo.grupoDe(o.equipo.tipo);
        /* Diagnósticos hechos antes de las listas: su texto completo pasa al campo "otros". */
        const antiguo = (campoTexto, sel) => (d[sel] ? undefined : d[campoTexto]);
        let fotos = [];
        cuerpo.innerHTML = `<form class="card"><h2>Diagnóstico técnico <span class="sub">${esc(o.equipo.tipo || '')} · marca lo que aplique</span></h2><div class="rejilla">
          <div class="ancho"><label>Qué se encontró *</label>${casillas('hallazgosSel', cat.hallazgos, d.hallazgosSel || [], { clave: 'hallazgos', grupo: grupoEq })}</div>
          ${area('Otros hallazgos o pruebas (opcional)', 'hallazgosExtra', d.hallazgosExtra !== undefined ? d.hallazgosExtra : antiguo('hallazgos', 'hallazgosSel'), 'rows="2"')}
          ${selector('Causa más probable', 'causaSel', [['', '— Elegir —'], ...cat.causas], d.causaSel || '', 'ancho')}
          ${area('Otra causa o detalle (opcional)', 'causaExtra', d.causaExtra !== undefined ? d.causaExtra : antiguo('causa', 'causaSel'), 'rows="2"')}
          <div class="ancho"><label>Solución recomendada</label>${casillas('recomSel', cat.soluciones, d.recomSel || [], { clave: 'soluciones', grupo: grupoEq })}</div>
          ${area('Otra recomendación (opcional)', 'recomExtra', d.recomExtra !== undefined ? d.recomExtra : antiguo('recomendacion', 'recomSel'), 'rows="2"')}</div>
          ${d.fecha ? `<p class="interno" style="margin-top:10px">Último registro: ${fechaHora(d.fecha)}</p>` : ''}
          <div class="acciones"><button class="btn">Guardar diagnóstico</button></div></form>
          <section class="card"><h2>Fotos del daño</h2><p class="sub">Salen en la cotización que le envías al cliente.</p><div id="fotos-dano"></div></section>`;
        const recargarFotos = async () => { fotos = (await datos.fotosDe(o.id)).filter((x) => x.fase === 'diagnostico'); };
        await recargarFotos();
        ui.evidencias(cuerpo.querySelector('#fotos-dano'), {
          lista: () => fotos,
          alAgregar: async (blob) => { await datos.guardarFoto({ ordenId: o.id, fase: 'diagnostico', blob }); await recargarFotos(); },
          alQuitar: async (foto) => { await datos.borrarFoto(foto); await recargarFotos(); }
        });
        const f = cuerpo.querySelector('form');
        f.onsubmit = async (ev) => {
          ev.preventDefault();
          if (!ui.valido(f)) return;
          const v = ui.leer(f), C = window.TSI.catalogo;
          const hallazgos = C.componer(v.hallazgosSel, v.hallazgosExtra);
          if (!hallazgos) return ui.aviso('Marca al menos un hallazgo o escribe uno.', true);
          o.diagnostico = Object.assign(v, {
            hallazgos, causa: C.componer(v.causaSel ? [v.causaSel] : [], v.causaExtra, '. '), recomendacion: C.componer(v.recomSel, v.recomExtra), fecha: datos.ahora()
          });
          if (o.estado === 'recibido') datos.cambiarEstado(o, 'diagnostico', 'Diagnóstico registrado');
          await guardar('Diagnóstico guardado');
        };
      },

      trabajo() {
        const cat = window.TSI.catalogo.para(o.equipo.tipo), grupoEq = window.TSI.catalogo.grupoDe(o.equipo.tipo);
        cuerpo.innerHTML = `<form class="card"><h2>Bitácora de trabajo</h2><label>¿Qué se hizo? Marca lo que aplique</label>${casillas('hecho', cat.trabajos, [], { clave: 'trabajos', grupo: grupoEq })}
          ${area('Otro trabajo o detalle (opcional)', 'texto', '', 'rows="2"')}
          <div class="acciones"><button class="btn">Agregar a la bitácora</button></div></form>
          <section class="card"><ul class="linea">${[...o.bitacora].reverse().map((b) => `<li><div class="sub">${fechaHora(b.fecha)} · ${esc(b.tecnico || '')} <button class="btn peligro mini" data-q="${esc(b.id)}">Quitar</button></div><p>${esc(b.texto)}</p></li>`).join('') || '<li><p class="sub">Aún no hay anotaciones.</p></li>'}</ul></section>`;
        const f = cuerpo.querySelector('form');
        f.onsubmit = async (ev) => {
          ev.preventDefault();
          const v = ui.leer(f), texto = window.TSI.catalogo.componer(v.hecho, v.texto);
          if (!texto) return ui.aviso('Marca lo que se hizo o escríbelo.', true);
          o.bitacora.push({ id: datos.id(), fecha: datos.ahora(), tecnico: o.tecnico, texto });
          await guardar('Anotado');
        };
        al('[data-q]', async (b) => {
          if (!(await ui.confirmar('Quitar anotación', 'Se eliminará de la bitácora.', 'Quitar'))) return;
          datos.quitar(o, 'bitacora', b.dataset.q);
          await guardar();
        });
      },

      async costos() {
        const cot = o.cotizacion;
        const [catalogo, inventario] = await Promise.all([datos.servicios(), datos.inventario()]);
        const grupo = window.TSI.catalogo.grupoDe(o.equipo.tipo);
        const deAqui = catalogo.filter((x) => !x.para || x.para === grupo);
        /* Cambios de valores: en una orden ya cerrada piden el motivo y quedan anotados en el seguimiento (antes de facturar). */
        const cambiar = async (mutar, mensaje) => {
          const aplicar = async (motivo) => {
            const antes = logica.totales(o, iva).total;
            mutar();
            if (cerrada) o.historial.push({ id: datos.id(), fecha: datos.ahora(), estado: o.estado, nota: `Valores corregidos (${motivo}): total ${pesos(antes)} → ${pesos(logica.totales(o, iva).total)}` });
            await guardar(mensaje);
          };
          if (!cerrada) return aplicar();
          ui.ventana({
            titulo: 'Corregir valores de una orden cerrada',
            cuerpo: `${campo('Motivo de la corrección *', 'motivo', '', 'required placeholder="Ej: ajuste de precio antes de facturar"', 'ancho')}<p class="interno" style="margin-top:8px">Queda anotado en el seguimiento con el total de antes y de después. Los documentos se generan de nuevo con los valores corregidos.</p>`,
            boton: 'Corregir', alGuardar: (v) => aplicar(v.motivo)
          });
        };
        const editarItem = async (item, preset) => {
          const i = item || Object.assign({ tipo: 'mano', cantidad: 1, descripcion: '', costo: 0, precio: 0 }, preset || {});
          const inv = inventario;
          ui.ventana({
            titulo: item ? 'Editar concepto' : 'Agregar concepto',
            alAbrir: (form) => {
              const srv = form.elements.servicio;
              if (srv) srv.onchange = () => {
                const x = catalogo.find((c) => c.id === srv.value);
                if (!x) return;
                form.elements.tipo.value = x.clase || 'mano'; form.elements.descripcion.value = x.nombre;
                form.elements.precio.value = ui.formatoDinero(x.precio); form.elements.costo.value = ui.formatoDinero(x.costo);
              };
              const sel = form.elements.repuestoId;
              if (sel) sel.onchange = () => {
                const r = inv.find((x) => x.id === sel.value);
                if (!r) return;
                form.elements.tipo.value = 'repuesto'; form.elements.descripcion.value = r.nombre;
                form.elements.precio.value = ui.formatoDinero(r.precio); form.elements.costo.value = ui.formatoDinero(r.costo);
              };
            },
            cuerpo: `<div class="rejilla">${deAqui.length ? selector('Servicio del catálogo (llena precio y costo)', 'servicio', [['', '— Elegir un servicio —'], ...deAqui.map((x) => [x.id, x.nombre + (x.precio ? ' · ' + pesos(x.precio) : '')])], '', 'ancho') : ''}${inv.length ? selector('Repuesto del inventario (se descuenta solo)', 'repuestoId', [['', '— No es del inventario —'], ...inv.map((r) => [r.id, `${r.nombre} (quedan ${r.existencia})`])], i.repuestoId || '', 'ancho') : ''}
              ${selector('Tipo', 'tipo', Object.entries(datos.TIPOS_ITEM), i.tipo)}${campo('Cantidad *', 'cantidad', i.cantidad, 'type="number" min="0.5" step="0.5" required')}
              ${campo('Descripción *', 'descripcion', i.descripcion, 'required placeholder="Ej: Batería Lenovo L19C3PF0"', 'ancho')}
              ${ui.campoDinero('Precio al cliente (unidad) *', 'precio', i.precio, 'required')}
              ${ui.campoDinero('Mi costo (unidad)', 'costo', i.costo)}</div>
              <p class="interno" style="margin-top:10px">"Mi costo" es privado: sirve para calcular tu utilidad y nunca sale en los documentos.</p>`,
            alGuardar: async (v) => {
              delete v.servicio;
              const r = v.repuestoId && inv.find((x) => x.id === v.repuestoId);
              const disponible = r ? r.existencia + (item && item.repuestoId === r.id ? Number(item.cantidad) || 0 : 0) : Infinity;
              await cambiar(() => { if (item) Object.assign(item, v); else o.items.push(Object.assign({ id: datos.id(), fecha: datos.ahora() }, v)); },
                r && Number(v.cantidad) > disponible ? `Guardado. Ojo: en el inventario solo había ${disponible} de ${r.nombre}.` : 'Concepto guardado');
            }
          });
        };
        const opciones = [...deAqui.map((x) => ({ k: 's:' + x.id, t: x.nombre, p: x.precio })), ...inventario.filter((r) => r.existencia > 0).map((r) => ({ k: 'r:' + r.id, t: r.nombre, p: r.precio, quedan: r.existencia }))];
        const rapidos = `<section class="card"><h2>Agregar con un toque <a class="sub" href="#/servicios">Editar catálogo</a></h2>
          ${opciones.length ? `<div class="marcas">${opciones.map((x) => `<button type="button" class="btn sec mini" data-rapido="${esc(x.k)}">+ ${esc(x.t)}${x.p ? ' · ' + pesos(x.p) : ''}${x.quedan ? ' (quedan ' + x.quedan + ')' : ''}</button>`).join('')}</div>`
            : '<p class="sub">Aún no tienes servicios en el catálogo. <a href="#/servicios">Crea los tuyos o carga los sugeridos</a> y aquí cotizas con un toque.</p>'}</section>`;
        cuerpo.innerHTML = `
          ${rapidos}
          <section class="card"><h2>Repuestos y mano de obra <button class="btn mini" id="agregar">+ Agregar</button></h2>
            ${cerrada ? '<p class="interno">Orden cerrada: puedes corregir valores antes de facturar; se pide el motivo y queda anotado.</p>' : ''}
            ${o.items.length ? `<div class="desliza"><table class="tabla"><thead><tr><th>Concepto</th><th class="n">Cant.</th><th class="n">Precio</th><th class="n">Total</th><th></th></tr></thead><tbody>
              ${o.items.map((i) => `<tr><td>${esc(i.descripcion)}<div class="interno">${esc(datos.TIPOS_ITEM[i.tipo] || '')} · costo ${pesos(i.costo)}</div></td><td class="n">${i.cantidad}</td><td class="n">${pesos(i.precio)}</td><td class="n">${pesos(i.precio * i.cantidad)}</td>
              <td class="n"><button class="btn sec mini" data-e="${esc(i.id)}">Editar</button> <button class="btn peligro mini" data-x="${esc(i.id)}" aria-label="Quitar">✕</button></td></tr>`).join('')}</tbody></table></div>`
              : '<div class="vacio">Agrega la mano de obra y los repuestos para cotizar.</div>'}
            ${o.estado === 'devuelto' ? '<p class="interno">Equipo devuelto sin reparar: solo se cobran los conceptos de tipo Diagnóstico.</p>' : ''}
            <div class="totales"><div><span>Subtotal</span><span>${pesos(t.subtotal)}</span></div>
              ${t.descuento ? `<div><span>Descuento</span><span>-${pesos(t.descuento)}</span></div>` : ''}
              ${cot.aplicaIva ? `<div><span>IVA ${iva}%</span><span>${pesos(t.iva)}</span></div>` : ''}
              <div class="gran"><span>Total</span><span>${pesos(t.total)}</span></div>
              <div><span>Pagado</span><span>${pesos(t.pagado)}</span></div><div><b>Saldo</b><b>${pesos(t.saldo)}</b></div>
              <div class="interno"><span>Utilidad estimada (privado)</span><span>${pesos(t.utilidad)}</span></div></div></section>
          <div class="dos">
          <section class="card"><h2>Cotización <span class="chip">${esc({ borrador: 'Borrador', enviada: 'Enviada', aprobada: 'Aprobada', rechazada: 'Rechazada' }[cot.estado])}</span></h2>
            <form id="cot"><div class="rejilla">${ui.campoDinero('Descuento ($)', 'descuento', cot.descuento)}
              ${campo('Validez (días)', 'validezDias', cot.validezDias || negocio.validezDias, 'type="number" min="1" step="1"')}
              <div class="ancho"><label class="check"><input type="checkbox" name="aplicaIva" ${cot.aplicaIva ? 'checked' : ''}> Cobrar IVA (${iva}%) sobre estos precios</label></div>
              ${area('Nota para el cliente', 'nota', cot.nota)}</div>
              ${cot.respuesta ? `<p class="sub" style="margin-top:8px">Respuesta del cliente: ${esc(fechaHora(cot.respuesta.fecha))}${cot.respuesta.medio ? ' · ' + esc(cot.respuesta.medio) : ''}${cot.respuesta.texto ? ' · «' + esc(cot.respuesta.texto) + '»' : ''}</p>` : ''}
              ${cerrada ? '<div class="acciones"><button class="btn sec">Corregir descuento e IVA</button></div>' : `<div class="acciones"><button class="btn sec">Guardar</button>${cliente.telefono ? '<button type="button" class="btn" data-enviar-wa>Enviar por WhatsApp</button>' : ''}<button type="button" class="btn sec" data-cot="enviada">Marcar enviada</button><button type="button" class="btn ok" data-cot="aprobada">Aprobada</button><button type="button" class="btn peligro" data-cot="rechazada">Rechazada</button></div>`}</form></section>
          <section class="card"><h2>Pagos <button class="btn mini" id="pagar">+ Registrar pago</button></h2>
            <div class="lista">${o.pagos.map((p) => `<div class="fila"><div><b class="${p.anulado ? 'anulado' : ''}">${pesos(p.monto)}</b> · ${esc(p.metodo)}<div class="sub">${fechaHora(p.fecha)} ${esc(p.anulado ? '· ANULADO: ' + (p.motivoAnulacion || '') : p.nota || '')}</div></div>
              ${p.anulado ? '' : `<button class="btn peligro mini" data-anular="${esc(p.id)}">Anular</button>`}</div>`).join('') || '<div class="vacio">Sin pagos registrados.</div>'}</div></section></div>`;

        al('#agregar', () => editarItem());
        al('[data-rapido]', (b) => {
          const [clase, id] = b.dataset.rapido.split(':');
          const x = clase === 's' ? catalogo.find((c) => c.id === id) : inventario.find((r) => r.id === id);
          if (!x) return;
          const preset = clase === 's'
            ? { tipo: x.clase || 'mano', descripcion: x.nombre, precio: x.precio || 0, costo: x.costo || 0, cantidad: 1 }
            : { tipo: 'repuesto', descripcion: x.nombre, precio: x.precio || 0, costo: x.costo || 0, cantidad: 1, repuestoId: x.id };
          if (!preset.precio) return editarItem(null, preset); // sin precio en el catálogo: se pide en la ventana
          cambiar(() => o.items.push(Object.assign({ id: datos.id(), fecha: datos.ahora() }, preset)), 'Agregado: ' + preset.descripcion);
        });
        al('[data-e]', (b) => editarItem(o.items.find((i) => i.id === b.dataset.e)));
        al('[data-x]', async (b) => {
          if (!(await ui.confirmar('Quitar concepto', 'Se eliminará de esta orden.', 'Quitar'))) return;
          await cambiar(() => datos.quitar(o, 'items', b.dataset.x), 'Concepto quitado');
        });
        const fc = cuerpo.querySelector('#cot');
        /* respuesta: cómo y qué contestó el cliente (queda como constancia de la aprobación). */
        const guardarCot = async (estado, respuesta) => {
          if (!ui.valido(fc)) return;
          if (!estado && cerrada) return cambiar(() => Object.assign(o.cotizacion, ui.leer(fc)), 'Valores corregidos');
          Object.assign(o.cotizacion, ui.leer(fc));
          let mensaje = 'Cotización guardada';
          if (estado) {
            if (!o.items.length) return ui.aviso('Agrega conceptos antes de cotizar.', true);
            o.cotizacion.estado = estado;
            o.cotizacion.fechaRespuesta = datos.ahora();
            const como = respuesta ? ` (${respuesta.medio}: «${respuesta.texto}»)` : '';
            if (respuesta && estado !== 'enviada') o.cotizacion.respuesta = { fecha: o.cotizacion.fechaRespuesta, medio: respuesta.medio, texto: respuesta.texto };
            if (estado === 'enviada') { o.cotizacion.fechaEnvio = datos.ahora(); datos.cambiarEstado(o, 'cotizado', 'Cotización enviada al cliente' + (respuesta && respuesta.medio ? ' por ' + respuesta.medio : '')); }
            if (estado === 'aprobada') datos.cambiarEstado(o, 'aprobado', `Cliente aprobó ${pesos(logica.totales(o, iva).total)}${como}`);
            if (estado === 'rechazada') datos.cambiarEstado(o, 'listo', 'Cliente rechazó la cotización. Equipo para devolver' + como);
            mensaje = 'Cotización ' + estado;
          }
          await guardar(mensaje);
        };
        fc.onsubmit = (ev) => { ev.preventDefault(); guardarCot(); };
        /* Enviar el diagnóstico y la cotización por WhatsApp y dejarla marcada como enviada, en un solo toque. */
        al('[data-enviar-wa]', () => {
          if (!ui.valido(fc)) return;
          if (!o.items.length) return ui.aviso('Agrega conceptos antes de cotizar.', true);
          Object.assign(o.cotizacion, ui.leer(fc));
          const hayDiagnostico = !!(o.diagnostico && (o.diagnostico.causa || o.diagnostico.hallazgos));
          const enlace = enlaceCliente({ momento: 'cotizado' });
          if (!enlace) return ui.aviso('El cliente no tiene un celular válido.', true);
          window.open(enlace, '_blank', 'noopener'); // debe abrirse de inmediato, dentro del toque
          if (!hayDiagnostico) ui.aviso('Ojo: todavía no escribiste el diagnóstico; el mensaje lleva solo el valor.', true);
          guardarCot('enviada', { medio: 'WhatsApp', texto: '' });
        });
        /* Aprobada / Rechazada: se anota cómo respondió el cliente. */
        const registrarRespuesta = (estado) => ui.ventana({
          titulo: estado === 'aprobada' ? 'Cliente aprobó la cotización' : 'Cliente rechazó la cotización',
          cuerpo: `<div class="rejilla">${selector('¿Cómo respondió?', 'medio', ['WhatsApp', 'Llamada', 'En persona', 'Otro'], 'WhatsApp')}
            ${campo('Qué contestó', 'texto', estado === 'aprobada' ? 'OK' : 'NO', 'required', 'ancho')}</div>
            <p class="interno" style="margin-top:8px">Queda guardado con la fecha y la hora como constancia.</p>`,
          boton: estado === 'aprobada' ? 'Marcar aprobada' : 'Marcar rechazada',
          alGuardar: (v) => guardarCot(estado, { medio: v.medio, texto: v.texto })
        });
        al('[data-cot]', (b) => (b.dataset.cot === 'enviada' ? guardarCot('enviada', { medio: '', texto: '' }) : registrarRespuesta(b.dataset.cot)));
        al('#pagar', () => ui.ventana({
          titulo: 'Registrar pago',
          cuerpo: `<div class="rejilla">${ui.campoDinero('Valor ($) *', 'monto', t.saldo > 0 ? t.saldo : '', 'required')}${selector('Medio', 'metodo', datos.METODOS, 'Efectivo')}${campo('Nota', 'nota', '', '', 'ancho')}</div>`,
          alGuardar: async (v) => { o.pagos.push(Object.assign({ id: datos.id(), fecha: datos.ahora() }, v)); await guardar('Pago registrado'); }
        }));
        al('[data-anular]', (b) => ui.ventana({
          titulo: 'Anular pago', cuerpo: campo('Motivo *', 'motivo', '', 'required'), boton: 'Anular', peligro: true,
          alGuardar: async (v) => { Object.assign(o.pagos.find((p) => p.id === b.dataset.anular), { anulado: datos.ahora(), motivoAnulacion: v.motivo }); await guardar('Pago anulado'); }
        }));
      },

      async evidencias() {
        let fotos = await datos.fotosDe(o.id);
        cuerpo.innerHTML = FASES.map(([f, n]) => `<section class="card"><h2>${n}</h2><div data-fase="${f}"></div></section>`).join('');
        cuerpo.querySelectorAll('[data-fase]').forEach((div) => {
          const fase = div.dataset.fase;
          ui.evidencias(div, {
            lista: () => fotos.filter((x) => x.fase === fase),
            alAgregar: async (blob) => { await datos.guardarFoto({ ordenId: o.id, fase, blob }); fotos = await datos.fotosDe(o.id); },
            alQuitar: async (foto) => { await datos.borrarFoto(foto); fotos = await datos.fotosDe(o.id); }
          });
        });
      },

      documentos() {
        const docs = [
          ['ingreso', 'Ficha de entrada', 'Datos del cliente y del equipo, estado en que llega, fotos y firma.', true],
          ['cotizacion', 'Cotización', 'Diagnóstico, fotos del daño, conceptos, total y validez.', o.items.length > 0],
          ['salida', 'Ficha de salida', 'Trabajo realizado, pruebas, pagos, garantía, fotos y firma.', !!o.salida]
        ];
        /* Cada documento lleva el mensaje de su momento. */
        const momentos = { ingreso: { momento: 'recibido', adjunto: 'la ficha de entrada' }, cotizacion: { momento: 'cotizado', adjunto: 'la cotización' }, salida: { momento: o.estado, adjunto: 'la ficha de salida' } };
        const escribir = (k) => { const url = enlaceCliente({ momento: momentos[k].momento }); return url ? `<a class="btn sec" href="${esc(url)}" target="_blank" rel="noopener" data-mensaje="${k}">Enviar mensaje</a>` : ''; };
        cuerpo.innerHTML = `<div class="rejilla">${docs.map(([k, n, d, ok]) => `<section class="card"><h2>${n}</h2><p class="sub">${d}</p>
          ${ok ? `<div class="acciones"><button class="btn" data-doc="${k}" data-a="compartir">Compartir PDF</button>${escribir(k)}<button class="btn sec" data-doc="${k}" data-a="descargar">Descargar</button></div>`
            : `<p class="interno" style="margin-top:12px">${k === 'salida' ? 'Disponible al entregar el equipo.' : 'Primero agrega conceptos en "Costos y pagos".'}</p>`}</section>`).join('')}</div>`;
        const enlaceQr = location.origin + location.pathname + '#/orden/' + o.id;
        let qrSvg = '';
        try { qrSvg = window.TSI.qr.svg(enlaceQr); } catch (e) { console.error(e); }
        cuerpo.insertAdjacentHTML('beforeend', `<section class="card"><h2>Etiqueta con código QR</h2><div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
          <div style="width:130px;height:130px;border-radius:10px;overflow:hidden;flex:none">${qrSvg}</div>
          <div style="flex:1;min-width:200px"><p class="sub">Pégala en el equipo: al escanearla con el celular se abre esta orden. No lleva datos del cliente, solo el número, el equipo y la fecha.</p>
          <div class="acciones"><button class="btn" data-etq="compartir">Compartir etiqueta</button><button class="btn sec" data-etq="descargar">Descargar etiqueta</button></div></div></div></section>`);
        al('[data-etq]', async (b) => {
          b.disabled = true;
          try {
            const { blob, nombre } = window.TSI.pdf.etiqueta(o, cliente, negocio, enlaceQr);
            const archivo = new File([blob], nombre, { type: 'application/pdf' });
            if (b.dataset.etq === 'compartir' && navigator.canShare && navigator.canShare({ files: [archivo] })) await navigator.share({ files: [archivo], title: nombre });
            else { ui.descargar(blob, nombre); ui.aviso('Etiqueta descargada (70 x 45 mm)'); }
          } catch (e) {
            if (e.name !== 'AbortError') { console.error(e); ui.aviso('No se pudo crear la etiqueta: ' + e.message, true); }
          }
          b.disabled = false;
        });
        al('[data-doc]', async (b) => {
          b.disabled = true;
          try {
            const { blob, nombre } = await window.TSI.pdf.generar(b.dataset.doc, o, cliente, negocio, await datos.fotosDe(o.id));
            const archivo = new File([blob], nombre, { type: 'application/pdf' });
            if (b.dataset.a === 'compartir' && navigator.canShare && navigator.canShare({ files: [archivo] })) {
              try {
                await navigator.share({ files: [archivo], title: nombre, text: mensaje(momentos[b.dataset.doc]) });
              } catch (e) {
                /* En celulares lentos, armar el PDF puede tardar tanto que el sistema ya no deja compartir. */
                if (e.name !== 'NotAllowedError') throw e;
                ui.descargar(blob, nombre);
                ui.aviso('No se pudo abrir "Compartir": PDF descargado.');
              }
            } else {
              ui.descargar(blob, nombre);
              ui.aviso(b.dataset.a === 'compartir' ? 'Este equipo no permite compartir directo: PDF descargado.' : 'PDF descargado');
            }
          } catch (e) {
            if (e.name !== 'AbortError') { console.error(e); ui.aviso('No se pudo generar el PDF: ' + e.message, true); }
          }
          b.disabled = false;
        });
      },

      async entrega() {
        if (cerrada) {
          const s = o.salida;
          cuerpo.innerHTML = `<section class="card"><h2>Equipo ${o.estado === 'entregado' ? 'entregado' : 'devuelto sin reparar'}</h2><dl class="datos">
            <dt>Fecha</dt><dd>${fechaHora(s.fecha)}</dd><dt>Recibe</dt><dd>${esc(s.recibe)}</dd><dt>Trabajo realizado</dt><dd>${esc(s.trabajo)}</dd>
            <dt>Pruebas OK</dt><dd>${esc(s.pruebas.join(', ') || '—')}</dd><dt>Garantía</dt><dd>${s.garantiaDias ? s.garantiaDias + ' días' : 'Sin garantía'}</dd><dt>Saldo</dt><dd>${pesos(t.saldo)}</dd></dl>
            ${s.firma ? `<p style="margin:14px 0 6px" class="sub">Firma</p><img class="firma-img" src="${esc(s.firma)}" alt="Firma de quien recibe">` : ''}
            <div class="acciones"><a class="btn" href="#/orden/${esc(o.id)}/documentos">Ir a la ficha de salida</a></div></section>`;
          return;
        }
        let fotos = (await datos.fotosDe(o.id)).filter((f) => f.fase === 'salida');
        const trabajoSugerido = o.bitacora.map((b) => '• ' + b.texto).join('\n');
        cuerpo.innerHTML = `<form class="card" novalidate><h2>Salida del equipo</h2><div class="rejilla">
          ${selector('Resultado', 'resultado', [['entregado', 'Reparado / servicio terminado'], ['devuelto', 'Devuelto sin reparar']], o.cotizacion.estado === 'rechazada' ? 'devuelto' : 'entregado')}
          ${campo('Garantía (días)', 'garantiaDias', negocio.garantiaDias, 'type="number" min="0" step="1"')}
          ${area('Trabajo realizado *', 'trabajo', trabajoSugerido, 'required rows="5"')}
          <div class="ancho"><label>Pruebas verificadas con el cliente</label>${casillas('pruebas', window.TSI.catalogo.con('pruebas', datos.PRUEBAS), [], { clave: 'pruebas' })}</div>
          ${area('Observaciones y recomendaciones', 'observaciones')}
          <div class="ancho"><label>Evidencias de cómo se entrega</label><div id="ev"></div></div>
          ${campo('Nombre de quien recibe *', 'recibe', cliente.nombre, 'required')}
          ${campo('Cédula de quien recibe', 'recibeDoc', cliente.documento)}
          ${ui.campoDinero(`Pago al entregar ($) — saldo ${pesos(t.saldo)}`, 'pago', t.saldo > 0 ? t.saldo : '')}
          ${selector('Medio de pago', 'metodo', datos.METODOS, 'Efectivo')}
          <div class="ancho">${ui.htmlFirma('firma-salida', 'Firma de quien recibe')}</div></div>
          <div class="acciones"><button class="btn ok">Confirmar entrega</button></div></form>`;
        const f = cuerpo.querySelector('form');
        ui.evidencias(cuerpo.querySelector('#ev'), {
          lista: () => fotos,
          alAgregar: async (blob) => { fotos.push(await datos.guardarFoto({ ordenId: o.id, fase: 'salida', blob })); },
          alQuitar: async (foto, n) => { await datos.borrarFoto(foto); fotos.splice(n, 1); }
        });
        const firma = ui.activarFirma(cuerpo, 'firma-salida');
        const selResultado = f.elements.resultado;
        const ajustarPago = () => { const s = logica.totales(Object.assign({}, o, { estado: selResultado.value }), iva).saldo; f.elements.pago.value = ui.formatoDinero(s > 0 ? s : ''); f.elements.pago.closest('div').querySelector('label').textContent = `Pago al entregar ($) — saldo ${pesos(s)}`; };
        selResultado.onchange = ajustarPago;
        ajustarPago();
        f.onsubmit = async (ev) => {
          ev.preventDefault();
          if (!ui.valido(f)) return;
          const v = ui.leer(f);
          const saldo = logica.totales(Object.assign({}, o, { estado: v.resultado }), iva).saldo - v.pago;
          const detalle = saldo > 0 ? `Quedará un saldo pendiente de ${pesos(saldo)}.` : saldo < 0 ? `Hay ${pesos(-saldo)} a favor del cliente.` : 'La cuenta queda saldada.';
          if (!(await ui.confirmar('Confirmar salida', `${detalle} ${firma.valor() ? '' : 'No hay firma de quien recibe.'}`, 'Confirmar'))) return;
          const t2 = datos.ahora();
          if (v.pago > 0) o.pagos.push({ id: datos.id(), fecha: t2, monto: v.pago, metodo: v.metodo, nota: 'Pago a la entrega' });
          o.salida = { fecha: t2, trabajo: v.trabajo, pruebas: v.pruebas || [], observaciones: v.observaciones, garantiaDias: v.resultado === 'devuelto' ? 0 : v.garantiaDias, recibe: v.recibe, recibeDoc: v.recibeDoc, firma: firma.valor() };
          o.equipo.clave = '';
          datos.cambiarEstado(o, v.resultado, 'Recibe: ' + v.recibe);
          await datos.guardarOrden(o);
          ui.aviso('Salida registrada');
          location.replace(`#/orden/${o.id}/documentos`);
        };
      }
    };
    await paneles[actual]();
  };
})();
