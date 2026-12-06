/* Reglas del negocio, sin pantalla ni base de datos. Se prueban con Node (tests/). */
(function (raiz) {
  /* Se ve en Más (Ajustes). Al publicar: subir este número junto con CACHE_NAME en sw.js. */
  const VERSION = { numero: 23, fecha: '2026-12-05' };

  const ESTADOS = [
    { id: 'recibido', nombre: 'Recibido', color: '#4da6ff' },
    { id: 'diagnostico', nombre: 'En diagnóstico', color: '#a97aff' },
    { id: 'cotizado', nombre: 'Esperando aprobación', color: '#ffbe2e' },
    { id: 'aprobado', nombre: 'Aprobado', color: '#23e5c6' },
    { id: 'repuesto', nombre: 'Esperando repuesto', color: '#ff8a3d' },
    { id: 'reparacion', nombre: 'En reparación', color: '#35d6ff' },
    { id: 'listo', nombre: 'Listo para entregar', color: '#6dff9d' },
    { id: 'entregado', nombre: 'Entregado', color: '#a9bfd6' },
    { id: 'devuelto', nombre: 'Devuelto sin reparar', color: '#ff4d70' }
  ];
  const CERRADOS = ['entregado', 'devuelto'];

  const estadoInfo = (id) => ESTADOS.find((e) => e.id === id) || ESTADOS[0];
  const estaAbierta = (o) => !CERRADOS.includes(o.estado);
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

  /* Totales de una orden. Si la cotización fue rechazada y el equipo se devolvió,
     solo se cobra lo marcado como diagnóstico. */
  function totales(orden, ivaPorcentaje) {
    let items = orden.items || [];
    if (orden.estado === 'devuelto') items = items.filter((i) => i.tipo === 'diagnostico');
    const subtotal = items.reduce((s, i) => s + num(i.cantidad) * num(i.precio), 0);
    const costo = items.reduce((s, i) => s + num(i.cantidad) * num(i.costo), 0);
    const cot = orden.cotizacion || {};
    const descuento = Math.min(Math.max(num(cot.descuento), 0), subtotal);
    const base = subtotal - descuento;
    const iva = cot.aplicaIva ? Math.round(base * num(ivaPorcentaje == null ? 19 : ivaPorcentaje) / 100) : 0;
    const total = base + iva;
    const pagado = (orden.pagos || []).filter((p) => !p.anulado).reduce((s, p) => s + num(p.monto), 0);
    return { subtotal, descuento, iva, total, costo, utilidad: base - costo, pagado, saldo: total - pagado };
  }

  /* ===== Mensajes al cliente (WhatsApp), según el momento de la orden ===== */
  const plata = (v) => (v < 0 ? '-' : '') + '$' + Math.abs(Math.round(v || 0)).toLocaleString('es-CO');
  const dia = (d, conAnio) => d.toLocaleDateString('es-CO', Object.assign({ day: 'numeric', month: 'long' }, conAnio ? { year: 'numeric' } : {}));
  const frase = (texto) => {
    const s = String(texto || '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    return s.length > 220 ? s.slice(0, 219).trim() + '…' : s.replace(/[.;,\s]+$/, '') + '.';
  };

  /* momento: un estado de la orden (por defecto, el actual). adjunto: "la cotización", etc. */
  function mensajeCliente(o, { cliente = '', negocio = {}, momento = o.estado, adjunto = '' } = {}) {
    const cot = o.cotizacion || {}, d = o.diagnostico || {}, s = o.salida || {};
    if (momento === 'cotizado' && cot.estado === 'aprobada') momento = 'aprobado';
    const sinReparar = cot.estado === 'rechazada';
    /* Con la cotización rechazada solo se cobra el diagnóstico, aunque el equipo siga en el taller. */
    const t = totales(Object.assign({}, o, { estado: momento === 'listo' && sinReparar ? 'devuelto' : momento }), negocio.ivaPorcentaje);
    const equipo = [o.equipo.tipo, o.equipo.marca, o.equipo.modelo].filter(Boolean).join(' ');
    const ref = `${equipo} (orden ${o.numero})`;
    const pendiente = t.saldo > 0 ? `Saldo pendiente: ${plata(t.saldo)}.` : '';
    const partes = [];
    let pregunta = '';

    if (momento === 'recibido') {
      const promesa = o.ingreso && o.ingreso.fechaPromesa;
      partes.push(`Recibimos tu ${ref}. Te avisamos cuando tengamos el diagnóstico.`,
        promesa ? `Entrega estimada: ${dia(new Date(promesa + 'T00:00:00'))}.` : '',
        t.pagado ? `Abono recibido: ${plata(t.pagado)}.` : '');
    } else if (momento === 'diagnostico') {
      partes.push(`Estamos revisando tu ${ref}. Pronto te contamos qué tiene y cuánto cuesta.`);
    } else if (momento === 'cotizado') {
      const hallado = frase(d.causa || d.hallazgos), consejo = frase(d.recomendacion);
      partes.push(`Ya revisamos tu ${ref}.`, hallado && `Encontramos: ${hallado}`, consejo && `Recomendamos: ${consejo}`);
      if (!t.total) partes.push('Pronto te enviamos el valor.');
      else {
        partes.push(`Valor: ${plata(t.total)}${t.pagado ? `, saldo: ${plata(t.saldo)}` : ''}.`);
        if (!sinReparar) {
          partes.push(`La cotización es válida por ${cot.validezDias || negocio.validezDias || 8} días.`);
          pregunta = '¿Autorizas el trabajo? Responde SÍ o NO.';
        }
      }
    } else if (momento === 'aprobado') {
      partes.push(`Quedó aprobado el trabajo en tu ${ref}${t.total ? ` por ${plata(t.total)}` : ''}. Te avisamos cuando esté listo.`);
    } else if (momento === 'repuesto') {
      partes.push(`Estamos esperando un repuesto para tu ${ref}. Apenas llegue seguimos y te avisamos.`);
    } else if (momento === 'reparacion') {
      partes.push(`Ya estamos trabajando en tu ${ref}. Te avisamos cuando esté listo.`);
    } else if (momento === 'listo') {
      partes.push(sinReparar ? `Puedes recoger tu ${ref}; queda sin reparar.` : `Tu ${ref} ya está listo para recoger.`,
        t.total ? `Total: ${plata(t.total)}${t.pagado ? `, abonado: ${plata(t.pagado)}` : ''}.` : '', pendiente);
    } else if (momento === 'entregado') {
      let garantia = '';
      if (s.garantiaDias && s.fecha) {
        const vence = new Date(s.fecha);
        vence.setDate(vence.getDate() + s.garantiaDias);
        garantia = `Garantía: ${s.garantiaDias} días, hasta el ${dia(vence, true)}.`;
      }
      partes.push(`Entregamos tu ${ref}. ¡Gracias por confiar en nosotros!`, garantia, pendiente);
    } else {
      partes.push(`Entregamos tu ${ref} sin reparar.`, pendiente);
    }

    const nombre = String(cliente).trim().split(/\s+/)[0];
    return [`Hola${nombre ? ' ' + nombre : ''}, te escribe ${negocio.nombre || 'el taller'}.`, ...partes, adjunto && `Te comparto ${adjunto}.`, pregunta]
      .filter(Boolean).join(' ');
  }


  /* ===== Garantías y mantenimientos (equipos ya entregados) ===== */
  const aLocal = (iso) => new Date(String(iso).slice(0, 10) + 'T12:00:00');
  const aDia = (f) => `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
  const sumaDias = (iso, n) => { const f = aLocal(iso); f.setDate(f.getDate() + n); return aDia(f); };
  const sumaMeses = (iso, n) => { const f = aLocal(iso); const d = f.getDate(); f.setDate(1); f.setMonth(f.getMonth() + n); f.setDate(Math.min(d, new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate())); return aDia(f); };
  const diasEntre = (desde, hasta) => Math.round((aLocal(hasta) - aLocal(desde)) / 86400000);

  /* Estado de garantía y próximo mantenimiento de cada equipo entregado.
     garantia: vigente | por_vencer (quedan pocos días) | vencida | sin. Los avisos ya enviados se guardan en la orden (salida.garantiaAvisada, salida.mantenimientoAvisado). */
  function garantias(ordenes, hoy, { mantenimientoMeses = 6, porVencerDias = 30, avisoMantenimientoDias = 15 } = {}) {
    const lista = [];
    for (const o of ordenes) {
      const s = o.salida;
      if (o.borrado || o.estado !== 'entregado' || !s || !s.fecha) continue;
      const base = String(s.fecha).slice(0, 10), dias = num(s.garantiaDias);
      const vence = dias > 0 ? sumaDias(base, dias) : '';
      const restan = vence ? diasEntre(hoy, vence) : null;
      const garantia = !vence ? 'sin' : restan < 0 ? 'vencida' : restan <= porVencerDias ? 'por_vencer' : 'vigente';
      const meses = num(mantenimientoMeses);
      const avisado = s.mantenimientoAvisado ? String(s.mantenimientoAvisado).slice(0, 10) : '';
      const desde = avisado && avisado > base ? avisado : base;
      const proximo = meses > 0 ? sumaMeses(desde, meses) : '';
      const mantRestan = proximo ? diasEntre(hoy, proximo) : null;
      lista.push({
        orden: o, entrega: base, vence, restan, garantia, proximo, mantRestan,
        avisarGarantia: garantia === 'por_vencer' && !s.garantiaAvisada,
        avisarMantenimiento: mantRestan !== null && mantRestan <= avisoMantenimientoDias
      });
    }
    return lista.sort((a, b) => (a.vence || '9999').localeCompare(b.vence || '9999'));
  }

  /* Mensaje para WhatsApp: tipo "garantia" o "mantenimiento". */
  function mensajeRecordatorio(it, { cliente = '', negocio = {}, tipo = 'garantia' } = {}) {
    const o = it.orden;
    const equipo = [o.equipo.tipo, o.equipo.marca, o.equipo.modelo].filter(Boolean).join(' ');
    const nombre = String(cliente).trim().split(/\s+/)[0];
    const saludo = `Hola${nombre ? ' ' + nombre : ''}, te escribe ${negocio.nombre || 'el taller'}.`;
    if (tipo === 'garantia') {
      const cuando = it.restan === 0 ? 'vence hoy' : `vence en ${it.restan} día${it.restan === 1 ? '' : 's'}`;
      return `${saludo} La garantía de tu ${equipo} (orden ${o.numero}) ${cuando}. Si notas algo raro con el equipo, escríbenos y lo revisamos antes de que termine.`;
    }
    return `${saludo} Ya va siendo hora del mantenimiento preventivo de tu ${equipo} (orden ${o.numero}): limpieza y revisión para que siga funcionando bien. ¿Te agendamos una cita?`;
  }

  /* ===== Formulario del cliente: el cliente lo llena y lo envía por WhatsApp; el taller lo pega y se llenan los datos ===== */
  const CAMPOS_SOLICITUD = [['fecha', 'Fecha'], ['hora', 'Hora'], ['nombre', 'Nombre'], ['documento', 'Documento'], ['telefono', 'Celular'], ['direccion', 'Dirección'], ['barrio', 'Barrio'], ['correo', 'Correo'], ['necesita', 'Necesita'], ['tipo', 'Equipo'], ['marca', 'Marca'], ['modelo', 'Modelo'],
    ['falla', 'Falla'], ['detalle', 'Detalle'], ['enciende', 'Enciende'], ['trae', 'Trae'], ['respaldo', 'Información importante'], ['cuando', 'Disponibilidad']];
  const sinTildes = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  function armarSolicitud(d, taller = '') {
    const limpio = (v) => String(v == null ? '' : v).replace(/\s*\n+\s*/g, ' ').trim();
    return [`SOLICITUD DE SERVICIO${taller ? ' - ' + taller : ''}`,
      ...CAMPOS_SOLICITUD.filter(([k]) => limpio(d[k])).map(([k, etiqueta]) => `${etiqueta}: ${limpio(d[k])}`),
      '', 'Autorizo el uso de mis datos solo para gestionar este servicio (Ley 1581 de 2012).'].join('\n');
  }
  /* Devuelve los campos que reconoce, o null si el texto no parece una solicitud. */
  function leerSolicitud(texto) {
    const porEtiqueta = new Map(CAMPOS_SOLICITUD.map(([k, e]) => [sinTildes(e), k]));
    const r = {};
    for (const linea of String(texto || '').split(/\r?\n/)) {
      const i = linea.indexOf(':');
      if (i < 1) continue;
      const clave = porEtiqueta.get(sinTildes(linea.slice(0, i)).replace(/^[*_\s-]+|[*_\s]+$/g, ''));
      const valor = linea.slice(i + 1).replace(/[*_]/g, '').trim();
      if (clave && valor && !r[clave]) r[clave] = valor;
    }
    return r.nombre && Object.keys(r).length >= 3 ? r : null;
  }

  /* Mes local "AAAA-MM" de una fecha ISO. */
  function mesDe(iso) {
    if (!iso) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso.slice(0, 7);
    const d = new Date(iso);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function mesesHasta(mes, cantidad) {
    let [a, m] = mes.split('-').map(Number);
    const lista = [];
    for (let i = 0; i < cantidad; i++) {
      lista.unshift(a + '-' + String(m).padStart(2, '0'));
      m--;
      if (m === 0) { m = 12; a--; }
    }
    return lista;
  }

  /* Ventas = órdenes cerradas en el mes (fecha de salida).
     Recaudo = pagos recibidos en el mes, sin importar la orden. */
  function estadisticaMes(ordenes, mes, ivaPorcentaje) {
    const r = { mes, ingresos: 0, entregas: 0, ventas: 0, costo: 0, utilidad: 0, recaudo: 0, promedio: 0, porMetodo: {}, porTipo: {}, cerradas: [] };
    let conCobro = 0;
    for (const o of ordenes) {
      if (o.borrado) continue;
      if (mesDe(o.ingreso && o.ingreso.fecha) === mes) r.ingresos++;
      for (const p of o.pagos || []) {
        if (!p.anulado && mesDe(p.fecha) === mes) {
          r.recaudo += num(p.monto);
          r.porMetodo[p.metodo] = (r.porMetodo[p.metodo] || 0) + num(p.monto);
        }
      }
      if (!estaAbierta(o) && o.salida && mesDe(o.salida.fecha) === mes) {
        const t = totales(o, ivaPorcentaje);
        if (o.estado === 'entregado') r.entregas++;
        r.ventas += t.total;
        r.costo += t.costo;
        r.utilidad += t.utilidad;
        if (t.total > 0) conCobro++;
        const tipo = (o.equipo && o.equipo.tipo) || 'Otro';
        r.porTipo[tipo] = (r.porTipo[tipo] || 0) + t.total;
        r.cerradas.push(o);
      }
    }
    r.promedio = conCobro ? Math.round(r.ventas / conCobro) : 0;
    return r;
  }

  /* Consecutivo por dispositivo: TSI-P0001, TSI-M0001... */
  function siguienteNumero(ordenes, letra) {
    const re = new RegExp('^TSI-' + letra + '(\\d+)$');
    let max = 0;
    for (const o of ordenes) {
      const m = re.exec(o.numero || '');
      if (m) max = Math.max(max, Number(m[1]));
    }
    return 'TSI-' + letra + String(max + 1).padStart(4, '0');
  }

  /* ===== Unión de datos entre dispositivos ===== */
  const masNuevo = (a, b) => (String(b.actualizado || '') > String(a.actualizado || '') ? b : a);

  function unirListas(vieja, nueva, eliminados) {
    const mapa = new Map();
    for (const x of vieja || []) mapa.set(x.id, x);
    for (const x of nueva || []) {
      const previo = mapa.get(x.id);
      const junto = Object.assign({}, previo, x);
      if (previo && previo.anulado && !x.anulado) { junto.anulado = previo.anulado; junto.motivoAnulacion = previo.motivoAnulacion; }
      mapa.set(x.id, junto);
    }
    return [...mapa.values()]
      .filter((x) => !eliminados.has(x.id))
      .sort((a, b) => String(a.fecha || '').localeCompare(String(b.fecha || '')));
  }

  /* Gana la versión más reciente de la orden, pero las listas (pagos, bitácora,
     historial, costos) se unen para no perder lo anotado en el otro dispositivo. */
  function unirOrden(a, b) {
    const nueva = masNuevo(a, b);
    const vieja = nueva === a ? b : a;
    const eliminados = new Set([...(a.eliminados || []), ...(b.eliminados || [])]);
    const r = Object.assign({}, nueva, { eliminados: [...eliminados] });
    for (const campo of ['pagos', 'bitacora', 'historial', 'items']) r[campo] = unirListas(vieja[campo], nueva[campo], eliminados);
    if (a.borrado || b.borrado) r.borrado = a.borrado || b.borrado; // una orden eliminada no revive
    return r;
  }

  /* Texto comparable de un dato: no importa el orden de las propiedades ni de las listas. */
  const clave = (x) => (x && typeof x === 'object' && x.id ? String(x.id) : JSON.stringify(x));
  function ordenar(v) {
    if (Array.isArray(v)) return v.map(ordenar).sort((a, b) => (clave(a) < clave(b) ? -1 : clave(a) > clave(b) ? 1 : 0));
    if (v && typeof v === 'object') return Object.keys(v).sort().reduce((r, k) => { if (v[k] !== undefined) r[k] = ordenar(v[k]); return r; }, {});
    return v;
  }
  const comparable = (v) => JSON.stringify(ordenar(v));

  function numerosRepetidos(ordenes) {
    const vistos = new Set(), repetidos = new Set();
    for (const o of ordenes) {
      if (o.borrado) continue;
      if (vistos.has(o.numero)) repetidos.add(o.numero);
      vistos.add(o.numero);
    }
    return [...repetidos];
  }

  function unirColeccion(locales, remotos, combinar) {
    const mapa = new Map(locales.map((x) => [x.id, x]));
    const cambios = [];
    let nuevos = 0, actualizados = 0;
    for (const r of remotos) {
      const l = mapa.get(r.id);
      if (!l) { cambios.push(r); nuevos++; continue; }
      const res = combinar ? combinar(l, r) : masNuevo(l, r);
      if (res !== l && comparable(res) !== comparable(l)) { cambios.push(res); actualizados++; }
    }
    return { cambios, nuevos, actualizados };
  }

  /* Consultas: clientes que preguntaron por un servicio o una cotización, hayan dejado el equipo o no.
     Estados: pendiente (sin respuesta aún), concretada (se hizo el trabajo) y perdida (no siguió). */
  const ESTADOS_CONSULTA = [
    { id: 'pendiente', nombre: 'Pendiente', color: '#ffd166' },
    { id: 'concretada', nombre: 'Se concretó', color: '#6dff9d' },
    { id: 'perdida', nombre: 'No siguió', color: '#a9bfd6' }
  ];
  function resumenConsultas(consultas, mes) {
    const r = { contactos: 0, concretadas: 0, perdidas: 0, pendientes: 0, tasa: null, valorConcretado: 0 };
    for (const c of consultas) {
      if (c.borrado || mesDe(c.fecha) !== mes) continue;
      r.contactos++;
      if (c.estado === 'concretada') { r.concretadas++; r.valorConcretado += Number(c.valor) || 0; }
      else if (c.estado === 'perdida') r.perdidas++;
      else r.pendientes++;
    }
    if (r.contactos) r.tasa = Math.round(r.concretadas / r.contactos * 100);
    return r;
  }

  /* Gastos del mes y utilidad neta = utilidad bruta (sin IVA) menos los gastos del taller. */
  function resumenGastos(gastos, mes, utilidadBruta = 0) {
    const r = { total: 0, cantidad: 0, porCategoria: {}, utilidadNeta: utilidadBruta };
    for (const g of gastos) {
      if (g.borrado || mesDe(g.fecha) !== mes) continue;
      const m = Number(g.monto) || 0;
      r.total += m; r.cantidad++;
      const k = g.categoria || 'Otro';
      r.porCategoria[k] = (r.porCategoria[k] || 0) + m;
    }
    r.utilidadNeta = utilidadBruta - r.total;
    return r;
  }

  /* Inventario: la existencia no se guarda, se calcula = compras (entradas) menos lo usado en órdenes.
     Así dos equipos nunca se pisan y, si se quita el concepto de una orden, el repuesto vuelve solo. */
  function existencias(repuestos, compras, ordenes) {
    const vivas = ordenes.filter((o) => !o.borrado);
    return repuestos.filter((r) => !r.borrado).map((r) => {
      const movimientos = [];
      let entradas = 0, usado = 0;
      for (const c of compras) {
        if (c.borrado || c.repuestoId !== r.id) continue;
        const n = Number(c.cantidad) || 0;
        entradas += n;
        movimientos.push({ fecha: c.fecha || c.creado || '', tipo: 'entrada', cantidad: n, nota: c.nota || '' });
      }
      for (const o of vivas) {
        for (const i of o.items || []) {
          if (i.repuestoId !== r.id) continue;
          const n = Number(i.cantidad) || 0;
          usado += n;
          movimientos.push({ fecha: i.fecha || o.creado || '', tipo: 'uso', cantidad: -n, nota: o.numero, ordenId: o.id });
        }
      }
      movimientos.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
      const existencia = entradas - usado, minimo = Number(r.minimo) || 0;
      return Object.assign({}, r, { entradas, usado, existencia, movimientos, bajo: minimo > 0 && existencia <= minimo, valor: Math.max(0, existencia) * (Number(r.costo) || 0) });
    });
  }

  const api = { armarSolicitud, leerSolicitud, CAMPOS_SOLICITUD, garantias, mensajeRecordatorio, sumaDias, sumaMeses, existencias, resumenGastos, ESTADOS_CONSULTA, resumenConsultas, VERSION, mensajeCliente, ESTADOS, CERRADOS, estadoInfo, estaAbierta, totales, mesDe, mesesHasta, estadisticaMes, siguienteNumero, unirOrden, unirColeccion, masNuevo, comparable, numerosRepetidos };
  raiz.TSI = raiz.TSI || {};
  raiz.TSI.logica = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
