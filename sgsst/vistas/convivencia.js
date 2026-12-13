// Comité de Convivencia Laboral (Ley 1010 de 2006, Res. 652/2012 y 1356/2012; Res. 3461 de 2025).
// Subsección restringida: solo la ven los miembros vigentes del comité y el administrador de PascalIA.
(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var ESTADOS = [["recibida", "Recibida"], ["en_tramite", "En trámite"], ["citacion", "Citación a las partes"], ["conciliacion", "Conciliación"], ["seguimiento", "Seguimiento"], ["cerrada", "Cerrada"], ["remitida", "Remitida a otra instancia"]];
  var CHIP = { recibida: "c-info", en_tramite: "c-info", citacion: "c-prox", conciliacion: "c-prox", seguimiento: "c-prox", cerrada: "c-ok", remitida: "c-neutro" };
  var SUB = [["convivencia", "Casos"], ["convivencia-actas", "Actas"], ["convivencia-comite", "Comité y miembros"]];

  App.verificarConvivencia = async function () {
    var emp = App.empresaId(); if (!emp) return;
    try { var r = await App.sb.rpc("sgsst_convivencia_es_miembro", { empresa: emp }); if (emp !== App.empresaId()) return; App.st.convivencia = !r.error && r.data === true; }
    catch (_) { App.st.convivencia = false; }
    if (App.ajustarNav) App.ajustarNav();
  };
  function subnav(actual) { return '<nav class="tabs" aria-label="Convivencia laboral">' + SUB.map(function (s) { return '<a href="#/' + s[0] + '"' + (s[0] === actual ? ' aria-current="page"' : "") + ">" + s[1] + "</a>"; }).join("") + "</nav>"; }
  async function conAcceso(el, fn) {
    if (App.st.convivencia === false) { await App.verificarConvivencia(); }
    if (!App.st.convivencia) { el.innerHTML = '<div class="panel">' + App.vacio("Sección reservada al Comité de Convivencia Laboral", "Los casos de acoso laboral son confidenciales: solo los ven los miembros del comité y el administrador de PascalIA. Si eres miembro y no puedes entrar, pide que te registren en Comité y miembros.") + "</div>"; return; }
    return fn();
  }
  async function comites() { return (await App.q(App.sb.from("sgsst_convivencia_comite").select("id,nombre,fecha_inicio,fecha_fin").eq("empresa_id", App.empresaId()).order("fecha_inicio", { ascending: false }))) || []; }
  function opComites(cs) { return cs.map(function (c) { return [c.id, c.nombre + " (" + App.fecha(c.fecha_inicio) + ")"]; }); }
  var AVISO = App.alerta("info", "Información confidencial", " Estos registros solo los ven los miembros del comité. No los compartas fuera de él.");

  App.registrar("convivencia", { titulo: "Convivencia laboral", async render(el) {
    await conAcceso(el, async function () {
      var cs = await comites(), hoy = new Date().toISOString().slice(0, 10), vigente = cs.filter(function (c) { return c.fecha_inicio <= hoy && (!c.fecha_fin || c.fecha_fin >= hoy); })[0];
      el.innerHTML = '<div id="c-sub"></div><div id="c-crud"></div>';
      await App.crud(App.$("#c-crud", el), {
        tabla: "sgsst_convivencia_casos", titulo: "Casos de convivencia laboral", singular: "caso", botonNuevo: "Registrar queja", escribe: true, orden: ["fecha_radicacion", false],
        descripcion: "Quejas de presunto acoso laboral, su trámite y seguimiento.", buscar: ["numero", "quejoso_nombre", "denunciado_nombre", "descripcion"], etqFila: function (r) { return r.numero || "caso"; },
        antes: function () { return subnav("convivencia") + AVISO; },
        vacio: { titulo: "Aún no hay casos", texto: "Cuando llegue una queja, regístrala aquí. El número se asigna solo." },
        columnas: [
          { t: "Número", f: function (r) { return "<strong>" + esc(r.numero || "—") + "</strong>"; } }, { t: "Radicación", f: function (r) { return App.fecha(r.fecha_radicacion); } },
          { t: "Quejoso", f: function (r) { return esc(r.quejoso_nombre); } }, { t: "Presunto responsable", f: function (r) { return esc(r.denunciado_nombre || "—"); } },
          { t: "Estado", f: function (r) { return App.chip(CHIP[r.estado] || "c-neutro", (ESTADOS.filter(function (e) { return e[0] === r.estado; })[0] || [0, r.estado])[1]); } },
          { t: "Cierre", f: function (r) { return r.fecha_cierre ? App.fecha(r.fecha_cierre) : "—"; } }
        ],
        campos: [
          { k: "fecha_radicacion", etq: "Fecha de radicación", tipo: "date", req: true, defecto: hoy },
          { k: "comite_id", etq: "Comité", tipo: "select", opciones: opComites(cs), defecto: vigente ? vigente.id : "" },
          { k: "quejoso_nombre", etq: "Quien presenta la queja", req: true }, { k: "denunciado_nombre", etq: "Presunto responsable" },
          { k: "descripcion", etq: "Descripción de los hechos", tipo: "textarea", req: true, ancho: true },
          { k: "estado", etq: "Estado", tipo: "select", sinVacio: true, opciones: ESTADOS, defecto: "recibida" },
          { k: "fecha_primera_citacion", etq: "Primera citación", tipo: "date" }, { k: "fecha_cierre", etq: "Fecha de cierre", tipo: "date" },
          { k: "resultado", etq: "Resultado", tipo: "textarea", ancho: true }, { k: "remitida_a", etq: "Remitida a", ayuda: "Si el caso no se concilia: Ministerio del Trabajo, Procuraduría, etc." },
          { k: "observaciones", etq: "Observaciones", tipo: "textarea", ancho: true }
        ],
        normalizar: function (d) { Object.keys(d).forEach(function (k) { if (d[k] === "") d[k] = null; }); return d; }
      });
    });
  } });

  App.registrar("convivencia-actas", { titulo: "Actas del comité", async render(el) {
    await conAcceso(el, async function () {
      var cs = await comites(), hoy = new Date().toISOString().slice(0, 10);
      var casos = (await App.q(App.sb.from("sgsst_convivencia_casos").select("id,numero").eq("empresa_id", App.empresaId()).order("numero"))) || [];
      el.innerHTML = '<div id="c-crud"></div>';
      await App.crud(App.$("#c-crud", el), {
        tabla: "sgsst_convivencia_actas", titulo: "Actas del comité de convivencia", singular: "acta", botonNuevo: "Registrar acta", escribe: true, orden: ["fecha", false], buscar: ["contenido", "asistentes"],
        descripcion: "Reuniones ordinarias, extraordinarias y de caso. Una acta firmada ya no se puede modificar.", etqFila: function (r) { return "acta " + r.fecha; },
        antes: function () { return subnav("convivencia-actas") + AVISO; },
        vacio: { titulo: "Aún no hay actas", texto: "El comité se reúne al menos cada tres meses. Registra aquí cada reunión." },
        columnas: [
          { t: "Fecha", f: function (r) { return App.fecha(r.fecha); } }, { t: "Tipo", f: function (r) { return esc({ ordinaria: "Ordinaria", extraordinaria: "Extraordinaria", caso: "De caso" }[r.tipo] || r.tipo); } },
          { t: "Caso", f: function (r) { var c = casos.filter(function (x) { return x.id === r.caso_id; })[0]; return esc(c ? c.numero : "—"); } },
          { t: "Estado", f: function (r) { return r.estado === "firmada" ? App.chip("c-ok", "Firmada", "check") : App.chip("c-neutro", "Borrador", "pencil"); } },
          { t: "Próxima reunión", f: function (r) { return r.proxima_reunion ? App.fecha(r.proxima_reunion) : "—"; } }
        ],
        campos: [
          { k: "fecha", etq: "Fecha", tipo: "date", req: true, defecto: hoy }, { k: "tipo", etq: "Tipo de reunión", tipo: "select", sinVacio: true, opciones: [["ordinaria", "Ordinaria"], ["extraordinaria", "Extraordinaria"], ["caso", "De caso"]], defecto: "ordinaria" },
          { k: "comite_id", etq: "Comité", tipo: "select", opciones: opComites(cs) }, { k: "caso_id", etq: "Caso relacionado", tipo: "select", opciones: casos.map(function (c) { return [c.id, c.numero]; }) },
          { k: "asistentes", etq: "Asistentes", tipo: "textarea", ancho: true }, { k: "contenido", etq: "Desarrollo de la reunión", tipo: "textarea", req: true, ancho: true },
          { k: "compromisos", etq: "Compromisos", tipo: "textarea", ancho: true }, { k: "proxima_reunion", etq: "Próxima reunión", tipo: "date" },
          { k: "estado", etq: "Estado", tipo: "select", sinVacio: true, opciones: [["borrador", "Borrador"], ["firmada", "Firmada"]], defecto: "borrador", ayuda: "Al marcarla firmada queda inmodificable." }
        ],
        normalizar: function (d) { Object.keys(d).forEach(function (k) { if (d[k] === "") d[k] = null; }); if (d.estado === "firmada") d.firmada_en = new Date().toISOString(); return d; }
      });
    });
  } });

  App.registrar("convivencia-comite", { titulo: "Comité de convivencia", async render(el) {
    await conAcceso(el, async function () {
      var cols = await App.mapaColaboradores(), hoy = new Date().toISOString().slice(0, 10), cs = await comites();
      el.innerHTML = '<div id="c-uno"></div><div id="c-dos" style="margin-top:1.5rem"></div>';
      await App.crud(App.$("#c-uno", el), {
        tabla: "sgsst_convivencia_comite", titulo: "Comité y miembros", singular: "periodo del comité", botonNuevo: "Nuevo periodo", escribe: true, orden: ["fecha_inicio", false], etqFila: function (r) { return r.nombre; },
        descripcion: "El comité se conforma por periodos de dos años, con igual número de representantes del empleador y de los trabajadores.",
        antes: function () { return subnav("convivencia-comite"); },
        vacio: { titulo: "Aún no hay un comité conformado", texto: "Crea el periodo vigente y luego agrega a sus miembros." },
        columnas: [{ t: "Comité", f: function (r) { return "<strong>" + esc(r.nombre) + "</strong>"; } }, { t: "Desde", f: function (r) { return App.fecha(r.fecha_inicio); } }, { t: "Hasta", f: function (r) { return r.fecha_fin ? App.fecha(r.fecha_fin) : "Sin fecha"; } },
          { t: "Vigente", f: function (r) { return r.fecha_inicio <= hoy && (!r.fecha_fin || r.fecha_fin >= hoy) ? App.chip("c-ok", "Vigente", "check") : App.chip("c-neutro", "Terminado"); } }],
        campos: [{ k: "nombre", etq: "Nombre", req: true, defecto: "Comité de Convivencia Laboral" }, { k: "fecha_inicio", etq: "Inicio del periodo", tipo: "date", req: true, defecto: hoy }, { k: "fecha_fin", etq: "Fin del periodo", tipo: "date" }, { k: "acta_conformacion", etq: "Acta de conformación (referencia)", ancho: true }],
        normalizar: function (d) { Object.keys(d).forEach(function (k) { if (d[k] === "") d[k] = null; }); return d; }
      });
      await App.crud(App.$("#c-dos", el), {
        tabla: "sgsst_convivencia_miembros", titulo: "Miembros del comité", singular: "miembro", botonNuevo: "Agregar miembro", escribe: true, orden: ["creado_en", true], etqFila: function (r) { return r.nombre; },
        vacio: { titulo: "Aún no hay miembros", texto: "Agrega a los representantes del empleador y de los trabajadores, principales y suplentes." },
        columnas: [{ t: "Nombre", f: function (r) { return "<strong>" + esc(r.nombre) + "</strong>"; } }, { t: "Representa a", f: function (r) { return r.representa === "empleador" ? "El empleador" : "Los trabajadores"; } }, { t: "Calidad", f: function (r) { return r.calidad === "principal" ? "Principal" : "Suplente"; } },
          { t: "Función", f: function (r) { return { presidente: "Presidente", secretario: "Secretario", miembro: "Miembro" }[r.funcion]; } }, { t: "Estado", f: function (r) { return r.activo ? App.chip("c-ok", "Activo", "check") : App.chip("c-neutro", "Inactivo"); } }],
        campos: [
          { k: "comite_id", etq: "Comité", tipo: "select", req: true, opciones: opComites(cs), ayuda: "Primero crea el periodo del comité." },
          { k: "colaborador_id", etq: "Colaborador", tipo: "select", req: true, opcionesFn: App.opcionesColaboradores, ayuda: "Quien tenga usuario en la app verá esta sección al ser miembro." },
          { k: "representa", etq: "Representa a", tipo: "select", sinVacio: true, req: true, opciones: [["empleador", "El empleador"], ["trabajadores", "Los trabajadores"]], defecto: "trabajadores" },
          { k: "calidad", etq: "Calidad", tipo: "select", sinVacio: true, opciones: [["principal", "Principal"], ["suplente", "Suplente"]], defecto: "principal" },
          { k: "funcion", etq: "Función", tipo: "select", sinVacio: true, opciones: [["miembro", "Miembro"], ["presidente", "Presidente"], ["secretario", "Secretario"]], defecto: "miembro" },
          { k: "activo", etq: "Activo", tipo: "checkbox", defecto: true }
        ],
        normalizar: function (d) { d.nombre = cols[d.colaborador_id] || "Miembro"; return d; },
        validar: function (d) { return d.comite_id ? "" : "Elige el comité; si no hay, créalo antes."; }
      });
    });
  } });
})();
