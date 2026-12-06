/* Operaciones sobre clientes, órdenes, fotos y ajustes. */
(function () {
  const { db, logica } = window.TSI;
  const ahora = () => new Date().toISOString();
  const id = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

  const NEGOCIO_BASE = {
    id: 'negocio',
    nombre: 'TSI',
    lema: 'Soluciones integrales en seguridad electrónica y tecnología',
    nit: '',
    telefono: '310 756 7232',
    correo: 'tsi.techsecurity@gmail.com',
    direccion: '',
    ciudad: 'Bogotá y Cundinamarca',
    tecnicos: '',
    ivaPorcentaje: 19,
    garantiaDias: 90,
    validezDias: 8,
    diasAbandono: 60,
    mantenimientoMeses: 6,
    condicionesIngreso: [
      'El cliente declara ser propietario del equipo o estar autorizado para entregarlo.',
      'El diagnóstico puede revelar fallas adicionales; ningún trabajo con costo se hace sin aprobación.',
      'Se recomienda respaldar la información. El taller no responde por pérdida de datos derivada de la falla o del estado previo del equipo.',
      'Los equipos no reclamados después de {dias} días del aviso de entrega podrán generar costo de bodegaje.',
      'Los datos personales se usan únicamente para gestionar este servicio (Ley 1581 de 2012).'
    ].join('\n'),
    condicionesCotizacion: [
      'Valores en pesos colombianos (COP).',
      'Precios de repuestos sujetos a disponibilidad del proveedor.',
      'El trabajo inicia una vez aprobada la cotización.'
    ].join('\n'),
    condicionesSalida: [
      'La garantía cubre únicamente el trabajo realizado y los repuestos instalados descritos en este documento.',
      'No cubre golpes, humedad, sobrecargas eléctricas, sellos alterados ni intervención de terceros.',
      'Las baterías y consumibles se rigen además por la garantía del fabricante.'
    ].join('\n'),
    actualizado: ''
  };

  const TIPOS = ['Portátil', 'PC de escritorio', 'Todo en uno', 'Celular', 'Tablet', 'Impresora', 'Monitor / TV', 'DVR / NVR', 'Cámara', 'Control de acceso', 'Alarma', 'Router / Red', 'Servicio en sitio', 'Otro'];
  const ACCESORIOS = ['Cargador', 'Cable de poder', 'Batería', 'Maletín / funda', 'Mouse', 'Teclado', 'Memoria USB', 'Disco externo', 'Caja', 'Control remoto'];
  const ESTADO_FISICO = ['Rayones', 'Golpes o abolladuras', 'Pantalla fisurada', 'Bisagras flojas o rotas', 'Faltan tornillos', 'Teclas faltantes', 'Puertos dañados', 'Señales de humedad', 'Batería inflada', 'Sellos alterados / abierto antes'];
  const PRUEBAS = ['Enciende y arranca', 'Pantalla', 'Teclado y panel táctil', 'Batería carga y retiene', 'Wi-Fi / Bluetooth', 'Audio y micrófono', 'Cámara', 'Puertos USB', 'Temperatura estable', 'Limpieza final'];
  const METODOS = ['Efectivo', 'Nequi', 'Daviplata', 'Transferencia', 'Tarjeta', 'Otro'];
  const TIPOS_ITEM = { mano: 'Mano de obra', repuesto: 'Repuesto', diagnostico: 'Diagnóstico', otro: 'Otro' };

  /* Ajustes propios de este dispositivo: no se sincronizan. */
  async function local() {
    let l = await db.uno('ajustes', 'local');
    if (!l) {
      const movil = /Android|iPhone|iPad/i.test(navigator.userAgent);
      l = await db.guardar('ajustes', { id: 'local', letra: movil ? 'M' : 'P', ultimoRespaldo: '' });
    }
    return l;
  }
  const guardarLocal = (l) => db.guardar('ajustes', l);

  const negocio = async () => Object.assign({}, NEGOCIO_BASE, await db.uno('ajustes', 'negocio'));
  const guardarNegocio = (n) => db.guardar('ajustes', Object.assign(n, { id: 'negocio', actualizado: ahora() }));

  const vivos = (l) => l.filter((x) => !x.borrado);
  const ordenes = async () => vivos(await db.todos('ordenes')).sort((a, b) => b.creado.localeCompare(a.creado));
  /* Las consultas se guardan junto a los clientes (así viajan en la sincronización y el respaldo sin cambiar su formato),
     marcadas con tipo "consulta"; no aparecen en la lista de clientes. */
  const esRegistro = (c) => ['consulta', 'gasto', 'repuesto', 'compra', 'servicio', 'opcion'].includes(c.tipo);
  const porFecha = (a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.creado).localeCompare(String(a.creado));
  const clientes = async () => vivos(await db.todos('clientes')).filter((c) => !esRegistro(c)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const consultas = async () => vivos(await db.todos('clientes')).filter((c) => c.tipo === 'consulta').sort(porFecha);
  const guardarConsulta = (c) => guardarCliente(Object.assign(c, { tipo: 'consulta' }));
  /* Gastos del taller: "nombre" repite el concepto para que las versiones sin esta función no fallen al ordenar. */
  const CATEGORIAS_GASTO = ['Arriendo', 'Servicios (luz, agua, internet)', 'Transporte', 'Herramientas y equipos', 'Publicidad', 'Repuestos sin orden', 'Sueldos y ayudas', 'Impuestos', 'Otro'];
  const gastos = async () => vivos(await db.todos('clientes')).filter((c) => c.tipo === 'gasto').sort(porFecha);
  /* Inventario de repuestos: "repuesto" (la ficha) y "compra" (cada entrada o ajuste de existencia). */
  const guardarRepuesto = (r) => guardarCliente(Object.assign(r, { tipo: 'repuesto' }));
  const guardarCompra = (c) => guardarCliente(Object.assign(c, { tipo: 'compra', nombre: 'Entrada de repuesto' }));
  async function inventario() {
    const regs = vivos(await db.todos('clientes'));
    return logica.existencias(regs.filter((c) => c.tipo === 'repuesto'), regs.filter((c) => c.tipo === 'compra'), await db.todos('ordenes'))
      .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
  }
  /* Catálogo de servicios: mano de obra y conceptos frecuentes con su precio, para cotizar con un toque.
     "clase" es el tipo de concepto de la orden; "para" es un grupo de equipos ("" = todos). */
  const servicios = async () => vivos(await db.todos('clientes')).filter((c) => c.tipo === 'servicio').sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const guardarServicio = (s) => guardarCliente(Object.assign(s, { tipo: 'servicio' }));
  /* [nombre, tipo de concepto, grupo de equipos, precio de referencia de mano de obra en COP]. Son un punto de partida, no precios de mercado: cada taller los ajusta. */
  const SERVICIOS_SUGERIDOS = [
    ['Diagnóstico técnico', 'diagnostico', '', 30000], ['Visita técnica / servicio en sitio', 'mano', '', 50000], ['Transporte o domicilio', 'otro', '', 15000],
    ['Mantenimiento preventivo y limpieza', 'mano', 'computador', 60000], ['Cambio de pasta térmica', 'mano', 'computador', 40000], ['Formateo e instalación de sistema', 'mano', 'computador', 70000],
    ['Instalación de programas', 'mano', 'computador', 30000], ['Eliminación de virus', 'mano', 'computador', 50000], ['Respaldo de información', 'mano', 'computador', 40000],
    ['Mano de obra: cambio de pantalla', 'mano', 'computador', 50000], ['Mano de obra: cambio de teclado', 'mano', 'computador', 40000], ['Instalación de SSD o memoria RAM', 'mano', 'computador', 40000],
    ['Cambio de pantalla (mano de obra)', 'mano', 'movil', 50000], ['Cambio de batería (mano de obra)', 'mano', 'movil', 30000], ['Cambio de pin de carga', 'mano', 'movil', 60000], ['Limpieza por humedad', 'mano', 'movil', 60000],
    ['Limpieza de cabezal de impresión', 'mano', 'impresora', 50000], ['Mantenimiento general de impresora', 'mano', 'impresora', 60000], ['Configuración de impresora en red', 'mano', 'impresora', 40000],
    ['Cambio de fuente (mano de obra)', 'mano', 'pantalla', 60000], ['Cambio de tiras LED (mano de obra)', 'mano', 'pantalla', 120000],
    ['Instalación de cámara', 'mano', 'seguridad', 80000], ['Configuración de DVR/NVR y acceso remoto', 'mano', 'seguridad', 100000], ['Mantenimiento de cámaras', 'mano', 'seguridad', 60000],
    ['Configuración de router', 'mano', 'red', 50000], ['Optimización de Wi-Fi', 'mano', 'red', 50000]
  ];
  /* Con precios = true también pone el precio de referencia a los servicios que aún no tienen precio (nunca cambia uno ya puesto). */
  async function cargarServiciosSugeridos(precios = false) {
    const actuales = await servicios();
    const porNombre = new Map(actuales.map((s) => [String(s.nombre).toLowerCase(), s]));
    let nuevos = 0, conPrecio = 0;
    for (const [nombre, clase, para, ref] of SERVICIOS_SUGERIDOS) {
      const ya = porNombre.get(nombre.toLowerCase());
      if (!ya) { await guardarServicio({ nombre, clase, para, precio: precios ? ref : 0, costo: 0 }); nuevos++; if (precios) conPrecio++; }
      else if (precios && !Number(ya.precio)) { ya.precio = ref; await guardarServicio(ya); conPrecio++; }
    }
    return { nuevos, conPrecio };
  }
  const guardarGasto = (g) => guardarCliente(Object.assign(g, { tipo: 'gasto', nombre: g.concepto || 'Gasto' }));
  /* Opciones propias de las listas de selección: "lista" dice cuál (fallas, hallazgos...) y "para" el grupo de equipos ("" = todos). */
  const opciones = async () => vivos(await db.todos('clientes')).filter((c) => c.tipo === 'opcion').sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const guardarOpcion = (o) => guardarCliente(Object.assign(o, { tipo: 'opcion' }));
  async function cargarOpciones() { window.TSI.catalogo.propias = await opciones(); return window.TSI.catalogo.propias; }
  const orden = (i) => db.uno('ordenes', i);
  const cliente = (i) => db.uno('clientes', i);

  /* Lo que se guarda ahora siempre es "más nuevo" que lo almacenado, aunque la
     sincronización haya traído cambios o el reloj del otro equipo vaya adelantado. */
  async function fechar(almacen, r) {
    const guardado = await db.uno(almacen, r.id);
    let t = ahora();
    if (guardado && guardado.actualizado >= t) t = new Date(Date.parse(guardado.actualizado) + 1).toISOString();
    r.actualizado = t;
    return guardado;
  }

  function guardarCliente(c) {
    if (!c.id) { c.id = id(); c.creado = ahora(); }
    return db.enTurno(async () => { await fechar('clientes', c); return db.guardar('clientes', c); });
  }
  /* Si mientras la pantalla estaba abierta llegaron pagos o anotaciones del otro equipo, se conservan. */
  function guardarOrden(o) {
    return db.enTurno(async () => {
      const guardado = await fechar('ordenes', o);
      if (guardado) Object.assign(o, logica.unirOrden(guardado, o));
      return db.guardar('ordenes', o);
    });
  }

  async function crearOrden(datos) {
    const l = await local();
    const todas = await db.todos('ordenes');
    const t = ahora();
    const o = Object.assign({
      id: id(), creado: t, estado: 'recibido', items: [], pagos: [], bitacora: [], eliminados: [],
      diagnostico: {}, salida: null, cotizacion: { estado: 'borrador', descuento: 0, aplicaIva: false, nota: '' }
    }, datos);
    o.numero = logica.siguienteNumero(todas, l.letra);
    o.historial = [{ id: id(), fecha: t, estado: 'recibido', nota: 'Equipo recibido en el taller' }];
    return guardarOrden(o);
  }

  function cambiarEstado(o, estado, nota) {
    o.estado = estado;
    o.historial.push({ id: id(), fecha: ahora(), estado, nota: nota || '' });
  }

  /* Quitar un elemento de una lista dejando rastro para que no "reviva" al unir datos. */
  function quitar(o, campo, itemId) {
    o[campo] = o[campo].filter((x) => x.id !== itemId);
    o.eliminados = [...(o.eliminados || []), itemId];
  }

  async function borrarOrden(o) {
    o.borrado = ahora();
    await guardarOrden(o);
    for (const f of await db.fotosDe(o.id)) await borrarFoto(f);
  }
  const borrarFoto = (f) => db.guardar('fotos', { id: f.id, ordenId: f.ordenId, fase: f.fase, fecha: f.fecha, borrado: ahora(), actualizado: ahora() });
  const guardarFoto = (f) => {
    if (!f.id) { f.id = id(); f.fecha = ahora(); }
    f.actualizado = ahora();
    return db.guardar('fotos', f);
  };

  window.TSI.datos = {
    id, ahora, TIPOS, ACCESORIOS, ESTADO_FISICO, PRUEBAS, METODOS, TIPOS_ITEM,
    local, guardarLocal, negocio, guardarNegocio, ordenes, clientes, orden, cliente,
    opciones, guardarOpcion, cargarOpciones, servicios, guardarServicio, cargarServiciosSugeridos, inventario, guardarRepuesto, guardarCompra, consultas, guardarConsulta, gastos, guardarGasto, CATEGORIAS_GASTO, guardarCliente, guardarOrden, crearOrden, cambiarEstado, quitar, borrarOrden, guardarFoto, borrarFoto, fotosDe: db.fotosDe
  };
})();
