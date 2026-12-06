/* Listas de selección para agilizar: fallas, hallazgos, causas, soluciones y trabajos más comunes por tipo de equipo.
   El técnico marca las que apliquen y solo escribe lo que falte en el campo "Otro". */
(function (raiz) {
  const GENERAL = {
    fallas: ['No enciende', 'Se apaga solo', 'Funciona lento', 'Mantenimiento preventivo', 'Se calienta demasiado', 'Hace ruido', 'Revisión general', 'Instalación o configuración'],
    hallazgos: ['Equipo sucio por dentro', 'Falla intermitente', 'Cables o conectores en mal estado', 'Fuente o cargador dañado', 'Señales de humedad', 'Golpe o daño físico', 'Sin falla encontrada'],
    causas: ['Desgaste normal por uso', 'Falta de mantenimiento', 'Golpe o caída', 'Humedad o líquido', 'Sobrecarga eléctrica', 'Fallo de software', 'Repuesto defectuoso', 'Mala manipulación'],
    soluciones: ['Mantenimiento y limpieza', 'Cambio de repuesto', 'Reparación de la pieza', 'Reinstalación del sistema', 'Configuración', 'No tiene reparación económica'],
    trabajos: ['Limpieza interna', 'Cambio de repuesto', 'Pruebas de funcionamiento', 'Actualización de software', 'Configuración', 'Limpieza final']
  };
  const GRUPOS = {
    computador: {
      fallas: ['No enciende', 'Enciende pero no da imagen', 'Funciona muy lento', 'Se apaga o reinicia solo', 'Se calienta y el ventilador suena fuerte', 'La batería dura poco', 'No carga', 'Pantalla dañada o rota', 'Teclado o touchpad con fallas', 'No reconoce el disco', 'Virus o programas molestos', 'Mantenimiento y cambio de pasta térmica', 'Pide formatear o instalar Windows', 'No conecta al Wi-Fi'],
      hallazgos: ['Polvo y pasta térmica seca', 'Batería desgastada o inflada', 'Disco con sectores dañados', 'Disco lleno o muy lento', 'Memoria RAM con fallas', 'Sistema operativo dañado', 'Virus o malware', 'Pantalla con daño físico', 'Teclado con teclas dañadas', 'Puerto de carga flojo', 'Cargador dañado', 'Ventilador atascado o dañado', 'Bisagras rotas', 'Placa con señales de humedad'],
      causas: ['Falta de mantenimiento (polvo y pasta térmica)', 'Batería al final de su vida útil', 'Disco con desgaste', 'Falla de software o sistema', 'Virus o malware', 'Golpe o caída', 'Líquido derramado', 'Sobrecarga eléctrica', 'Cargador en mal estado'],
      soluciones: ['Mantenimiento preventivo (limpieza y pasta térmica)', 'Cambio de batería', 'Cambio de disco por SSD', 'Ampliar o cambiar memoria RAM', 'Formateo e instalación de sistema', 'Eliminación de virus', 'Cambio de pantalla', 'Cambio de teclado', 'Cambio de cargador', 'Reparación de puerto de carga', 'Cambio de ventilador', 'Reparación de placa'],
      trabajos: ['Limpieza interna completa', 'Cambio de pasta térmica', 'Cambio de batería', 'Cambio de disco / instalación de SSD', 'Ampliación de memoria RAM', 'Formateo e instalación de Windows', 'Instalación de controladores y programas', 'Eliminación de virus', 'Respaldo de información', 'Cambio de pantalla', 'Cambio de teclado', 'Pruebas de estrés y temperatura', 'Limpieza final']
    },
    movil: {
      fallas: ['No enciende', 'No carga', 'Pantalla rota o sin imagen', 'Batería dura poco', 'Se apaga solo', 'Sin señal o sin red', 'No suena o no se escucha', 'Cámara dañada', 'Mojado', 'Muy lento o se traba', 'Olvidó la clave o bloqueo', 'Quiere cambiar la pantalla o batería'],
      hallazgos: ['Pantalla o táctil dañado', 'Batería desgastada o inflada', 'Pin de carga sucio o dañado', 'Señales de humedad', 'Software dañado', 'Bocina o micrófono dañado', 'Cámara dañada', 'Memoria llena', 'Placa con daño'],
      causas: ['Golpe o caída', 'Humedad o líquido', 'Batería al final de su vida útil', 'Pin de carga desgastado', 'Falla de software', 'Memoria llena', 'Uso de cargador no original'],
      soluciones: ['Cambio de pantalla', 'Cambio de batería', 'Cambio de pin de carga', 'Limpieza por humedad', 'Restauración o actualización de software', 'Cambio de bocina o micrófono', 'Cambio de cámara', 'Reparación de placa'],
      trabajos: ['Apertura y limpieza', 'Cambio de pantalla', 'Cambio de batería', 'Cambio de pin de carga', 'Limpieza por humedad', 'Actualización o restauración de software', 'Pruebas de funcionamiento', 'Instalación de protector']
    },
    impresora: {
      fallas: ['No imprime', 'Imprime con rayas o manchas', 'Atasca el papel', 'No toma el papel', 'No reconoce los cartuchos o tóner', 'Error de luces o mensaje en pantalla', 'No conecta al computador o al Wi-Fi', 'Mantenimiento general', 'Pide reinicio o cambio de almohadillas'],
      hallazgos: ['Cabezal tapado o sucio', 'Almohadillas llenas', 'Rodillos desgastados', 'Papel atascado', 'Cartucho o tóner agotado o dañado', 'Controlador mal instalado', 'Sensor sucio o dañado', 'Fusor o unidad de imagen desgastado', 'Tarjeta lógica con falla'],
      causas: ['Tinta seca por poco uso', 'Desgaste de rodillos', 'Cartuchos o tóner no originales', 'Papel inadecuado', 'Falla de controlador', 'Falta de mantenimiento'],
      soluciones: ['Limpieza de cabezal', 'Reinicio de almohadillas', 'Cambio de rodillos', 'Cambio de cartuchos o tóner', 'Reinstalación del controlador', 'Mantenimiento general', 'Cambio de fusor o unidad de imagen', 'Reparación o cambio de tarjeta'],
      trabajos: ['Limpieza de cabezal de impresión', 'Reinicio de almohadillas', 'Cambio de rodillos', 'Cambio de cartuchos o tóner', 'Instalación de controladores', 'Configuración de red', 'Prueba de impresión', 'Mantenimiento general']
    },
    pantalla: {
      fallas: ['No enciende', 'Sin imagen', 'Imagen con líneas o manchas', 'Pantalla rota', 'Se apaga sola', 'Sin sonido', 'No toma señal HDMI o antena', 'Parpadea', 'Control remoto no funciona'],
      hallazgos: ['Panel dañado', 'Fuente de poder dañada', 'Tarjeta principal con falla', 'Retroiluminación (backlight) dañada', 'Condensadores hinchados', 'Entradas HDMI dañadas', 'Cables o flex sueltos'],
      causas: ['Golpe', 'Sobrecarga eléctrica', 'Desgaste de componentes', 'Humedad', 'Falla de software o firmware'],
      soluciones: ['Cambio de fuente', 'Cambio de tarjeta principal', 'Cambio de tiras LED / retroiluminación', 'Cambio de condensadores', 'Actualización de firmware', 'Cambio de panel', 'No tiene reparación económica'],
      trabajos: ['Apertura y revisión', 'Cambio de fuente', 'Cambio de tiras LED', 'Cambio de condensadores', 'Actualización de firmware', 'Pruebas de imagen y sonido', 'Limpieza final']
    },
    seguridad: {
      fallas: ['Sin imagen', 'No graba', 'No ingresa por la red / app', 'Imagen borrosa o con interferencia', 'No enciende', 'Alarma suena sola', 'No lee huella o tarjeta', 'Instalación nueva', 'Mantenimiento preventivo', 'Disco duro con falla', 'Olvidó la clave'],
      hallazgos: ['Disco duro dañado', 'Fuente de poder dañada', 'Cable o conector en mal estado', 'Cámara dañada o sucia', 'Lente empañado', 'Configuración de red incorrecta', 'Firmware desactualizado', 'Sensor o batería de alarma agotada', 'Cerradura o lector dañado'],
      causas: ['Fuente de poder en mal estado', 'Cableado deteriorado', 'Humedad o intemperie', 'Falla de disco', 'Mala configuración', 'Sobrecarga eléctrica', 'Desgaste por uso'],
      soluciones: ['Cambio de disco duro', 'Cambio de fuente', 'Cambio de cableado o conectores', 'Cambio de cámara', 'Reconfiguración de red y app', 'Actualización de firmware', 'Cambio de batería o sensor', 'Reinicio de fábrica y configuración'],
      trabajos: ['Revisión de cableado', 'Cambio de fuente', 'Cambio de disco duro', 'Cambio de cámara', 'Configuración de red y acceso remoto', 'Actualización de firmware', 'Ajuste de ángulo y enfoque', 'Pruebas de grabación', 'Capacitación al cliente']
    },
    red: {
      fallas: ['Sin internet', 'Wi-Fi débil o se cae', 'No enciende', 'Configuración nueva', 'Se reinicia solo', 'Lento', 'Olvidó la clave'],
      hallazgos: ['Configuración incorrecta', 'Firmware desactualizado', 'Equipo sobrecalentado', 'Fuente dañada', 'Puertos dañados', 'Antena dañada', 'Interferencia de canal'],
      causas: ['Configuración incorrecta', 'Interferencia', 'Desgaste de componentes', 'Sobrecarga eléctrica', 'Firmware desactualizado'],
      soluciones: ['Reconfiguración', 'Cambio de canal o ubicación', 'Actualización de firmware', 'Cambio de fuente', 'Cambio de equipo', 'Restauración de fábrica'],
      trabajos: ['Reinicio de fábrica y configuración', 'Actualización de firmware', 'Optimización de canal Wi-Fi', 'Cambio de fuente', 'Pruebas de velocidad y cobertura']
    }
  };
  const DE_TIPO = {
    'Portátil': 'computador', 'PC de escritorio': 'computador', 'Todo en uno': 'computador',
    'Celular': 'movil', 'Tablet': 'movil', 'Impresora': 'impresora', 'Monitor / TV': 'pantalla',
    'DVR / NVR': 'seguridad', 'Cámara': 'seguridad', 'Control de acceso': 'seguridad', 'Alarma': 'seguridad', 'Router / Red': 'red'
  };

  const GRUPO_NOMBRES = { computador: 'Computadores', movil: 'Celulares y tablets', impresora: 'Impresoras', pantalla: 'Monitores y TV', seguridad: 'Seguridad electrónica', red: 'Redes' };
  const grupoDe = (tipo) => DE_TIPO[tipo] || '';

  /* Lista del tipo de equipo seguida de las generales que no estén repetidas. */
  function para(tipo) {
    const g = GRUPOS[DE_TIPO[tipo]] || {};
    const r = {};
    for (const k of Object.keys(GENERAL)) r[k] = [...new Set([...(g[k] || []), ...GENERAL[k], ...propiasDe(k, grupoDe(tipo))])];
    return r;
  }

  /* Opciones que agregó el técnico (se cargan desde los datos): de la lista "clave", para ese grupo de equipos o para todos. */
  const catalogoPropio = { propias: [] };
  const propiasDe = (clave, grupo = '') => catalogoPropio.propias.filter((p) => !p.borrado && p.lista === clave && (!p.para || p.para === grupo)).map((p) => p.nombre);
  /* Listas que no dependen del equipo (estado físico, accesorios, pruebas): base + propias. */
  const con = (clave, base) => [...new Set([...base, ...propiasDe(clave)])];
  const LISTAS = { fallas: 'Falla que reporta el cliente', hallazgos: 'Qué se encontró', causas: 'Causa probable', soluciones: 'Solución recomendada', trabajos: 'Trabajo realizado', estadoFisico: 'Estado físico al recibir', accesorios: 'Accesorios que entrega', pruebas: 'Pruebas al entregar' };
  const LISTAS_GLOBALES = ['estadoFisico', 'accesorios', 'pruebas'];

  /* Une lo marcado con lo escrito a mano en un solo texto, para mostrarlo y enviarlo al cliente. */
  const componer = (marcadas = [], extra = '', separador = '; ') =>
    [...marcadas, String(extra || '').trim()].filter(Boolean).join(separador);

  const api = { get propias() { return catalogoPropio.propias; }, set propias(v) { catalogoPropio.propias = v || []; }, con, propiasDe, LISTAS, LISTAS_GLOBALES, para, componer, grupoDe, GRUPO_NOMBRES, TIPOS: Object.keys(DE_TIPO) };
  raiz.TSI = raiz.TSI || {};
  raiz.TSI.catalogo = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
