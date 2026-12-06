/* Recepción de un equipo en 4 pasos. */
(function () {
  const { datos, ui, vistas } = window.TSI;
  const { esc, campo, area, selector, casillas } = ui;
  const PASOS = ['Cliente', 'Equipo', 'Estado y evidencias', 'Confirmación y firma'];

  vistas.recibir = async (raiz, clienteId) => {
    const [clientes, negocio] = await Promise.all([datos.clientes(), datos.negocio()]);
    const tecnicos = negocio.tecnicos.split(',').map((t) => t.trim()).filter(Boolean);
    const fotos = [];
    let paso = 0;

    raiz.innerHTML = `
      <div class="cabecera"><div><h1>Recibir equipo</h1><div class="sub" id="titulo-paso"></div></div></div>
      <div class="pasos">${PASOS.map(() => '<span></span>').join('')}</div>
      <div class="nota"><span>¿Tu cliente aún no te da sus datos? Mándale el formulario, o pega aquí lo que te envió y se llena solo.</span><span class="acciones" style="margin:0"><button type="button" class="btn mini sec" id="form-enviar">Enviar formulario</button><button type="button" class="btn mini" id="form-pegar">Pegar solicitud</button></span></div>
      <form novalidate autocomplete="off">
        <section class="card" data-paso="0"><h2>¿Quién trae el equipo?</h2><div class="rejilla">
          ${selector('Cliente registrado', 'clienteId', [['', '➕ Cliente nuevo'], ...clientes.map((c) => [c.id, c.nombre + (c.telefono ? ' · ' + c.telefono : '')])], clienteId || '', 'ancho')}
          </div><div class="rejilla" id="nuevo" style="margin-top:14px">
          ${campo('Nombre completo o empresa *', 'nombre', '', 'required')}
          ${campo('Cédula / NIT', 'documento')}
          ${campo('Celular / WhatsApp *', 'telefono', '', 'required inputmode="tel"')}
          ${campo('Correo', 'correo', '', 'type="email"')}
          ${campo('Dirección', 'direccion', '', '', 'ancho')}
        </div></section>

        <section class="card oculto" data-paso="1"><h2>Datos del equipo</h2><div class="rejilla">
          ${selector('Tipo *', 'tipo', datos.TIPOS, 'Portátil')}
          ${campo('Marca *', 'marca', '', 'required placeholder="Ej: Lenovo"')}
          ${campo('Modelo', 'modelo', '', 'placeholder="Ej: IdeaPad 3"')}
          ${campo('Número de serie', 'serie')}
          ${campo('Color', 'color')}
          ${campo('Clave o PIN del equipo', 'clave', '', 'placeholder="Solo si el cliente la autoriza"')}
          <div class="ancho"><label>Falla reportada o trabajo solicitado * <span class="sub">(marca lo que aplique)</span></label><div id="fallas"></div></div>
          ${area('Otra falla o detalle del cliente (opcional)', 'fallaExtra', '', 'rows="2" placeholder="Solo si no está en la lista"')}
          </div><p class="interno" style="margin-top:10px">La clave no sale en ningún documento y se borra automáticamente al entregar el equipo.</p></section>

        <section class="card oculto" data-paso="2"><h2>¿Cómo llega?</h2><div class="rejilla">
          ${selector('¿Enciende?', 'enciende', ['Sí', 'No', 'No se pudo probar'], 'Sí')}
          ${selector('¿Hay que respaldar información?', 'respaldoInfo', ['No requiere', 'Sí, el cliente lo solicita', 'El cliente ya tiene respaldo'], 'No requiere')}
          <div class="ancho"><label>Estado físico observado</label>${casillas('estadoFisico', window.TSI.catalogo.con('estadoFisico', datos.ESTADO_FISICO), [], { clave: 'estadoFisico' })}</div>
          <div class="ancho"><label>Accesorios que entrega</label>${casillas('accesorios', window.TSI.catalogo.con('accesorios', datos.ACCESORIOS), [], { clave: 'accesorios' })}</div>
          ${area('Observaciones del estado de ingreso', 'observaciones', '', 'placeholder="Detalle de golpes, rayones, piezas faltantes…"')}
          <div class="ancho"><label>Evidencias fotográficas de cómo se recibe</label><div id="evidencias"></div></div>
        </div></section>

        <section class="card oculto" data-paso="3"><h2>Compromiso y firma</h2><div class="rejilla">
          ${selector('Técnico responsable', 'tecnico', tecnicos.length ? tecnicos : ['Técnico'], tecnicos[0])}
          ${campo('Fecha estimada de entrega', 'fechaPromesa', '', `type="date" min="${ui.hoy()}"`)}
          ${ui.campoDinero('Abono recibido ($)', 'abono')}
          ${selector('Medio del abono', 'metodo', datos.METODOS, 'Efectivo')}
          <div class="ancho"><label class="check"><input type="checkbox" name="autoriza"> El cliente leyó las condiciones de recepción y autoriza el tratamiento de sus datos para este servicio.</label>
            <details style="margin-top:10px"><summary class="sub">Ver condiciones</summary><p class="sub" style="white-space:pre-wrap">${esc(negocio.condicionesIngreso.replace('{dias}', negocio.diasAbandono))}</p></details></div>
          <div class="ancho">${ui.htmlFirma('firma-ingreso', 'Firma del cliente')}</div>
        </div></section>

        <div class="acciones"><button type="button" class="btn sec" id="atras">Atrás</button><button type="submit" class="btn" id="seguir">Continuar</button></div>
      </form>`;

    const form = raiz.querySelector('form');
    const secciones = [...form.querySelectorAll('[data-paso]')];
    raiz.querySelector('#form-enviar').onclick = () => window.TSI.solicitudes.enviar(negocio);
    raiz.querySelector('#form-pegar').onclick = () => window.TSI.solicitudes.pegar((r) => {
      const { conocido } = window.TSI.solicitudes.llenarRecepcion(form, r, clientes);
      ui.aviso(conocido ? `Datos cargados. Es cliente registrado: ${conocido.nombre}.` : 'Datos cargados: revisa cada paso antes de registrar.');
    });
    const sel = form.elements.clienteId;
    const alternarCliente = () => raiz.querySelector('#nuevo').classList.toggle('oculto', !!sel.value);
    sel.onchange = alternarCliente;
    alternarCliente();

    ui.evidencias(raiz.querySelector('#evidencias'), {
      lista: () => fotos,
      alAgregar: (blob) => fotos.push({ blob, fecha: datos.ahora() }),
      alQuitar: (_, n) => fotos.splice(n, 1)
    });
    const firma = ui.activarFirma(raiz, 'firma-ingreso');
    /* Las fallas más comunes cambian según el tipo de equipo. */
    const pintarFallas = () => { raiz.querySelector('#fallas').innerHTML = ui.casillas('fallaSel', window.TSI.catalogo.para(form.elements.tipo.value).fallas, [], { clave: 'fallas', grupo: window.TSI.catalogo.grupoDe(form.elements.tipo.value) }); };
    form.elements.tipo.onchange = pintarFallas;
    pintarFallas();

    const mostrar = () => {
      secciones.forEach((s, i) => s.classList.toggle('oculto', i !== paso));
      raiz.querySelectorAll('.pasos span').forEach((s, i) => s.classList.toggle('hecho', i <= paso));
      raiz.querySelector('#titulo-paso').textContent = `Paso ${paso + 1} de ${PASOS.length}: ${PASOS[paso]}`;
      raiz.querySelector('#atras').textContent = paso ? 'Atrás' : 'Cancelar';
      raiz.querySelector('#seguir').textContent = paso === PASOS.length - 1 ? 'Registrar ingreso' : 'Continuar';
      window.scrollTo(0, 0);
    };
    raiz.querySelector('#atras').onclick = () => { if (paso) { paso--; mostrar(); } else history.back(); };

    let guardando = false;
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      if (guardando || !ui.valido(secciones[paso])) return;
      if (paso === 1) { const f = ui.leer(form); if (!window.TSI.catalogo.componer(f.fallaSel, f.fallaExtra)) return ui.aviso('Marca la falla o escribe qué se pidió.', true); }
      if (paso < PASOS.length - 1) { paso++; mostrar(); return; }
      const v = ui.leer(form);
      if (!v.autoriza) return ui.aviso('Falta la autorización del cliente.', true);
      guardando = true;
      raiz.querySelector('#seguir').disabled = true;
      try {
        const cliente = v.clienteId
          ? { id: v.clienteId }
          : await datos.guardarCliente({ nombre: v.nombre, documento: v.documento, telefono: v.telefono, correo: v.correo, direccion: v.direccion });
        const t = datos.ahora();
        const o = await datos.crearOrden({
          clienteId: cliente.id,
          tecnico: v.tecnico,
          equipo: { tipo: v.tipo, marca: v.marca, modelo: v.modelo, serie: v.serie, color: v.color, clave: v.clave },
          ingreso: {
            fecha: t, falla: window.TSI.catalogo.componer(v.fallaSel, v.fallaExtra, '. '), enciende: v.enciende, respaldoInfo: v.respaldoInfo, estadoFisico: v.estadoFisico || [],
            accesorios: v.accesorios || [], observaciones: v.observaciones, fechaPromesa: v.fechaPromesa, autoriza: true, firma: firma.valor()
          },
          pagos: v.abono > 0 ? [{ id: datos.id(), fecha: t, monto: v.abono, metodo: v.metodo, nota: 'Abono al ingreso' }] : []
        });
        for (const f of fotos) await datos.guardarFoto({ ordenId: o.id, fase: 'ingreso', blob: f.blob });
        ui.aviso('Equipo registrado: ' + o.numero);
        location.replace('#/orden/' + o.id + '/documentos');
      } catch (e) {
        console.error(e);
        ui.aviso('No se pudo guardar: ' + e.message, true);
        guardando = false;
        raiz.querySelector('#seguir').disabled = false;
      }
    };
    mostrar();
  };
})();
