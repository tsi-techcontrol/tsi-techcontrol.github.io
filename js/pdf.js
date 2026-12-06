/* Documentos PDF: ficha de entrada, cotización y ficha de salida. Se arman en el dispositivo. */
(function () {
  const { logica, datos, ui } = window.TSI;
  const PETROLEO = [5, 30, 44], MENTA = [18, 196, 178], AZUL = [78, 116, 255], SUAVE = [229, 243, 248], GRIS = [90, 108, 122];
  const M = 14;

  const aDataUrl = (blob) => new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => mal(r.error);
    r.readAsDataURL(blob);
  });

  /* Las fuentes estándar de PDF no tienen emojis ni símbolos fuera de Latin-1. */
  const limpio = (v) => String(v == null || v === '' ? '—' : v).replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–]/g, '-').replace(/•/g, '-').replace(/[^\x09\x0A\x20-\xFF—]/g, '');

  async function generar(tipo, o, cliente, n, fotos) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'letter' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const titulos = { ingreso: 'FICHA DE ENTRADA', cotizacion: 'COTIZACIÓN', salida: o.estado === 'devuelto' ? 'FICHA DE DEVOLUCIÓN' : 'FICHA DE SALIDA' };
    const t = logica.totales(o, n.ivaPorcentaje);
    let y = 0;

    let logo = null;
    try { logo = await aDataUrl(await (await fetch('img/logo-tsi.png')).blob()); } catch (e) { /* sin logo */ }

    const degradado = (alto, desde, a, b, pasos = 90) => {
      for (let i = 0; i < pasos; i++) {
        doc.setFillColor(...a.map((v, j) => Math.round(v + (b[j] - v) * i / (pasos - 1))));
        doc.rect(W * i / pasos, desde, W / pasos + 0.3, alto, 'F');
      }
    };
    degradado(31, 0, [4, 26, 34], [28, 40, 112]);
    degradado(1.4, 31, MENTA, AZUL);
    if (logo) doc.addImage(logo, 'PNG', M, 5, 21, 21, 'logo', 'FAST');
    doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
    doc.text(limpio(n.nombre), M + 26, 13);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8);
    doc.text(doc.splitTextToSize(limpio(n.lema), 90).slice(0, 2), M + 26, 18);
    doc.text(limpio([n.nit && 'NIT/CC ' + n.nit, n.telefono, n.correo].filter(Boolean).join('  |  ')), M + 26, 26.5);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(titulos[tipo], W - M, 13, { align: 'right' });
    doc.setFontSize(11); doc.text(o.numero, W - M, 20, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
    const fechaDoc = tipo === 'ingreso' ? o.ingreso.fecha : tipo === 'salida' ? o.salida.fecha : datos.ahora();
    doc.text(ui.fechaHora(fechaDoc), W - M, 26.5, { align: 'right' });
    y = 38;

    const espacio = (alto) => { if (y + alto > H - 18) { doc.addPage(); y = 18; } };
    const seccion = (texto) => {
      espacio(20);
      doc.setFillColor(...MENTA); doc.rect(M, y, 2.2, 5, 'F');
      doc.setTextColor(...PETROLEO); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
      doc.text(texto, M + 5, y + 4); y += 8;
    };
    const tabla = (opciones) => {
      doc.autoTable(Object.assign({ startY: y, margin: { left: M, right: M, bottom: 16 }, theme: 'grid', styles: { fontSize: 8.6, cellPadding: 2.2, lineColor: [198, 218, 230], lineWidth: 0.2, textColor: PETROLEO, overflow: 'linebreak' }, headStyles: { fillColor: PETROLEO, textColor: 255 } }, opciones));
      y = doc.lastAutoTable.finalY + 5;
    };
    const etiqueta = { fontStyle: 'bold', fillColor: SUAVE, cellWidth: 30 };
    const ficha = (pares) => {
      const filas = [];
      for (let i = 0; i < pares.length; i += 2) {
        const a = pares[i], b = pares[i + 1] || ['', ' '];
        filas.push([a[0], limpio(a[1]), b[0], limpio(b[1])]);
      }
      tabla({ body: filas, columnStyles: { 0: etiqueta, 2: etiqueta } });
    };
    const bloque = (pares) => {
      const filas = pares.filter((p) => p[1]).map((p) => [p[0], limpio(p[1])]);
      if (filas.length) tabla({ body: filas, columnStyles: { 0: etiqueta } });
    };
    const parrafo = (texto) => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); doc.setTextColor(...GRIS);
      for (const linea of limpio(texto).split('\n')) {
        for (const l of doc.splitTextToSize('- ' + linea, W - 2 * M)) { espacio(4); doc.text(l, M, y + 3); y += 3.7; }
      }
      y += 4;
    };

    seccion('Cliente');
    ficha([['Nombre', cliente.nombre], ['Documento', cliente.documento], ['Celular', cliente.telefono], ['Correo', cliente.correo], ['Dirección', cliente.direccion], ['Técnico', o.tecnico]]);
    seccion('Equipo');
    ficha([['Tipo', o.equipo.tipo], ['Marca', o.equipo.marca], ['Modelo', o.equipo.modelo], ['Serie', o.equipo.serie], ['Color', o.equipo.color], ['Ingreso', ui.fecha(o.ingreso.fecha)]]);

    const conceptos = (items) => {
      tabla({
        head: [['Descripción', 'Tipo', 'Cant.', 'Valor unit.', 'Total']],
        body: items.map((i) => [limpio(i.descripcion), datos.TIPOS_ITEM[i.tipo] || '', String(i.cantidad), ui.pesos(i.precio), ui.pesos(i.precio * i.cantidad)]),
        columnStyles: { 1: { cellWidth: 28 }, 2: { halign: 'right', cellWidth: 14 }, 3: { halign: 'right', cellWidth: 28 }, 4: { halign: 'right', cellWidth: 28 } }
      });
    };
    const resumen = (filas) => {
      espacio(filas.length * 6.5);
      tabla({ body: filas, margin: { left: W - M - 82, right: M }, tableWidth: 82, columnStyles: { 0: { fontStyle: 'bold', fillColor: SUAVE }, 1: { halign: 'right' } } });
    };
    const totalesBase = () => [['Subtotal', ui.pesos(t.subtotal)], ...(t.descuento ? [['Descuento', '-' + ui.pesos(t.descuento)]] : []), ...(t.iva ? [[`IVA ${n.ivaPorcentaje}%`, ui.pesos(t.iva)]] : []), ['TOTAL', ui.pesos(t.total)]];

    const galeria = async (fase, titulo) => {
      const lista = fotos.filter((f) => f.fase === fase);
      if (!lista.length) return;
      const ancho = (W - 2 * M - 8) / 3, alto = ancho * 0.75;
      espacio(alto + 16);
      seccion(`${titulo} (${lista.length})`);
      for (let i = 0; i < lista.length; i++) {
        const col = i % 3;
        if (col === 0) espacio(alto + 7);
        const url = await aDataUrl(lista[i].blob);
        const p = doc.getImageProperties(url);
        const k = Math.min(ancho / p.width, alto / p.height);
        const x = M + col * (ancho + 4);
        doc.setFillColor(...SUAVE); doc.rect(x, y, ancho, alto, 'F');
        doc.addImage(url, 'JPEG', x + (ancho - p.width * k) / 2, y + (alto - p.height * k) / 2, p.width * k, p.height * k);
        doc.setFontSize(6.5); doc.setTextColor(...GRIS); doc.text(ui.fechaHora(lista[i].fecha), x, y + alto + 3);
        if (col === 2 || i === lista.length - 1) y += alto + 7;
      }
      y += 2;
    };

    const firmas = (firmaCliente, nombreCliente) => {
      espacio(36);
      y += 4;
      if (firmaCliente) doc.addImage(firmaCliente, 'PNG', M, y, 60, 20, undefined, 'FAST');
      doc.setDrawColor(...PETROLEO); doc.line(M, y + 21, M + 76, y + 21); doc.line(W - M - 76, y + 21, W - M, y + 21);
      doc.setFontSize(8); doc.setTextColor(...PETROLEO); doc.setFont('helvetica', 'normal');
      doc.text(limpio(nombreCliente), M, y + 25); doc.text('Cliente', M, y + 29);
      doc.text(limpio(o.tecnico || n.nombre), W - M - 76, y + 25); doc.text(limpio('Por ' + n.nombre), W - M - 76, y + 29);
      y += 34;
    };

    if (tipo === 'ingreso') {
      seccion('Condición de ingreso');
      bloque([['Falla / solicitud', o.ingreso.falla], ['¿Enciende?', o.ingreso.enciende], ['Estado físico', o.ingreso.estadoFisico.join(', ') || 'Sin novedades marcadas'], ['Accesorios', o.ingreso.accesorios.join(', ') || 'Ninguno'], ['Información', o.ingreso.respaldoInfo], ['Observaciones', o.ingreso.observaciones], ['Entrega estimada', o.ingreso.fechaPromesa && ui.fecha(o.ingreso.fechaPromesa)]]);
      const abono = (o.pagos || []).filter((p) => !p.anulado && p.nota === 'Abono al ingreso').reduce((s, p) => s + p.monto, 0);
      if (abono) bloque([['Abono recibido', ui.pesos(abono)]]);
      await galeria('ingreso', 'Evidencias de recepción');
      seccion('Condiciones de recepción');
      parrafo(n.condicionesIngreso.replace('{dias}', n.diasAbandono));
      firmas(o.ingreso.firma, cliente.nombre);
    }

    if (tipo === 'cotizacion') {
      const d = o.diagnostico || {};
      seccion('Diagnóstico');
      bloque([['Solicitud', o.ingreso.falla], ['Hallazgos', d.hallazgos], ['Causa', d.causa], ['Recomendación', d.recomendacion]]);
      await galeria('diagnostico', 'Fotos del diagnóstico');
      seccion('Detalle de la cotización');
      conceptos(o.items);
      resumen(totalesBase().concat(t.pagado ? [['Abonado', ui.pesos(t.pagado)], ['Saldo', ui.pesos(t.saldo)]] : []));
      if (o.cotizacion.nota) bloque([['Nota', o.cotizacion.nota]]);
      seccion('Condiciones');
      parrafo(`Cotización válida por ${o.cotizacion.validezDias || n.validezDias} días.\n` + n.condicionesCotizacion);
      firmas('', cliente.nombre);
    }

    if (tipo === 'salida') {
      const s = o.salida;
      seccion('Trabajo realizado');
      bloque([['Diagnóstico', (o.diagnostico || {}).hallazgos], ['Trabajo', s.trabajo], ['Pruebas OK', s.pruebas.join(', ')], ['Observaciones', s.observaciones], ['Recibe', [s.recibe, s.recibeDoc].filter(Boolean).join(' - CC ')]]);
      const cobrados = o.estado === 'devuelto' ? o.items.filter((i) => i.tipo === 'diagnostico') : o.items;
      if (cobrados.length) { seccion('Liquidación'); conceptos(cobrados); }
      resumen(totalesBase().concat([['Pagado', ui.pesos(t.pagado)], ['Saldo', ui.pesos(t.saldo)]]));
      const pagos = (o.pagos || []).filter((p) => !p.anulado);
      if (pagos.length) tabla({ head: [['Fecha de pago', 'Medio', 'Valor']], body: pagos.map((p) => [ui.fechaHora(p.fecha), p.metodo, ui.pesos(p.monto)]), columnStyles: { 2: { halign: 'right' } } });
      await galeria('ingreso', 'Cómo se recibió');
      await galeria('salida', 'Cómo se entrega');
      if (s.garantiaDias) {
        const vence = new Date(s.fecha); vence.setDate(vence.getDate() + s.garantiaDias);
        seccion(`Garantía: ${s.garantiaDias} días (hasta ${ui.fecha(vence.toISOString())})`);
        parrafo(n.condicionesSalida);
      }
      parrafo('El cliente declara recibir el equipo y sus accesorios a satisfacción, salvo las observaciones anotadas.');
      firmas(s.firma, s.recibe);
    }

    const paginas = doc.getNumberOfPages();
    for (let i = 1; i <= paginas; i++) {
      doc.setPage(i);
      doc.setFontSize(7); doc.setTextColor(...GRIS); doc.setFont('helvetica', 'normal');
      doc.text(limpio([n.nombre, n.direccion, n.ciudad].filter(Boolean).join(' · ')), M, H - 8);
      doc.text(`${o.numero} · Página ${i} de ${paginas}`, W - M, H - 8, { align: 'right' });
    }
    const nombres = { ingreso: 'Entrada', cotizacion: 'Cotizacion', salida: 'Salida' };
    return { blob: doc.output('blob'), nombre: `${nombres[tipo]}-${o.numero}.pdf` };
  }

  /* Reporte mensual: resumen del mes para guardar o enviar. d = { mes, negocio, e (estadisticaMes), g (resumenGastos), c (resumenConsultas), cerradas: [{orden, cliente}], bajos: [repuestos] } */
  async function reporteMensual(d) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'letter' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const n = d.negocio, e = d.e, g = d.g, c = d.c, iva = n.ivaPorcentaje;
    let logo = null;
    try { logo = await aDataUrl(await (await fetch('img/logo-tsi.png')).blob()); } catch (x) { /* sin logo */ }
    const degradado = (alto, desde, a, b, pasos = 90) => {
      for (let i = 0; i < pasos; i++) {
        doc.setFillColor(...a.map((v, j) => Math.round(v + (b[j] - v) * i / (pasos - 1))));
        doc.rect(W * i / pasos, desde, W / pasos + 0.3, alto, 'F');
      }
    };
    degradado(31, 0, [4, 26, 34], [28, 40, 112]);
    degradado(1.4, 31, MENTA, AZUL);
    if (logo) doc.addImage(logo, 'PNG', M, 5, 21, 21, 'logo', 'FAST');
    doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
    doc.text(limpio(n.nombre), M + 26, 13);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8);
    doc.text(limpio([n.nit && 'NIT/CC ' + n.nit, n.telefono, n.correo].filter(Boolean).join('  |  ')), M + 26, 26.5);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('REPORTE MENSUAL', W - M, 13, { align: 'right' });
    doc.setFontSize(11); doc.text(limpio(ui.nombreMes(d.mes)), W - M, 20, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text('Creado ' + ui.fechaHora(datos.ahora()), W - M, 26.5, { align: 'right' });
    let y = 38;
    const espacio = (alto) => { if (y + alto > H - 18) { doc.addPage(); y = 18; } };
    const seccion = (texto) => {
      espacio(24);
      doc.setFillColor(...MENTA); doc.rect(M, y, 2.2, 5, 'F');
      doc.setTextColor(...PETROLEO); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
      doc.text(limpio(texto), M + 5, y + 4); y += 8;
    };
    const tabla = (o) => {
      doc.autoTable(Object.assign({ startY: y, margin: { left: M, right: M, bottom: 16 }, theme: 'grid', styles: { fontSize: 8.6, cellPadding: 2.2, lineColor: [198, 218, 230], lineWidth: 0.2, textColor: PETROLEO, overflow: 'linebreak' }, headStyles: { fillColor: PETROLEO, textColor: 255 } }, o));
      y = doc.lastAutoTable.finalY + 5;
    };
    const der = { halign: 'right' }, etiqueta = { fontStyle: 'bold', fillColor: SUAVE };
    const reparto = (obj) => Object.entries(obj).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => [limpio(k), ui.pesos(v)]);

    seccion('Resultado del mes');
    tabla({ body: [
      ['Ventas (trabajos cerrados)', ui.pesos(e.ventas)], ['Dinero recaudado', ui.pesos(e.recaudo)], ['Costo de repuestos', ui.pesos(e.costo)],
      ['Utilidad bruta (sin IVA)', ui.pesos(e.utilidad)], ['Gastos del taller', ui.pesos(g.total)], ['UTILIDAD NETA', ui.pesos(g.utilidadNeta)],
      ['Equipos ingresados / entregados', `${e.ingresos} / ${e.entregas}`], ['Venta promedio por trabajo cobrado', ui.pesos(e.promedio)]
    ], columnStyles: { 0: etiqueta, 1: der } });

    seccion('Consultas y cotizaciones pedidas');
    tabla({ body: [['Clientes que contactaron', String(c.contactos)], ['Se concretaron', `${c.concretadas}${c.tasa === null ? '' : ' (' + c.tasa + '%)'}`], ['No siguieron', String(c.perdidas)], ['Pendientes', String(c.pendientes)], ['Valor concretado', ui.pesos(c.valorConcretado)]], columnStyles: { 0: etiqueta, 1: der } });

    const porTipo = reparto(e.porTipo), porMetodo = reparto(e.porMetodo), porCat = reparto(g.porCategoria);
    if (porTipo.length) { seccion('Ventas por tipo de equipo'); tabla({ head: [['Tipo', 'Ventas']], body: porTipo, columnStyles: { 1: der } }); }
    if (porMetodo.length) { seccion('Recaudo por medio de pago'); tabla({ head: [['Medio', 'Recaudo']], body: porMetodo, columnStyles: { 1: der } }); }
    if (porCat.length) { seccion('Gastos por tipo'); tabla({ head: [['Tipo de gasto', 'Valor']], body: porCat, columnStyles: { 1: der } }); }

    seccion(`Trabajos cerrados (${d.cerradas.length})`);
    if (d.cerradas.length) {
      tabla({ head: [['Orden', 'Cliente', 'Equipo', 'Cerrado', 'Total']],
        body: d.cerradas.map(({ orden, cliente }) => [orden.numero, limpio(cliente && cliente.nombre), limpio([orden.equipo.tipo, orden.equipo.marca].filter(Boolean).join(' ')), ui.fecha(orden.salida.fecha), ui.pesos(logica.totales(orden, iva).total)]),
        columnStyles: { 3: { cellWidth: 26 }, 4: Object.assign({ cellWidth: 28 }, der) } });
    } else parrafoVacio('No hubo trabajos cerrados en este mes.');
    function parrafoVacio(t) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...GRIS); doc.text(t, M, y + 3); y += 9; }

    if (d.bajos.length) {
      seccion('Repuestos por agotarse');
      tabla({ head: [['Repuesto', 'Existencia', 'Avisar en']], body: d.bajos.map((r) => [limpio(r.nombre), String(r.existencia), String(Number(r.minimo) || 0)]), columnStyles: { 1: der, 2: der } });
    }
    const paginas = doc.getNumberOfPages();
    for (let i = 1; i <= paginas; i++) {
      doc.setPage(i);
      doc.setFontSize(7); doc.setTextColor(...GRIS); doc.setFont('helvetica', 'normal');
      doc.text(limpio([n.nombre, n.direccion, n.ciudad].filter(Boolean).join(' · ')), M, H - 8);
      doc.text(`Reporte ${d.mes} · Página ${i} de ${paginas}`, W - M, H - 8, { align: 'right' });
    }
    return { blob: doc.output('blob'), nombre: `Reporte-${d.mes}.pdf` };
  }

  /* Etiqueta 70 x 45 mm con código QR que abre la orden. No lleva datos personales: solo número, equipo y fecha. */
  function etiqueta(o, cliente, n, enlace) {
    const { jsPDF } = window.jspdf;
    const A = 70, B = 45;
    const doc = new jsPDF({ unit: 'mm', format: [A, B], orientation: 'landscape' });
    const m = window.TSI.qr.matriz(enlace), cant = m.length + 4, lado = 37, mod = lado / cant;
    doc.setFillColor(255); doc.rect(0, 0, A, B, 'F');
    doc.setFillColor(0);
    m.forEach((f, r) => f.forEach((x, c) => { if (x) doc.rect(4 + (c + 2) * mod, 4 + (r + 2) * mod, mod + 0.02, mod + 0.02, 'F'); }));
    const x0 = 4 + lado + 3;
    doc.setTextColor(...PETROLEO); doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
    doc.text(limpio(o.numero), x0, 12);
    doc.setFontSize(7.5); doc.setFont('helvetica', 'normal');
    const equipo = [o.equipo.tipo, o.equipo.marca, o.equipo.modelo].filter(Boolean).join(' ');
    doc.text(doc.splitTextToSize(limpio(equipo), A - x0 - 3).slice(0, 3), x0, 17);
    doc.text('Ingreso ' + ui.fecha(o.ingreso.fecha), x0, 29);
    doc.setFontSize(6.5); doc.setTextColor(...GRIS);
    doc.text(doc.splitTextToSize(limpio(n.nombre), A - x0 - 3).slice(0, 2), x0, 35);
    if (n.telefono) doc.text(limpio(n.telefono), x0, 41);
    return { blob: doc.output('blob'), nombre: `Etiqueta-${o.numero}.pdf` };
  }

  /* Lista de precios de servicios (mano de obra) para compartir con los clientes. */
  function listaPrecios(servicios, n) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'letter' });
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    for (let i = 0; i < 90; i++) {
      doc.setFillColor(...[4, 26, 34].map((v, j) => Math.round(v + ([28, 40, 112][j] - v) * i / 89)));
      doc.rect(W * i / 90, 0, W / 90 + 0.3, 28, 'F');
    }
    doc.setFillColor(...MENTA); doc.rect(0, 28, W, 1.2, 'F');
    doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(limpio(n.nombre), M, 13);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(limpio([n.telefono, n.correo, n.ciudad].filter(Boolean).join('  |  ')), M, 20);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text('LISTA DE PRECIOS', W - M, 13, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text('Actualizada ' + ui.fecha(datos.ahora()), W - M, 20, { align: 'right' });
    const nombres = window.TSI.catalogo.GRUPO_NOMBRES;
    const grupos = [['', 'Servicios para todos los equipos'], ...Object.entries(nombres)];
    let y = 36;
    for (const [g, titulo] of grupos) {
      const filas = servicios.filter((s) => (s.para || '') === g).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
      if (!filas.length) continue;
      if (y > H - 50) { doc.addPage(); y = 18; }
      doc.setFillColor(...MENTA); doc.rect(M, y, 2.2, 5, 'F');
      doc.setTextColor(...PETROLEO); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text(limpio(titulo), M + 5, y + 4); y += 7;
      doc.autoTable({ startY: y, margin: { left: M, right: M, bottom: 16 }, theme: 'grid', body: filas.map((s) => [limpio(s.nombre), ui.pesos(s.precio)]),
        styles: { fontSize: 9, cellPadding: 2.2, lineColor: [198, 218, 230], lineWidth: 0.2, textColor: PETROLEO }, columnStyles: { 1: { halign: 'right', cellWidth: 36, fontStyle: 'bold' } } });
      y = doc.lastAutoTable.finalY + 6;
    }
    if (y > H - 40) { doc.addPage(); y = 18; }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...GRIS);
    const nota = `Valores en pesos colombianos (COP), por mano de obra${n.ivaPorcentaje ? '; el IVA se cotiza aparte cuando aplica' : ''}. Los repuestos se cotizan según la referencia y la disponibilidad. El diagnóstico y el valor final se confirman antes de iniciar cualquier trabajo.`;
    doc.text(doc.splitTextToSize(limpio(nota), W - 2 * M), M, y + 2);
    const paginas = doc.getNumberOfPages();
    for (let i = 1; i <= paginas; i++) { doc.setPage(i); doc.setFontSize(7); doc.text(limpio([n.nombre, n.direccion, n.ciudad].filter(Boolean).join(' · ')), M, H - 8); doc.text(`Página ${i} de ${paginas}`, W - M, H - 8, { align: 'right' }); }
    return { blob: doc.output('blob'), nombre: 'Lista-de-precios.pdf' };
  }

  window.TSI.pdf = { generar, reporteMensual, etiqueta, listaPrecios };
})();
