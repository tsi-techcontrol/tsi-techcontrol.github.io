/* Clientes, estadística mensual y ajustes. */
(function () {
  const { logica, datos, ui, vistas } = window.TSI;
  const { esc, pesos, campo, area } = ui;

  const formCliente = (c, alListo) => ui.ventana({
    titulo: c.id ? 'Editar cliente' : 'Cliente nuevo',
    cuerpo: `<div class="rejilla">${campo('Nombre o empresa *', 'nombre', c.nombre, 'required', 'ancho')}${campo('Cédula / NIT', 'documento', c.documento)}${campo('Celular / WhatsApp *', 'telefono', c.telefono, 'required inputmode="tel"')}
      ${campo('Correo', 'correo', c.correo, 'type="email"')}${campo('Dirección', 'direccion', c.direccion)}${area('Notas', 'notas', c.notas)}</div>`,
    alGuardar: async (v) => { const g = await datos.guardarCliente(Object.assign(c, v)); ui.aviso('Cliente guardado'); alListo(g); }
  });

  vistas.clientes = async (raiz) => {
    const { ordenes, clientes, negocio } = await vistas.contexto();
    const lista = [...clientes.values()];
    raiz.innerHTML = `<div class="cabecera"><div><h1>Clientes</h1><div class="sub">${lista.length} registrados</div></div><button class="btn" id="nuevo">Cliente nuevo</button></div>
      <div class="filtros"><input type="search" id="buscar" placeholder="Buscar por nombre, celular o documento…" aria-label="Buscar cliente"></div><div class="lista" id="resultado"></div>`;
    const pintar = () => {
      const q = raiz.querySelector('#buscar').value.toLowerCase();
      raiz.querySelector('#resultado').innerHTML = lista.filter((c) => [c.nombre, c.telefono, c.documento].join(' ').toLowerCase().includes(q)).map((c) => {
        const suyas = ordenes.filter((o) => o.clienteId === c.id);
        const total = suyas.filter((o) => !logica.estaAbierta(o)).reduce((s, o) => s + logica.totales(o, negocio.ivaPorcentaje).total, 0);
        return `<a class="fila" href="#/cliente/${esc(c.id)}"><div style="min-width:0"><b>${esc(c.nombre)}</b><div class="sub">${esc([c.telefono, c.documento, c.correo].filter(Boolean).join(' · '))}</div></div>
          <div class="der"><b>${pesos(total)}</b><span class="sub">${suyas.length} orden(es)</span></div></a>`;
      }).join('') || '<div class="vacio">Sin clientes para mostrar.</div>';
    };
    raiz.querySelector('#buscar').oninput = pintar;
    raiz.querySelector('#nuevo').onclick = () => formCliente({}, (g) => { location.hash = '#/cliente/' + g.id; });
    pintar();
  };

  /* Consultas: quién preguntó por un servicio o cotización y en qué terminó. */
  const CANALES = ['WhatsApp', 'Llamada', 'En el local', 'Redes sociales', 'Otro'];
  const formConsulta = (c, alListo) => ui.ventana({
    titulo: c.id ? 'Editar consulta' : 'Consulta nueva',
    cuerpo: `<div class="rejilla">${campo('Nombre o empresa *', 'nombre', c.nombre, 'required', 'ancho')}${campo('Celular / WhatsApp', 'telefono', c.telefono, 'inputmode="tel"')}
      ${campo('Qué pidió o qué equipo es *', 'asunto', c.asunto, 'required', 'ancho')}
      ${ui.selector('Por dónde llegó', 'canal', CANALES, c.canal || 'WhatsApp')}${campo('Fecha', 'fecha', c.fecha || ui.hoy(), 'type="date"')}
      ${ui.campoDinero('Valor cotizado aproximado', 'valor', c.valor)}
      ${ui.selector('Cómo va', 'estado', logica.ESTADOS_CONSULTA.map((e) => [e.id, e.nombre]), c.estado || 'pendiente')}
      ${area('Notas (por ejemplo, por qué no siguió)', 'nota', c.nota)}</div>`,
    alGuardar: async (v) => { const g = await datos.guardarConsulta(Object.assign(c, v, { valor: Number(v.valor) || 0 })); ui.aviso('Consulta guardada'); alListo(g); }
  });

  vistas.consultas = async (raiz, mesPedido) => {
    const [lista, negocio] = await Promise.all([datos.consultas(), datos.negocio()]);
    const hoyMes = logica.mesDe(ui.hoy());
    const mes = /^\d{4}-\d{2}$/.test(mesPedido || '') ? mesPedido : hoyMes;
    const r = logica.resumenConsultas(lista, mes);
    const delMes = lista.filter((c) => logica.mesDe(c.fecha) === mes);
    raiz.innerHTML = `<div class="cabecera"><div><h1>Consultas</h1><div class="sub">${ui.nombreMes(mes)} · clientes que preguntaron y en qué terminó</div></div>
        <div class="acciones" style="margin:0"><div><label for="mes">Mes</label><input type="month" id="mes" value="${mes}"></div><button class="btn" id="nueva">Consulta nueva</button></div></div>
      <div class="nota"><span>¿Un cliente te escribe? Mándale el formulario para que llene sus datos, o pega aquí lo que te envió.</span><span class="acciones" style="margin:0"><button class="btn mini sec" id="form-enviar">Enviar formulario</button><button class="btn mini" id="form-pegar">Pegar solicitud</button></span></div>
      <div class="kpis">
        <div class="kpi"><small>Te contactaron</small><strong>${r.contactos}</strong><em>consultas del mes</em></div>
        <div class="kpi"><small>Se concretaron</small><strong>${r.concretadas}</strong><em>${r.valorConcretado ? pesos(r.valorConcretado) + ' cotizado' : 'trabajos hechos'}</em></div>
        <div class="kpi"><small>Efectividad</small><strong>${r.tasa === null ? '—' : r.tasa + '%'}</strong><em>concretadas / contactos</em></div>
        <div class="kpi"><small>Pendientes</small><strong>${r.pendientes}</strong><em>${r.perdidas} no siguieron</em></div></div>
      <div class="filtros"><select id="ver" aria-label="Ver"><option value="">Todas</option>${logica.ESTADOS_CONSULTA.map((e) => `<option value="${e.id}">${esc(e.nombre)}</option>`).join('')}</select></div>
      <div class="lista" id="resultado"></div>`;
    const pintar = () => {
      const ver = raiz.querySelector('#ver').value;
      raiz.querySelector('#resultado').innerHTML = delMes.filter((c) => !ver || (c.estado || 'pendiente') === ver).map((c) => {
        const e = logica.ESTADOS_CONSULTA.find((x) => x.id === c.estado) || logica.ESTADOS_CONSULTA[0];
        const wa = ui.enlaceWhatsApp(c.telefono, `Hola ${String(c.nombre).split(' ')[0]}, te escribe ${negocio.nombre}. Te escribo por tu consulta: ${c.asunto}.`);
        return `<div class="fila" data-id="${esc(c.id)}"><div style="min-width:0"><b>${esc(c.nombre)}</b>
            <div class="sub">${esc(c.asunto)}</div><div class="sub">${esc([c.canal, ui.fecha(c.fecha), c.telefono, c.valor ? pesos(c.valor) : ''].filter(Boolean).join(' · '))}</div>${c.nota ? `<div class="sub">${esc(c.nota)}</div>` : ''}</div>
          <div class="der"><span class="chip" style="--c:${e.color}"><i></i>${esc(e.nombre)}</span>
            <div class="acciones" style="margin:6px 0 0">${c.estado !== 'concretada' ? '<button class="btn mini" data-a="concretada">Se concretó</button>' : ''}${c.estado !== 'perdida' ? '<button class="btn mini sec" data-a="perdida">No siguió</button>' : ''}${wa ? `<a class="btn mini sec" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<button class="btn mini sec" data-a="editar">Editar</button></div></div></div>`;
      }).join('') || '<div class="vacio">No hay consultas con ese criterio en este mes.</div>';
    };
    raiz.querySelector('#resultado').onclick = async (ev) => {
      const b = ev.target.closest('[data-a]');
      if (!b) return;
      const c = lista.find((x) => x.id === b.closest('[data-id]').dataset.id);
      if (b.dataset.a === 'editar') return formConsulta(c, () => window.TSI.app.pintar(true));
      c.estado = b.dataset.a;
      await datos.guardarConsulta(c);
      window.TSI.app.pintar(true);
    };
    raiz.querySelector('#form-enviar').onclick = () => window.TSI.solicitudes.enviar(negocio);
    raiz.querySelector('#form-pegar').onclick = () => window.TSI.solicitudes.pegar((r) => formConsulta(window.TSI.solicitudes.comoConsulta(r), () => window.TSI.app.pintar(true)));
    raiz.querySelector('#ver').onchange = pintar;
    raiz.querySelector('#mes').onchange = (ev) => { if (ev.target.value) location.replace('#/consultas/' + ev.target.value); };
    raiz.querySelector('#nueva').onclick = () => formConsulta({}, () => window.TSI.app.pintar(true));
    pintar();
  };

  /* Gastos del taller y utilidad neta del mes. */
  const formGasto = (g, alListo) => ui.ventana({
    titulo: g.id ? 'Editar gasto' : 'Gasto nuevo',
    cuerpo: `<div class="rejilla">${campo('En qué se gastó *', 'concepto', g.concepto, 'required', 'ancho')}${ui.campoDinero('Valor ($) *', 'monto', g.monto, 'required')}
      ${campo('Fecha', 'fecha', g.fecha || ui.hoy(), 'type="date" required')}${ui.selector('Tipo de gasto', 'categoria', datos.CATEGORIAS_GASTO, g.categoria || 'Otro', 'ancho')}
      ${area('Nota', 'nota', g.nota)}</div>
      <p class="interno" style="margin-top:8px">Los repuestos de una orden ya se descuentan en esa orden ("Mi costo"); aquí van los gastos generales del taller.</p>`,
    alGuardar: async (v) => { await datos.guardarGasto(Object.assign(g, v, { monto: Number(v.monto) || 0 })); ui.aviso('Gasto guardado'); alListo(); }
  });

  vistas.gastos = async (raiz, mesPedido) => {
    const [lista, { ordenes, negocio }] = await Promise.all([datos.gastos(), vistas.contexto()]);
    const hoyMes = logica.mesDe(ui.hoy());
    const mes = /^\d{4}-\d{2}$/.test(mesPedido || '') ? mesPedido : hoyMes;
    const e = logica.estadisticaMes(ordenes, mes, negocio.ivaPorcentaje);
    const r = logica.resumenGastos(lista, mes, e.utilidad);
    const delMes = lista.filter((g) => logica.mesDe(g.fecha) === mes);
    const reparto = Object.entries(r.porCategoria).sort((a, b) => b[1] - a[1]);
    const max = reparto.length ? reparto[0][1] : 1;
    raiz.innerHTML = `<div class="cabecera"><div><h1>Gastos</h1><div class="sub">${ui.nombreMes(mes)} · lo que gasta el taller para funcionar</div></div>
        <div class="acciones" style="margin:0"><div><label for="mes">Mes</label><input type="month" id="mes" value="${mes}"></div><button class="btn" id="nuevo">Gasto nuevo</button></div></div>
      <div class="kpis">
        <div class="kpi"><small>Utilidad bruta</small><strong>${pesos(e.utilidad)}</strong><em>ventas menos costo de repuestos</em></div>
        <div class="kpi"><small>Gastos del mes</small><strong>${pesos(r.total)}</strong><em>${r.cantidad} gasto(s)</em></div>
        <div class="kpi"><small>Utilidad neta</small><strong style="${r.utilidadNeta < 0 ? 'color:#ff8a8a' : ''}">${pesos(r.utilidadNeta)}</strong><em>${r.utilidadNeta < 0 ? 'el mes va en pérdida' : 'lo que realmente te queda'}</em></div></div>
      <div class="dos"><section class="card"><h2>Gastos por tipo</h2>${reparto.map(([n, v]) => `<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:10px"><span>${esc(n)}</span><b>${pesos(v)}</b></div><div class="medidor" style="width:${v / max * 100}%"></div></div>`).join('') || '<p class="sub">Sin gastos este mes.</p>'}</section>
      <section class="card"><h2>Detalle</h2><div class="lista" id="resultado">${delMes.map((g) => `<div class="fila" data-id="${esc(g.id)}"><div style="min-width:0"><b>${esc(g.concepto)}</b>
        <div class="sub">${esc([ui.fecha(g.fecha), g.categoria].filter(Boolean).join(' · '))}</div>${g.nota ? `<div class="sub">${esc(g.nota)}</div>` : ''}</div>
        <div class="der"><b>${pesos(g.monto)}</b><div class="acciones" style="margin:6px 0 0"><button class="btn mini sec" data-a="editar">Editar</button><button class="btn mini peligro" data-a="quitar" aria-label="Quitar">✕</button></div></div></div>`).join('') || '<div class="vacio">Aún no anotas gastos en este mes.</div>'}</div></section></div>
      <p class="interno">La utilidad neta es una cifra de apoyo: parte de la utilidad bruta (sin IVA) y resta lo que anotes aquí.</p>`;
    raiz.querySelector('#resultado').onclick = async (ev) => {
      const b = ev.target.closest('[data-a]');
      if (!b) return;
      const g = lista.find((x) => x.id === b.closest('[data-id]').dataset.id);
      if (b.dataset.a === 'editar') return formGasto(g, () => window.TSI.app.pintar(true));
      if (!(await ui.confirmar('Quitar gasto', `Se quitará "${g.concepto}" por ${pesos(g.monto)}.`, 'Quitar'))) return;
      g.borrado = datos.ahora();
      await datos.guardarGasto(g);
      window.TSI.app.pintar(true);
    };
    raiz.querySelector('#mes').onchange = (ev) => { if (ev.target.value) location.replace('#/gastos/' + ev.target.value); };
    raiz.querySelector('#nuevo').onclick = () => formGasto({}, () => window.TSI.app.pintar(true));
  };

  /* Inventario de repuestos: la existencia se calcula (entradas menos lo usado en órdenes). */
  const formRepuesto = (r, alListo) => ui.ventana({
    titulo: r.id ? 'Editar repuesto' : 'Repuesto nuevo',
    cuerpo: `<div class="rejilla">${campo('Nombre del repuesto *', 'nombre', r.nombre, 'required placeholder="Ej: Batería Lenovo L19C3PF0"', 'ancho')}
      ${ui.campoDinero('Mi costo (unidad)', 'costo', r.costo)}${ui.campoDinero('Precio al cliente (unidad)', 'precio', r.precio)}
      ${campo('Avisar cuando queden', 'minimo', r.minimo || '', 'type="number" min="0" step="1" inputmode="numeric" placeholder="Ej: 2"')}
      ${r.id ? '' : campo('Cuántos tienes hoy', 'inicial', '', 'type="number" min="0" step="1" inputmode="numeric"')}</div>`,
    alGuardar: async (v) => {
      const inicial = Number(v.inicial) || 0;
      delete v.inicial;
      const g = await datos.guardarRepuesto(Object.assign(r, v, { costo: Number(v.costo) || 0, precio: Number(v.precio) || 0, minimo: Number(v.minimo) || 0 }));
      if (inicial > 0) await datos.guardarCompra({ repuestoId: g.id, cantidad: inicial, costo: g.costo, fecha: ui.hoy(), nota: 'Existencia inicial' });
      ui.aviso('Repuesto guardado'); alListo();
    }
  });
  const formEntrada = (r, alListo) => ui.ventana({
    titulo: 'Entrada: ' + r.nombre,
    cuerpo: `<div class="rejilla">${campo('Cantidad que llegó *', 'cantidad', '', 'type="number" step="1" required inputmode="numeric"')}${ui.campoDinero('Costo por unidad', 'costo', r.costo)}
      ${campo('Fecha', 'fecha', ui.hoy(), 'type="date" required')}${campo('Nota', 'nota', '', 'placeholder="Ej: compra a proveedor"')}</div>
      <p class="interno" style="margin-top:8px">Para corregir un error de conteo, escribe la cantidad en negativo (por ejemplo -1).</p>`,
    alGuardar: async (v) => {
      const n = Number(v.cantidad);
      if (!n) { ui.aviso('La cantidad no puede ser cero.', true); return false; }
      await datos.guardarCompra({ repuestoId: r.id, cantidad: n, costo: Number(v.costo) || 0, fecha: v.fecha, nota: v.nota });
      if (n > 0 && Number(v.costo) > 0 && Number(v.costo) !== r.costo) await datos.guardarRepuesto(Object.assign(r, { costo: Number(v.costo) }));
      ui.aviso('Entrada guardada'); alListo();
    }
  });

  vistas.inventario = async (raiz) => {
    const lista = await datos.inventario();
    const valor = lista.reduce((s, r) => s + r.valor, 0), bajos = lista.filter((r) => r.bajo).length;
    raiz.innerHTML = `<div class="cabecera"><div><h1>Inventario</h1><div class="sub">${lista.length} repuesto(s) · se descuenta solo al usarlos en una orden</div></div><button class="btn" id="nuevo">Repuesto nuevo</button></div>
      <div class="kpis"><div class="kpi"><small>Repuestos</small><strong>${lista.length}</strong><em>en el catálogo</em></div>
        <div class="kpi"><small>Por agotarse</small><strong style="${bajos ? 'color:#ffd166' : ''}">${bajos}</strong><em>en o bajo el mínimo</em></div>
        <div class="kpi"><small>Valor del inventario</small><strong>${pesos(valor)}</strong><em>a tu costo</em></div></div>
      <div class="filtros"><input type="search" id="buscar" placeholder="Buscar repuesto…" aria-label="Buscar repuesto"></div><div class="lista" id="resultado"></div>`;
    const pintar = () => {
      const q = raiz.querySelector('#buscar').value.toLowerCase();
      raiz.querySelector('#resultado').innerHTML = lista.filter((r) => String(r.nombre).toLowerCase().includes(q)).map((r) => {
        const estado = r.existencia <= 0 ? ['Agotado', '#ff8a8a'] : r.bajo ? ['Por agotarse', '#ffd166'] : ['Disponible', '#6dff9d'];
        return `<div class="fila" data-id="${esc(r.id)}" style="align-items:flex-start"><div style="min-width:0"><b>${esc(r.nombre)}</b>
          <div class="sub">Quedan <b>${r.existencia}</b>${r.minimo ? ` · avisar en ${r.minimo}` : ''} · costo ${pesos(r.costo)} · precio ${pesos(r.precio)}</div>
          <details><summary class="sub">Movimientos (${r.movimientos.length})</summary>${r.movimientos.map((m) => `<div class="sub">${m.tipo === 'entrada' ? '＋' : '－'} ${Math.abs(m.cantidad)} · ${esc(ui.fecha(String(m.fecha).slice(0, 10)))} · ${m.tipo === 'uso' ? `<a href="#/orden/${esc(m.ordenId)}">orden ${esc(m.nota)}</a>` : esc(m.nota || 'entrada')}</div>`).join('') || '<div class="sub">Sin movimientos.</div>'}</details></div>
          <div class="der"><span class="chip" style="--c:${estado[1]}"><i></i>${estado[0]}</span><div class="acciones" style="margin:6px 0 0"><button class="btn mini" data-a="entrada">Entró</button><button class="btn mini sec" data-a="editar">Editar</button><button class="btn mini peligro" data-a="quitar" aria-label="Quitar">✕</button></div></div></div>`;
      }).join('') || '<div class="vacio">Todavía no hay repuestos. Toca "Repuesto nuevo".</div>';
    };
    raiz.querySelector('#resultado').onclick = async (ev) => {
      const b = ev.target.closest('[data-a]');
      if (!b) return;
      const r = lista.find((x) => x.id === b.closest('[data-id]').dataset.id);
      const repintar = () => window.TSI.app.pintar(true);
      if (b.dataset.a === 'entrada') return formEntrada(r, repintar);
      if (b.dataset.a === 'editar') return formRepuesto(r, repintar);
      if (!(await ui.confirmar('Quitar repuesto', `Se quitará "${r.nombre}" del inventario. Las órdenes que ya lo usaron no cambian.`, 'Quitar'))) return;
      r.borrado = datos.ahora();
      await datos.guardarRepuesto(r);
      repintar();
    };
    raiz.querySelector('#buscar').oninput = pintar;
    raiz.querySelector('#nuevo').onclick = () => formRepuesto({}, () => window.TSI.app.pintar(true));
    pintar();
  };

  /* Catálogo de servicios: mano de obra y conceptos frecuentes con su precio, para cotizar con un toque en la orden. */
  const formServicio = (x, alListo) => {
    const grupos = [['', 'Todos los equipos'], ...Object.entries(window.TSI.catalogo.GRUPO_NOMBRES)];
    return ui.ventana({
      titulo: x.id ? 'Editar servicio' : 'Servicio nuevo',
      cuerpo: `<div class="rejilla">${campo('Nombre del servicio *', 'nombre', x.nombre, 'required placeholder="Ej: Cambio de pasta térmica"', 'ancho')}
        ${ui.selector('Tipo de concepto', 'clase', Object.entries(datos.TIPOS_ITEM), x.clase || 'mano')}${ui.selector('Para', 'para', grupos, x.para || '')}
        ${ui.campoDinero('Precio al cliente', 'precio', x.precio)}${ui.campoDinero('Mi costo', 'costo', x.costo)}</div>
        <p class="interno" style="margin-top:8px">Si lo dejas sin precio, la app te lo pedirá al agregarlo a una orden. El costo es privado.</p>`,
      alGuardar: async (v) => { await datos.guardarServicio(Object.assign(x, v)); ui.aviso('Servicio guardado'); alListo(); }
    });
  };

  vistas.opciones = async (raiz) => {
    const cat = window.TSI.catalogo;
    const lista = await datos.opciones();
    const grupos = Object.entries(cat.GRUPO_NOMBRES);
    const nombreGrupo = (p) => (p ? cat.GRUPO_NOMBRES[p] : 'Todos los equipos');
    raiz.innerHTML = `<div class="cabecera"><div><h1>Mis opciones</h1><div class="sub">Agrega tus propias frases a las listas de selección (también con el botón "+ Opción" dentro de cada lista)</div></div></div>
      <form class="card" id="nueva"><h2>Nueva opción</h2><div class="rejilla">
        ${ui.selector('Lista *', 'lista', Object.entries(cat.LISTAS), 'fallas')}
        <div id="para-caja">${ui.selector('Para qué equipos', 'para', [['', 'Todos los equipos'], ...grupos], '')}</div>
        ${campo('Opción *', 'nombre', '', 'required maxlength="80"', 'ancho')}</div>
        <div class="acciones"><button class="btn">Agregar</button></div></form>
      ${Object.entries(cat.LISTAS).map(([clave, titulo]) => {
        const propias = lista.filter((o) => o.lista === clave);
        return `<section class="card"><h2>${esc(titulo)} <span class="sub">${propias.length} propia(s)</span></h2><div class="lista">${propias.map((o) => `<div class="fila" data-id="${esc(o.id)}"><div><b>${esc(o.nombre)}</b><div class="sub">${esc(nombreGrupo(o.para))}</div></div><button class="btn mini peligro" data-q aria-label="Quitar">✕</button></div>`).join('') || '<div class="vacio">Aún no agregas opciones propias aquí.</div>'}</div></section>`;
      }).join('')}`;
    const f = raiz.querySelector('#nueva');
    const ajustar = () => { raiz.querySelector('#para-caja').style.display = cat.LISTAS_GLOBALES.includes(f.elements.lista.value) ? 'none' : ''; };
    f.elements.lista.onchange = ajustar; ajustar();
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      if (!ui.valido(f)) return;
      const v = ui.leer(f), nombre = String(v.nombre).trim();
      if (lista.some((o) => o.lista === v.lista && String(o.nombre).toLowerCase() === nombre.toLowerCase() && (o.para || '') === (cat.LISTAS_GLOBALES.includes(v.lista) ? '' : v.para || ''))) return ui.aviso('Esa opción ya existe.', true);
      await datos.guardarOpcion({ nombre, lista: v.lista, para: cat.LISTAS_GLOBALES.includes(v.lista) ? '' : v.para || '' });
      ui.aviso('Opción agregada');
      window.TSI.app.pintar(true);
    };
    raiz.onclick = async (ev) => {
      const b = ev.target.closest('[data-q]');
      if (!b) return;
      const o = lista.find((x) => x.id === b.closest('[data-id]').dataset.id);
      if (!(await ui.confirmar('Quitar opción', `Se quitará "${o.nombre}" de la lista. Los trabajos ya guardados no cambian.`, 'Quitar'))) return;
      o.borrado = datos.ahora();
      await datos.guardarOpcion(o);
      window.TSI.app.pintar(true);
    };
  };

  vistas.garantias = async (raiz) => {
    const [ordenes, clientesLista, negocio] = await Promise.all([datos.ordenes(), datos.clientes(), datos.negocio()]);
    const clientes = new Map(clientesLista.map((c) => [c.id, c]));
    const lista = logica.garantias(ordenes, ui.hoy(), { mantenimientoMeses: negocio.mantenimientoMeses });
    const porAvisar = lista.filter((x) => x.avisarGarantia || x.avisarMantenimiento);
    const ETIQ = { vigente: ['Vigente', '#6dff9d'], por_vencer: ['Por vencer', '#ffd166'], vencida: ['Vencida', '#a9bfd6'], sin: ['Sin garantía', '#a9bfd6'] };
    const fila = (x) => {
      const o = x.orden, c = clientes.get(o.clienteId) || {}, e = ETIQ[x.garantia];
      const notas = [];
      if (x.vence) notas.push(x.garantia === 'vencida' ? `venció el ${ui.fecha(x.vence)}` : `vence el ${ui.fecha(x.vence)} (${x.restan} día${x.restan === 1 ? '' : 's'})`);
      if (x.proximo) notas.push(x.mantRestan <= 0 ? `mantenimiento atrasado desde el ${ui.fecha(x.proximo)}` : `mantenimiento el ${ui.fecha(x.proximo)}`);
      const botones = [];
      if (x.avisarGarantia) botones.push(`<a class="btn mini" data-av="garantia" data-id="${esc(o.id)}" href="#">Avisar garantía</a>`);
      if (x.avisarMantenimiento) botones.push(`<a class="btn mini sec" data-av="mantenimiento" data-id="${esc(o.id)}" href="#">Avisar mantenimiento</a>`);
      return `<div class="fila"><div><b><a href="#/orden/${esc(o.id)}">${esc(o.numero)}</a> · ${esc(c.nombre || '')}</b><div class="sub">${esc(ui.equipoTexto(o))}</div><div class="sub">${esc(notas.join(' · '))}</div></div>
        <div class="der"><span class="chip" style="--c:${e[1]}"><i></i>${e[0]}</span><div class="acciones" style="margin:6px 0 0">${botones.join('')}</div></div></div>`;
    };
    raiz.innerHTML = `<div class="cabecera"><div><h1>Garantías y mantenimientos</h1><div class="sub">${lista.length} equipos entregados · ${porAvisar.length} por avisar · mantenimiento cada ${Number(negocio.mantenimientoMeses) || 0} meses (se cambia en Ajustes)</div></div></div>
      <section class="card"><h2>Por avisar al cliente</h2><div class="lista">${porAvisar.map(fila).join('') || '<div class="vacio">Nada por avisar por ahora.</div>'}</div></section>
      <section class="card"><h2>Todos los equipos entregados</h2><div class="lista">${lista.map(fila).join('') || '<div class="vacio">Aún no hay equipos entregados.</div>'}</div></section>`;
    raiz.querySelectorAll('[data-av]').forEach((b) => {
      b.onclick = async (ev) => {
        ev.preventDefault();
        const x = lista.find((i) => i.orden.id === b.dataset.id), c = clientes.get(x.orden.clienteId) || {};
        const tipo = b.dataset.av;
        const url = ui.enlaceWhatsApp(c.telefono, logica.mensajeRecordatorio(x, { cliente: c.nombre, negocio, tipo }));
        if (!url) return ui.aviso('El cliente no tiene celular registrado.', true);
        window.open(url, '_blank', 'noopener');
        if (await ui.confirmar('¿Ya se lo enviaste?', 'Si lo enviaste, se marca como avisado y deja de aparecer en la lista de pendientes.', 'Sí, ya lo envié')) {
          const o = x.orden;
          if (tipo === 'garantia') o.salida.garantiaAvisada = datos.ahora(); else o.salida.mantenimientoAvisado = ui.hoy();
          await datos.guardarOrden(o);
          window.TSI.app.pintar(true);
        }
      };
    });
  };

  vistas.servicios = async (raiz) => {
    const lista = await datos.servicios();
    const nombres = window.TSI.catalogo.GRUPO_NOMBRES;
    raiz.innerHTML = `<div class="cabecera"><div><h1>Servicios</h1><div class="sub">${lista.length} servicio(s) · para cotizar con un toque desde la orden</div></div>
        <div class="acciones" style="margin:0"><button class="btn sec" id="sugeridos">Cargar sugeridos y precios</button><button class="btn sec" id="lista-precios">Lista de precios (PDF)</button><button class="btn" id="nuevo">Servicio nuevo</button></div></div>
      <div class="filtros"><input type="search" id="buscar" placeholder="Buscar servicio…" aria-label="Buscar servicio"></div><div class="lista" id="resultado"></div>`;
    const pintar = () => {
      const q = raiz.querySelector('#buscar').value.toLowerCase();
      raiz.querySelector('#resultado').innerHTML = lista.filter((x) => String(x.nombre).toLowerCase().includes(q)).map((x) => `<div class="fila" data-id="${esc(x.id)}"><div style="min-width:0"><b>${esc(x.nombre)}</b>
        <div class="sub">${esc(datos.TIPOS_ITEM[x.clase] || '')} · ${esc(x.para ? nombres[x.para] : 'Todos los equipos')}</div></div>
        <div class="der"><b>${x.precio ? pesos(x.precio) : 'sin precio'}</b><div class="acciones" style="margin:6px 0 0"><button class="btn mini sec" data-a="editar">Editar</button><button class="btn mini peligro" data-a="quitar" aria-label="Quitar">✕</button></div></div></div>`).join('')
        || '<div class="vacio">Todavía no hay servicios.<br>Toca "Cargar sugeridos" para empezar con una lista de servicios comunes y ponerles tu precio.</div>';
    };
    const repintar = () => window.TSI.app.pintar(true);
    raiz.querySelector('#resultado').onclick = async (ev) => {
      const b = ev.target.closest('[data-a]');
      if (!b) return;
      const x = lista.find((y) => y.id === b.closest('[data-id]').dataset.id);
      if (b.dataset.a === 'editar') return formServicio(x, repintar);
      if (!(await ui.confirmar('Quitar servicio', `Se quitará "${x.nombre}" del catálogo. Las órdenes que ya lo usaron no cambian.`, 'Quitar'))) return;
      x.borrado = datos.ahora();
      await datos.guardarServicio(x);
      repintar();
    };
    raiz.querySelector('#sugeridos').onclick = async () => {
      if (!(await ui.confirmar('Cargar sugeridos y precios', 'Se agregan los servicios comunes que te falten y se les pone un precio de referencia de mano de obra SOLO si aún no tienen precio. Son un punto de partida, no precios de mercado: revísalos y ajústalos a lo que cobras. Los precios que ya pusiste no se tocan.', 'Cargar'))) return;
      const r = await datos.cargarServiciosSugeridos(true);
      ui.aviso(r.nuevos || r.conPrecio ? `Listo: ${r.nuevos} servicio(s) nuevos y ${r.conPrecio} precio(s) de referencia. Ajústalos a tu mercado.` : 'Ya tienes todos los sugeridos con precio.');
      repintar();
    };
    raiz.querySelector('#lista-precios').onclick = async () => {
      const conPrecio = lista.filter((x) => Number(x.precio) > 0);
      if (!conPrecio.length) return ui.aviso('Primero ponle precio a tus servicios.', true);
      const { blob, nombre } = window.TSI.pdf.listaPrecios(conPrecio, await datos.negocio());
      const archivo = new File([blob], nombre, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) { try { await navigator.share({ files: [archivo], title: nombre }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      ui.descargar(blob, nombre); ui.aviso('Lista de precios descargada');
    };
    raiz.querySelector('#nuevo').onclick = () => formServicio({}, repintar);
    raiz.querySelector('#buscar').oninput = pintar;
    pintar();
  };

  vistas.cliente = async (raiz, id) => {
    const { ordenes, clientes, negocio } = await vistas.contexto();
    const c = clientes.get(id);
    if (!c) { raiz.innerHTML = '<div class="vacio">Cliente no encontrado.</div>'; return; }
    const suyas = ordenes.filter((o) => o.clienteId === id);
    const wa = ui.enlaceWhatsApp(c.telefono, `Hola ${c.nombre.split(' ')[0]}, te escribe ${negocio.nombre}.`);
    raiz.innerHTML = `<div class="cabecera"><div><div class="sub"><a href="#/clientes">Clientes</a></div><h1>${esc(c.nombre)}</h1></div>
        <div class="acciones" style="margin:0">${wa ? `<a class="btn sec" href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}<button class="btn sec" id="editar">Editar</button><a class="btn" href="#/recibir/${esc(id)}">Recibir equipo</a></div></div>
      <section class="card"><dl class="datos"><dt>Documento</dt><dd>${esc(c.documento || '—')}</dd><dt>Celular</dt><dd>${esc(c.telefono || '—')}</dd><dt>Correo</dt><dd>${esc(c.correo || '—')}</dd><dt>Dirección</dt><dd>${esc(c.direccion || '—')}</dd><dt>Notas</dt><dd>${esc(c.notas || '—')}</dd></dl></section>
      <section class="card"><h2>Historial de servicios</h2><div class="lista">${suyas.map((o) => ui.filaOrden(o, clientes, negocio.ivaPorcentaje)).join('') || '<div class="vacio">Todavía no tiene órdenes.</div>'}</div></section>`;
    raiz.querySelector('#editar').onclick = () => formCliente(c, () => window.TSI.app.pintar(true));
  };

  /* Una sola serie (ventas por mes): barras de un color, rótulo en el mayor y el actual, detalle al pasar o tocar. */
  function grafica(caja, serie, elegido, alElegir) {
    const A = Math.max(320, caja.clientWidth), H = 230, izq = 58, der = 6, arriba = 22, abajo = 24;
    const maximo = Math.max(...serie.map((s) => s.ventas), 1);
    const base = Math.pow(10, Math.floor(Math.log10(maximo)));
    const tope = [1, 2, 4, 5, 10].map((m) => m * base).find((v) => v >= maximo);
    const paso = (A - izq - der) / serie.length, ancho = Math.min(28, paso - 6);
    const y = (v) => arriba + (H - arriba - abajo) * (1 - v / tope);
    const corto = (v) => (v >= 1e6 ? '$' + (v / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' M' : v >= 1e3 ? '$' + Math.round(v / 1e3) + ' mil' : '$' + Math.round(v));
    const mayor = serie.reduce((a, b) => (b.ventas > a.ventas ? b : a));
    let s = [0, 0.5, 1].map((p) => `<line class="rej" x1="${izq}" x2="${A - der}" y1="${y(tope * p)}" y2="${y(tope * p)}"/><text x="${izq - 8}" y="${y(tope * p) + 4}" text-anchor="end">${corto(tope * p)}</text>`).join('');
    serie.forEach((m, i) => {
      const x = izq + paso * i + (paso - ancho) / 2, top = y(m.ventas), fondo = y(0), r = Math.min(4, fondo - top);
      s += `<rect class="zona ${m.mes === elegido ? 'sel' : ''}" x="${izq + paso * i}" y="${arriba}" width="${paso}" height="${H - arriba - abajo}" data-i="${i}" tabindex="0" aria-label="${ui.nombreMes(m.mes)}: ${pesos(m.ventas)}"/>`;
      if (m.ventas > 0) s += `<path class="barra" pointer-events="none" d="M${x} ${fondo}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + ancho - r}Q${x + ancho} ${top} ${x + ancho} ${top + r}V${fondo}Z"/>`;
      if (m.ventas > 0 && (m === mayor || m.mes === elegido)) s += `<text x="${x + ancho / 2}" y="${top - 6}" text-anchor="middle" style="fill:var(--text)">${corto(m.ventas)}</text>`;
      if (paso > 34 || i % 2 === (serie.length - 1) % 2) s += `<text x="${x + ancho / 2}" y="${H - 6}" text-anchor="middle">${ui.nombreMes(m.mes, true)}</text>`;
    });
    caja.innerHTML = `<svg viewBox="0 0 ${A} ${H}" role="img" aria-label="Ventas de los últimos 12 meses">${s}</svg><div class="globo oculto"></div>`;
    const globo = caja.querySelector('.globo');
    caja.querySelectorAll('.zona').forEach((z) => {
      const m = serie[Number(z.dataset.i)];
      const ver = () => {
        const escala = caja.clientWidth / A;
        globo.innerHTML = `<b>${esc(ui.nombreMes(m.mes))}</b><br>Ventas ${pesos(m.ventas)}<br>${m.entregas} entrega(s)`;
        globo.classList.remove('oculto');
        const medio = (izq + paso * Number(z.dataset.i) + paso / 2) * escala;
        globo.style.left = Math.min(Math.max(medio, 80), caja.clientWidth - 80) + 'px';
        globo.style.top = Math.max(y(m.ventas) * escala - 8, 62) + 'px';
      };
      z.onpointerenter = z.onfocus = ver;
      z.onpointerleave = z.onblur = () => globo.classList.add('oculto');
      z.onclick = () => alElegir(m.mes);
    });
  }

  vistas.estadisticas = async (raiz, mesPedido) => {
    const { ordenes, clientes, negocio } = await vistas.contexto();
    const iva = negocio.ivaPorcentaje;
    const hoyMes = logica.mesDe(ui.hoy());
    const mes = /^\d{4}-\d{2}$/.test(mesPedido || '') ? mesPedido : hoyMes;
    const e = logica.estadisticaMes(ordenes, mes, iva);
    const g = logica.resumenGastos(await datos.gastos(), mes, e.utilidad);
    const previo = logica.estadisticaMes(ordenes, logica.mesesHasta(mes, 2)[0], iva);
    const serie = logica.mesesHasta(mes > hoyMes ? mes : hoyMes, 12).map((m) => logica.estadisticaMes(ordenes, m, iva));
    const cambio = previo.ventas ? Math.round((e.ventas - previo.ventas) / previo.ventas * 100) : null;
    const reparto = (obj) => {
      const filas = Object.entries(obj).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
      const max = filas.length ? filas[0][1] : 1;
      return filas.map(([n, v]) => `<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:10px"><span>${esc(n)}</span><b>${pesos(v)}</b></div><div class="medidor" style="width:${v / max * 100}%"></div></div>`).join('') || '<p class="sub">Sin datos este mes.</p>';
    };
    raiz.innerHTML = `<div class="cabecera"><div><h1>Estadística mensual</h1><div class="sub">${ui.nombreMes(mes)}</div></div>
        <div><label for="mes">Mes</label><input type="month" id="mes" value="${mes}"></div></div>
      <div class="kpis">
        <div class="kpi"><small>Ventas</small><strong>${pesos(e.ventas)}</strong><em>${cambio === null ? 'sin mes anterior' : `${cambio >= 0 ? '▲' : '▼'} ${Math.abs(cambio)}% vs. mes anterior`}</em></div>
        <div class="kpi"><small>Recaudado</small><strong>${pesos(e.recaudo)}</strong><em>dinero que entró</em></div>
        <div class="kpi"><small>Costo de repuestos</small><strong>${pesos(e.costo)}</strong><em>de lo vendido</em></div>
        <div class="kpi"><small>Utilidad bruta</small><strong>${pesos(e.utilidad)}</strong><em>sin IVA ni gastos fijos</em></div>
        <div class="kpi"><small>Equipos</small><strong>${e.ingresos} / ${e.entregas}</strong><em>ingresados / entregados</em></div>
        <div class="kpi"><small>Venta promedio</small><strong>${pesos(e.promedio)}</strong><em>por trabajo cobrado</em></div>
        <a class="kpi" href="#/gastos/${mes}"><small>Gastos del taller</small><strong>${pesos(g.total)}</strong><em>${g.cantidad} gasto(s) anotados</em></a>
        <a class="kpi" href="#/gastos/${mes}"><small>Utilidad neta</small><strong style="${g.utilidadNeta < 0 ? 'color:#ff8a8a' : ''}">${pesos(g.utilidadNeta)}</strong><em>bruta menos gastos</em></a></div>
      <section class="card"><h2>Exportar a Excel</h2>
        <p class="sub">Un solo archivo con hojas de resumen, órdenes, conceptos, pagos, gastos, consultas, inventario y clientes. <b>No va cifrado</b>: guárdalo en un lugar seguro. No incluye claves de equipos, firmas ni fotos.</p>
        <div class="acciones"><button class="btn" id="xl-mes">Exportar ${ui.nombreMes(mes)}</button><button class="btn sec" id="xl-todo">Exportar todo el historial</button></div></section>
      <section class="card"><h2>Reporte del mes en PDF</h2>
        <p class="sub">Resumen de ${ui.nombreMes(mes)}: ventas, gastos, utilidad neta, consultas, trabajos cerrados y repuestos por agotarse. Para guardar o enviar por WhatsApp.</p>
        <div class="acciones"><button class="btn" id="rep-compartir">Compartir PDF</button><button class="btn sec" id="rep-descargar">Descargar</button></div></section>
      <section class="card"><h2>Ventas de los últimos 12 meses <span class="sub">toca un mes para ver su detalle</span></h2><div class="grafica" id="grafica"></div>
        <details style="margin-top:14px"><summary class="sub">Ver como tabla</summary><div class="desliza"><table class="tabla"><thead><tr><th>Mes</th><th class="n">Entregas</th><th class="n">Ventas</th><th class="n">Recaudo</th><th class="n">Utilidad</th></tr></thead>
          <tbody>${[...serie].reverse().map((m) => `<tr><td>${ui.nombreMes(m.mes)}</td><td class="n">${m.entregas}</td><td class="n">${pesos(m.ventas)}</td><td class="n">${pesos(m.recaudo)}</td><td class="n">${pesos(m.utilidad)}</td></tr>`).join('')}</tbody></table></div></details></section>
      <div class="dos"><section class="card"><h2>Ventas por tipo de equipo</h2>${reparto(e.porTipo)}</section><section class="card"><h2>Recaudo por medio de pago</h2>${reparto(e.porMetodo)}</section></div>
      <section class="card"><h2>Trabajos cerrados en el mes</h2><div class="lista">${e.cerradas.map((o) => ui.filaOrden(o, clientes, iva)).join('') || '<div class="vacio">Aún no hay trabajos cerrados en este mes.</div>'}</div></section>`;
    const exportar = async (delMes) => {
      const [gastos, consultas, inventario] = await Promise.all([datos.gastos(), datos.consultas(), datos.inventario()]);
      const hojas = window.TSI.excel.hojasDelTaller({ ordenes, clientes, gastos, consultas, inventario, mes: delMes ? mes : null, iva });
      const bytes = window.TSI.excel.xlsx(hojas);
      ui.descargar(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `TSI-TechControl-${delMes ? mes : 'historial'}.xlsx`);
      ui.aviso('Excel creado (sin cifrar): guárdalo en un lugar seguro');
    };
    raiz.querySelector('#xl-mes').onclick = () => exportar(true);
    raiz.querySelector('#xl-todo').onclick = () => exportar(false);
    const reporte = async (compartir) => {
      const [consultas, inventario] = await Promise.all([datos.consultas(), datos.inventario()]);
      const { blob, nombre } = await window.TSI.pdf.reporteMensual({ mes, negocio, e, g, c: logica.resumenConsultas(consultas, mes),
        cerradas: e.cerradas.map((orden) => ({ orden, cliente: clientes.get(orden.clienteId) })), bajos: inventario.filter((r) => r.bajo) });
      const archivo = new File([blob], nombre, { type: 'application/pdf' });
      if (compartir && navigator.canShare && navigator.canShare({ files: [archivo] })) {
        try { await navigator.share({ files: [archivo], title: nombre }); return; } catch (x) { if (x.name === 'AbortError') return; }
      }
      ui.descargar(blob, nombre);
      ui.aviso(compartir ? 'Este equipo no permite compartir directo: PDF descargado.' : 'PDF descargado');
    };
    raiz.querySelector('#rep-compartir').onclick = () => reporte(true);
    raiz.querySelector('#rep-descargar').onclick = () => reporte(false);
    const ir = (m) => location.replace('#/estadisticas/' + m);
    raiz.querySelector('#mes').onchange = (ev) => { if (ev.target.value) ir(ev.target.value); };
    grafica(raiz.querySelector('#grafica'), serie, mes, ir);
  };

  vistas.ajustes = async (raiz) => {
    const [n, l] = await Promise.all([datos.negocio(), datos.local()]);
    raiz.innerHTML = `<div class="cabecera"><div><h1>Ajustes</h1><div class="sub">Seguridad, sincronización, negocio y respaldo</div></div>
        <span class="chip" id="version" style="--c:var(--accent)"><i></i>Versión ${logica.VERSION.numero} · ${ui.fecha(logica.VERSION.fecha)}</span></div>
      <section class="card"><h2>Accesos</h2><div class="acciones">
        <a class="btn sec" href="#/equipos">Equipos</a><a class="btn sec" href="#/clientes">Clientes</a><a class="btn sec" href="#/consultas">Consultas</a><a class="btn sec" href="#/gastos">Gastos</a><a class="btn sec" href="#/inventario">Inventario</a><a class="btn sec" href="#/servicios">Servicios</a><a class="btn sec" href="#/garantias">Garantías</a><a class="btn sec" href="#/opciones">Mis opciones</a><a class="btn sec" href="#/estadisticas">Ventas y estadística</a></div></section>
      <div id="t-seguridad"></div><div id="t-nube"></div>
      <section class="card"><h2>Respaldo y paso de datos entre PC y celular</h2>
        <p class="sub">El archivo va cifrado con AES-256. Al importarlo en otro dispositivo los datos se <b>unen</b>, no se reemplazan. Si olvidas la clave del respaldo no se puede recuperar.</p>
        <p class="sub" style="margin-top:8px">Último respaldo: ${ui.fechaHora(l.ultimoRespaldo)}</p>
        <div class="acciones"><button class="btn" id="exportar">Crear respaldo</button><button class="btn sec" id="importar">Importar respaldo</button></div></section>
      <form class="card" id="negocio"><h2>Datos del negocio (salen en los documentos)</h2><div class="rejilla">
        ${campo('Nombre *', 'nombre', n.nombre, 'required')}${campo('NIT / Cédula', 'nit', n.nit)}${campo('Teléfono / WhatsApp', 'telefono', n.telefono)}${campo('Correo', 'correo', n.correo)}
        ${campo('Dirección', 'direccion', n.direccion)}${campo('Ciudad', 'ciudad', n.ciudad)}${campo('Lema', 'lema', n.lema, '', 'ancho')}
        ${campo('Técnicos (separados por coma)', 'tecnicos', n.tecnicos, '', 'ancho')}
        ${campo('Garantía por defecto (días)', 'garantiaDias', n.garantiaDias, 'type="number" min="0"')}${campo('Validez de cotización (días)', 'validezDias', n.validezDias, 'type="number" min="1"')}
        ${campo('Mantenimiento: avisar cada (meses, 0 = no)', 'mantenimientoMeses', n.mantenimientoMeses, 'type="number" min="0" max="60"')}${campo('IVA (%)', 'ivaPorcentaje', n.ivaPorcentaje, 'type="number" min="0" max="100"')}${campo('Días para cobrar bodegaje', 'diasAbandono', n.diasAbandono, 'type="number" min="1"')}
        ${area('Condiciones de la ficha de entrada ({dias} = días de bodegaje)', 'condicionesIngreso', n.condicionesIngreso, 'rows="6"')}
        ${area('Condiciones de la cotización', 'condicionesCotizacion', n.condicionesCotizacion, 'rows="4"')}
        ${area('Condiciones de garantía (ficha de salida)', 'condicionesSalida', n.condicionesSalida, 'rows="4"')}</div>
        <div class="acciones"><button class="btn">Guardar ajustes</button></div></form>
      <form class="card" id="dispositivo"><h2>Este dispositivo</h2><div class="rejilla">${campo('Letra para numerar órdenes (distinta en cada equipo) *', 'letra', l.letra, 'required maxlength="2" pattern="[A-Za-z]{1,2}"')}</div>
        <p class="interno" style="margin-top:8px">La próxima orden de este dispositivo empezará por TSI-${esc(l.letra)}.</p><div class="acciones"><button class="btn sec">Guardar letra</button></div></form>`;

    window.TSI.paneles.seguridad(raiz.querySelector('#t-seguridad'));
    window.TSI.paneles.nube(raiz.querySelector('#t-nube'));

    const fn = raiz.querySelector('#negocio');
    fn.onsubmit = async (ev) => { ev.preventDefault(); if (!ui.valido(fn)) return; await datos.guardarNegocio(Object.assign(n, ui.leer(fn))); ui.aviso('Ajustes guardados'); };
    const fd = raiz.querySelector('#dispositivo');
    fd.onsubmit = async (ev) => { ev.preventDefault(); if (!ui.valido(fd)) return; l.letra = ui.leer(fd).letra.toUpperCase(); await datos.guardarLocal(l); ui.aviso('Letra guardada'); window.TSI.app.pintar(true); };

    raiz.querySelector('#exportar').onclick = () => ui.ventana({
      titulo: 'Crear respaldo cifrado', boton: 'Crear y descargar',
      cuerpo: `<div class="rejilla">${campo('Clave del respaldo (mínimo 8) *', 'clave', '', `${ui.tipoClave} required minlength="8"`, 'ancho')}${campo('Repite la clave *', 'clave2', '', `${ui.tipoClave} required`, 'ancho')}</div>`,
      alGuardar: async (v) => {
        if (v.clave.length < 8) { ui.aviso('La clave debe tener al menos 8 caracteres.', true); return false; }
        if (v.clave !== v.clave2) { ui.aviso('Las claves no coinciden.', true); return false; }
        ui.descargar(await window.TSI.respaldo.crear(v.clave), `TSI-TechControl-${ui.hoy()}.tsitc`);
        ui.aviso('Respaldo creado');
        window.TSI.app.pintar(true);
      }
    });
    raiz.querySelector('#importar').onclick = () => ui.ventana({
      titulo: 'Importar respaldo', boton: 'Importar y unir',
      cuerpo: `<div class="rejilla"><div class="ancho"><label>Archivo de respaldo *</label><input type="file" id="archivo" required></div>${campo('Clave del respaldo *', 'clave', '', `${ui.tipoClave} required`, 'ancho')}</div>`,
      alGuardar: async (v, form) => {
        const r = await window.TSI.respaldo.importar(form.querySelector('#archivo').files[0], v.clave);
        ui.aviso(`Listo: ${r.ordenes.nuevos} órdenes nuevas, ${r.ordenes.actualizados} actualizadas, ${r.fotos} fotos.`);
        window.TSI.app.pintar(true);
      }
    });
  };
})();
