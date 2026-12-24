// Definición de los 24 pasos del PESV (Res. 40595 de 2022): qué debe decir la empresa en cada uno y qué documento sale con eso.
// Aquí no hay datos de ninguna empresa: lo que falta queda marcado como faltante en el documento, nunca se inventa.
// Campo: { k, e: etiqueta, t: tipo, op: opciones, r: obligatorio, a: ayuda, si: condición(d, x), pre: valor sugerido(x), debe: valor exigido, c: columnas (tabla), min, max, fijas, cerrada: la lista no admite otras respuestas }
// Tipos: text, textarea, number, date, email, tel, time, select, multi, sino, persona, tabla.
(function () {
  "use strict";
  var App = window.App;
  function f(k, e, t, o) { return Object.assign({ k: k, e: e, t: t || "text", r: true }, o || {}); }
  function op(k, e, t, o) { return f(k, e, t, Object.assign({ r: false }, o || {})); }
  var SI = [["si", "Sí"], ["no", "No"]];
  function lista(s) { return s.split("|").map(function (x) { return [x, x]; }); }
  var es = function (k, v) { return function (d) { return d[k] === (v || "si"); }; };
  var tiene = function (k, v) { return function (d) { return (d[k] || []).indexOf(v) >= 0; }; };
  var noBasico = function (d, x) { return x.e.nivel_pesv !== "basico"; }, avanzado = function (d, x) { return x.e.nivel_pesv === "avanzado"; };
  function corta(f) { return f ? String(f).slice(0, 10).split("-").reverse().join("/") : "—"; } // para tablas con muchas columnas
  var FREC = lista("Diaria|Semanal|Mensual|Bimestral|Trimestral|Semestral|Anual"), FREC_TRIM = lista("Mensual|Bimestral|Trimestral");
  var MEDIOS = lista("Inducción y reinducción|Correo institucional|Carteleras|Intranet o página web|WhatsApp corporativo|Reuniones o charlas de 5 minutos|Capacitaciones");
  var ACTORES = lista("Conductores|Motociclistas|Ciclistas|Peatones|Pasajeros");
  var FORMACION = lista("Bachiller|Técnico|Tecnólogo|Profesional|Especialización|Maestría o doctorado");
  var VALOR = [["1", "1 · Baja"], ["2", "2 · Media"], ["3", "3 · Alta"]];
  var repLegal = function (x) { return x.e.representante_legal; }, lider = function (x) { return (x.D[1] || {}).nombre; }, cargoLider = function (x) { return (x.D[1] || {}).cargo; };
  function resp(k, e, o) { return f(k, e, "persona", o); }
  // Requisitos que se registran en otros módulos: el paso los cuenta, no los vuelve a pedir.
  function mod(e, ir, falta) { return { e: e, ir: ir, falta: falta }; }
  function cuantos(l, fn) { return l.filter(fn).length; }

  var P = {};

  P[1] = {
    doc: "Acta de designación del líder del PESV",
    pide: "Una persona con poder de decisión, designada por el nivel directivo, con la formación y la experiencia que exige el Paso 10.",
    s: [
      ["Quién es el líder", "", [
        resp("nombre", "Nombre completo", { cargo: "cargo", doc: "documento" }), f("documento", "Documento de identidad"), f("cargo", "Cargo en la empresa"),
        f("correo", "Correo institucional", "email", { a: "Va en el reporte anual de autogestión." }), f("telefono", "Teléfono", "tel"),
        f("decision", "¿Tiene poder de decisión en la gestión de la seguridad vial?", "sino", { debe: "si", a: "La norma lo exige. Si no lo tiene, designa a otra persona." }),
        f("es_sst", "¿Es también responsable del SG-SST?", "sino", { a: "La norma lo permite." })]],
      ["Competencia", "Educación, formación y experiencia. Guarda los soportes en la hoja de vida.", [
        f("nivel_edu", "Nivel de estudios", "select", { op: FORMACION }), f("titulo", "Título obtenido"),
        f("formacion_sv", "Formación en seguridad vial", "tabla", { min: 1, c: [f("curso", "Curso o programa"), f("entidad", "Entidad"), f("horas", "Horas", "number", { min: 1 }), f("anio", "Año", "number", { min: 1980, max: 2100 })] }),
        f("experiencia", "Años de experiencia relacionada", "number", { min: 0, max: 60 }), f("experiencia_en", "En qué consiste esa experiencia", "textarea", { a: "Cargos o proyectos, por ejemplo: coordinó el parque automotor durante 4 años." })]],
      ["Designación", "", [
        f("fecha", "Fecha de la designación", "date"), f("designa", "Quién lo designa", "persona", { pre: repLegal, cargo: "designa_cargo" }), f("designa_cargo", "Cargo de quien designa", "text", { pre: function (x) { return x.e.representante_legal ? "Representante legal" : null; } }),
        f("horas_semana", "Horas a la semana que dedicará al PESV", "number", { min: 1, max: 48 }), op("suplente", "Suplente en ausencias", "persona")]]],
    d: function (d, x) {
      return [["p", "En " + x.e_municipio() + ", el " + x.v("fecha") + ", " + x.v("designa") + ", en calidad de " + x.v("designa_cargo") + " de " + x.e.razon_social + ", identificada con NIT " + x.e.nit + ", en cumplimiento del artículo 12 de la Ley 1503 de 2011 y del Paso 1 de la metodología adoptada por la Resolución 20223040040595 de 2022 del Ministerio de Transporte, designa como líder del diseño e implementación del Plan Estratégico de Seguridad Vial (PESV) a:"],
        x.dl([["Nombre", "nombre"], ["Documento", "documento"], ["Cargo", "cargo"], ["Correo institucional", "correo"], ["Teléfono", "telefono"], ["Dedicación al PESV", "horas_semana", " horas por semana"], ["Responsable del SG-SST", "es_sst"], ["Suplente", "suplente"]]),
        ["h", "Competencia"], x.dl([["Nivel de estudios", "nivel_edu"], ["Título", "titulo"], ["Experiencia relacionada", "experiencia", " años"], ["Detalle", "experiencia_en"]]), x.tabla("formacion_sv"),
        ["h", "Responsabilidades"], ["ul", ["Coordinar la planificación, la implementación, el seguimiento y la mejora del PESV.", "Diligenciar el reporte anual de autogestión y enviarlo a la entidad verificadora a más tardar el 31 de enero.", "Medir y reportar los indicadores del PESV (Paso 20).", "Informar al nivel directivo los avances, las necesidades de recursos y los resultados.", x.comite() ? "Participar en el Comité de Seguridad Vial y llevar sus compromisos a cumplimiento." : "Hacer seguimiento al plan anual de trabajo y a las acciones de mejora."]],
        ["p", "La persona designada cuenta con poder de decisión sobre la gestión de la seguridad vial y acepta la designación con su firma."],
        ["firmas", [[x.v("designa"), x.v("designa_cargo"), "Designa"], [x.v("nombre"), x.v("cargo"), "Acepta"]]]];
    }
  };

  P[2] = {
    doc: "Acta de conformación del Comité de Seguridad Vial",
    pide: "Mínimo 3 personas con poder de decisión, entre ellas el líder del PESV, designadas por el nivel directivo. Se reúnen al menos cada trimestre.",
    s: [
      ["Integrantes", "", [f("miembros", "Integrantes del comité", "tabla", { min: 3, c: [resp("nombre", "Nombre", { cargo: "cargo" }), f("cargo", "Cargo"), f("area", "Proceso que acompaña", "text", { a: "Talento humano, parque automotor, compras…" }), f("rol", "Rol", "select", { op: lista("Preside|Secretaría|Líder del PESV|Integrante") }), f("decide", "¿Decide?", "sino", { debe: "si" })], pre: function (x) { var l = x.D[1] || {}; return l.nombre ? [{ nombre: l.nombre, cargo: l.cargo, rol: "Líder del PESV", decide: "si" }] : null; } })]],
      ["Marco de trabajo", "El comité define estos tres textos; después orientan la política y los objetivos.", [
        f("objetivo", "Objetivo general del PESV", "textarea", { a: "Qué se quiere lograr, con quién y en qué plazo." }), f("vision", "Visión de seguridad vial", "textarea"), f("alcance", "Alcance del PESV", "textarea", { a: "Sedes, procesos, personas y vehículos que cubre." })]],
      ["Reuniones", "", [
        f("fecha", "Fecha de conformación", "date"), f("periodicidad", "Cada cuánto se reúne", "select", { cerrada: true, op: FREC_TRIM, a: "Lo mínimo es cada trimestre." }), f("primera", "Primera reunión", "date"), f("lugar", "Lugar o medio de las reuniones"),
        f("quorum", "Integrantes necesarios para decidir (quórum)", "number", { min: 2 }), f("vigencia", "Vigencia del comité (años)", "number", { min: 1, max: 5 }),
        f("designa", "Directivo que conforma el comité", "persona", { pre: repLegal, cargo: "designa_cargo" }), f("designa_cargo", "Cargo", "text", { pre: function (x) { return x.e.representante_legal ? "Representante legal" : null; } })]]],
    val: function (d) { var m = d.miembros || [], e = []; if (m.length && !m.some(function (y) { return y.rol === "Líder del PESV"; })) e.push("Falta incluir en el comité a la persona con rol «Líder del PESV»."); if (d.quorum && m.length && d.quorum > m.length) e.push("El quórum no puede ser mayor que el número de integrantes."); return e; },
    d: function (d, x) {
      return [["p", "El " + x.v("fecha") + ", " + x.v("designa") + ", " + x.v("designa_cargo") + " de " + x.e.razon_social + " (NIT " + x.e.nit + "), en cumplimiento del artículo 12 de la Ley 1503 de 2011 y del Paso 2 de la metodología adoptada por la Resolución 20223040040595 de 2022 del Ministerio de Transporte, conforma el Comité de Seguridad Vial con las siguientes personas, que tienen poder de decisión en sus procesos:"], x.tabla("miembros"),
        ["h", "Objetivo general"], x.pt("objetivo"), ["h", "Visión"], x.pt("vision"), ["h", "Alcance"], x.pt("alcance"),
        ["h", "Funciones"], ["ul", ["Definir el objetivo general, la visión y el alcance del PESV, y participar en la política y los objetivos.", "Diseñar y acompañar las acciones de cada fase del plan.", "Promover la participación de todos los colaboradores.", "Analizar los indicadores y las investigaciones de siniestros, y proponer correctivos.", "Revisar el avance del plan como mínimo cada trimestre y documentarlo en un acta.", "Presentar al nivel directivo los resultados y las necesidades de recursos."]],
        ["h", "Funcionamiento"], x.dl([["Periodicidad", "periodicidad"], ["Primera reunión", "primera"], ["Lugar o medio", "lugar"], ["Quórum", "quorum", " integrantes"], ["Vigencia", "vigencia", " años"]]),
        ["firmas", [[x.v("designa"), x.v("designa_cargo"), "Conforma"]].concat((d.miembros || []).map(function (m) { return [m.nombre || "", m.cargo || "", m.rol || "Integrante"]; }))]];
    }
  };

  P[3] = {
    doc: "Política de Seguridad Vial",
    pide: "Documento corto, fechado y firmado por el representante legal. Cubre los desplazamientos laborales y el trayecto casa-trabajo, y se revisa como máximo cada 3 años.",
    s: [
      ["A quién y qué cubre", "", [
        f("actividad", "A qué se dedica la empresa", "textarea", { a: "Una frase. Ejemplo: presta servicios de salud de primer nivel y traslado asistencial." }),
        f("personas", "Personas que cubre", "multi", { op: lista("Empleados|Contratistas|Personal en misión|Aprendices y practicantes|Proveedores que transportan para la empresa|Visitantes") }),
        f("desplaz", "Desplazamientos que cubre", "multi", { op: lista("Desplazamientos laborales|Trayecto casa-trabajo-casa (in itinere)"), debe: ["Desplazamientos laborales", "Trayecto casa-trabajo-casa (in itinere)"], a: "La norma exige los dos." }),
        f("sedes", "Sedes o territorio donde aplica")]],
      ["Compromisos propios", "Los compromisos obligatorios de la norma ya van en el texto. Marca los que además asume tu empresa.", [
        f("compromisos", "Compromisos adicionales", "multi", { op: lista("Prohibir el uso del celular al conducir, incluso con manos libres|Exigir cinturón de seguridad a todos los ocupantes|Hacer pruebas de alcohol y sustancias psicoactivas|Controlar la velocidad con equipos en los vehículos|Respetar los tiempos de descanso de los conductores|Exigir casco y elementos reflectivos a motociclistas y ciclistas|No operar vehículos sin inspección diaria o con documentos vencidos|Exigir los mismos requisitos a los contratistas de transporte") }),
        f("objetivos", "Propósito que orienta los objetivos del plan", "textarea", { a: "Ejemplo: reducir los siniestros en los traslados asistenciales y proteger a los motociclistas de la empresa." }),
        f("incumplir", "Qué pasa si alguien la incumple", "select", { op: lista("Se aplica el reglamento interno de trabajo|Se aplica el código disciplinario|Se aplican el reglamento interno y las cláusulas del contrato") })]],
      ["Firma y difusión", "", [
        f("fecha", "Fecha de aprobación", "date"), f("firma", "Representante legal", "persona", { pre: repLegal }), f("revision", "Se revisa cada (años)", "number", { min: 1, max: 3, a: "Máximo 3 años." }),
        f("medios", "Cómo se divulga", "multi", { op: MEDIOS }), f("publicada", "Dónde queda disponible para consulta")]]],
    d: function (d, x) {
      return [["p", x.e.razon_social + " (" + x.v("actividad") + "), en cumplimiento del artículo 12 de la Ley 1503 de 2011 y del Paso 3 de la metodología adoptada por la Resolución 20223040040595 de 2022 del Ministerio de Transporte, se compromete con la vida y la seguridad de todas las personas que se desplazan por razón del trabajo. Esta política aplica a: " + x.v("personas") + ", en estos desplazamientos: " + x.v("desplaz") + ", y en " + x.v("sedes") + "."],
        ["p", "Propósito: " + x.v("objetivos")], ["h", "La empresa se compromete a"],
        ["ul", ["Prevenir los siniestros viales y proteger a todos los actores de la vía, con prioridad para los más vulnerables.", "Cumplir las normas de tránsito, transporte y seguridad y salud en el trabajo, y los demás requisitos que haya adquirido.", "Identificar, evaluar y controlar los riesgos viales de su operación.", "Fijar objetivos y metas medibles, y revisarlos cada año.", "Asignar los recursos financieros, técnicos y humanos que necesita el PESV.", "Mejorar de manera continua el plan y la formación de sus colaboradores."].concat(d.compromisos && d.compromisos.length ? d.compromisos.map(function (c) { return c + "."; }) : [x.falta("compromisos")])],
        ["p", "Todas las personas cubiertas deben cumplir esta política. En caso de incumplimiento: " + x.min("incumplir") + "."],
        ["p", "Se divulga por: " + x.v("medios") + ". Queda disponible en " + x.v("publicada") + ". Se revisa como máximo cada " + x.v("revision") + " año(s) o cuando cambien la operación o los riesgos."],
        ["p", "Aprobada el " + x.v("fecha") + "."], ["firmas", [[x.v("firma"), "Representante legal", "Aprueba"]]]];
    }
  };

  P[4] = {
    doc: "Acta de compromiso y asignación de recursos del nivel directivo",
    pide: "Lo que la dirección asume y el presupuesto que asigna: personas, equipos y dinero. Participa al menos una vez al año en la revisión del plan.",
    s: [
      ["Nivel directivo", "", [f("directivos", "Directivos que asumen el compromiso", "tabla", { min: 1, c: [resp("nombre", "Nombre", { cargo: "cargo" }), f("cargo", "Cargo"), f("compromiso", "Responsabilidad frente al PESV")], pre: function (x) { return x.e.representante_legal ? [{ nombre: x.e.representante_legal, cargo: "Representante legal" }] : null; } }), f("fecha", "Fecha del acta", "date")]],
      ["Recursos", "Escribe lo que la empresa aprobó, no una estimación general.", [
        f("vigencia", "Año del presupuesto", "number", { min: 2020, max: 2100 }), f("presupuesto", "Presupuesto por rubro", "tabla", { min: 1, suma: "valor", c: [f("rubro", "Rubro", "select", { op: lista("Capacitación y formación|Mantenimiento de vehículos|Equipos y elementos de seguridad|Pruebas de alcohol y sustancias|Exámenes a conductores|Control de velocidad y GPS|Señalización y vías internas|Personal del PESV|Auditoría") }), f("detalle", "Detalle"), f("valor", "Valor (COP)", "number", { min: 0 })] }),
        f("acto", "Documento que aprueba el presupuesto", "text", { a: "Acta, resolución o acuerdo, con número y fecha." }), f("humanos", "Personas asignadas al PESV", "textarea", { a: "Cargos y dedicación." }), f("tecnicos", "Recursos técnicos asignados", "textarea", { a: "Equipos, software, vehículos de apoyo, alcoholímetros…" })]],
      ["Compras y contratistas", "", [
        f("compras", "Requisitos de seguridad para comprar o contratar vehículos y repuestos", "multi", { op: lista("Frenos ABS|Bolsas de aire frontales|Cinturones de tres puntos en todas las sillas|Control electrónico de estabilidad|Apoyacabezas en todas las sillas|Repuestos originales u homologados|Llantas con etiquetado y fecha de fabricación verificada|Concepto técnico previo del líder del PESV") }),
        f("resp_compras", "Cargo que verifica esos requisitos"), f("seguimiento", "Cómo se hace seguimiento a los contratistas", "textarea"), f("atiende", "Cargo que atiende a las entidades verificadoras")]],
      ["Participación", "", [f("reunion", "Fecha de la revisión anual con la dirección", "date"), f("habitos", "Acciones de la dirección para promover hábitos seguros", "textarea")]]],
    d: function (d, x) {
      return [["p", "El " + x.v("fecha") + ", el nivel directivo de " + x.e.razon_social + " (NIT " + x.e.nit + "), en cumplimiento del artículo 12 de la Ley 1503 de 2011 y del Paso 4 de la metodología adoptada por la Resolución 20223040040595 de 2022 del Ministerio de Transporte, asume los siguientes compromisos con el Plan Estratégico de Seguridad Vial:"], x.tabla("directivos"),
        ["ul", ["Establecer la política y los objetivos del PESV y mantenerlos alineados con la dirección de la empresa.", "Promover hábitos y comportamientos seguros en la vía: " + x.v("habitos"), "Garantizar los recursos financieros, técnicos y humanos que se detallan en esta acta.", "Verificar la seguridad en la compra o contratación de vehículos, repuestos y servicios.", "Hacer seguimiento a los contratistas: " + x.v("seguimiento"), "Hacer cumplir el plan anual de trabajo.", "Atender a las entidades verificadoras por medio de: " + x.v("atiende") + ".", "Participar al menos una vez al año en la revisión del plan. Próxima revisión: " + x.v("reunion") + "."]],
        ["h", "Presupuesto " + x.v("vigencia")], x.tabla("presupuesto"), ["p", "Aprobado mediante: " + x.v("acto") + "."], ["h", "Recursos humanos y técnicos"], x.dl([["Personas asignadas", "humanos"], ["Recursos técnicos", "tecnicos"]]),
        ["h", "Especificaciones de seguridad para compras"], x.ul("compras"), ["p", "Verifica: " + x.v("resp_compras") + "."], ["firmas", (d.directivos || []).map(function (m) { return [m.nombre || "", m.cargo || "", "Se compromete"]; })]];
    }
  };

  var MEDIO_EMERG = lista("Sismo o evacuación|Siniestro vial|Incendio|Primeros auxilios");
  P[5] = {
    doc: "Diagnóstico de seguridad vial",
    pide: "La línea base: sedes y servicios, contratistas, personas, vehículos, rutas y capacidad de respuesta a emergencias. Se actualiza cada año.",
    mod: [
      mod("Vehículos registrados", "vehiculos", function (x) { return x.veh.length ? null : "Registra los vehículos al servicio de la empresa"; }),
      mod("Datos completos de cada vehículo", "vehiculos", function (x) { var n = cuantos(x.veh, function (v) { return !v.marca || !v.modelo || !v.soat_vence || !v.vin || !v.numero_motor || !v.km_mes_estimado; }); return n ? n + " sin marca, modelo, VIN, motor, SOAT o km por mes" : null; }),
      mod("Conductores registrados", "conductores", function (x) { return x.cols.some(function (c) { return c.es_conductor; }) ? null : "Registra a quienes conducen para la empresa"; }),
      mod("Caracterización de las personas", "conductores", function (x) { var n = cuantos(x.cols, function (c) { return !c.fecha_nacimiento || !c.genero || !c.escolaridad || !c.tipo_vinculacion || !c.medio_transporte; }); return n ? n + " sin nacimiento, género, escolaridad, vinculación o medio de transporte" : null; }),
      mod("Licencia de cada conductor", "conductores", function (x) { var n = cuantos(x.cols, function (c) { return c.es_conductor && (!c.licencia_numero || !c.licencia_categoria || !c.licencia_vence); }); return n ? n + " sin número, categoría o vencimiento" : null; })],
    s: [
      ["Sedes y servicios", "", [f("sedes", "Sedes", "tabla", { min: 1, c: [f("nombre", "Sede"), f("direccion", "Dirección y municipio"), f("servicios", "Servicios que presta"), f("horario", "Horario"), f("personas", "Personas", "number", { min: 0 })], pre: function (x) { return x.e.direccion ? [{ nombre: "Sede principal", direccion: [x.e.direccion, x.e.municipio].filter(Boolean).join(", ") }] : null; } })]],
      ["Contratistas", "", [f("hay_contr", "¿Contratas servicios que implican desplazamientos?", "sino"), f("contratistas", "Contratistas y terceros", "tabla", { min: 1, si: es("hay_contr"), c: [f("nombre", "Nombre"), f("nit", "NIT o documento"), f("servicio", "Servicio"), f("vehiculos", "Vehículos", "number", { min: 0 }), f("conductores", "Conductores", "number", { min: 0 }), f("tipo", "Vínculo", "select", { op: lista("Permanente|Ocasional") })] })]],
      ["Rutas frecuentes", "", [f("rutas", "Rutas", "tabla", { min: 1, c: [f("origen", "Origen"), f("destino", "Destino"), f("km", "Kilómetros", "number", { min: 0 }), f("frecuencia", "Frecuencia", "select", { op: FREC }), f("via", "Tipo de vía", "select", { op: lista("Urbana|Nacional|Departamental|Terciaria o destapada|Fluvial o mixta") }), f("riesgo", "Punto crítico o riesgo principal")] })]],
      ["Personas y comportamiento vial", "Datos del último año.", [
        f("total_personas", "Total de colaboradores", "number", { min: 1 }), f("conductores_total", "Conductores", "number", { min: 0, pre: function (x) { return x.e.num_conductores; } }), f("motociclistas", "Motociclistas", "number", { min: 0 }), f("ciclistas", "Ciclistas", "number", { min: 0 }), f("peatones", "Peatones y usuarios de transporte público", "number", { min: 0 }),
        f("infracciones", "Comparendos de los conductores en el último año", "number", { min: 0, a: "Consúltalos en el SIMIT." }), f("fecha_simit", "Fecha de esa consulta", "date"), f("siniestros_previos", "Siniestros viales en el último año", "number", { min: 0, pre: function (x) { var h = App.hoy(); return x.sin.length ? cuantos(x.sin, function (s) { return App.dias(String(s.fecha).slice(0, 10)) > -366; }) : null; } })]],
      ["Preparación para emergencias", "", [
        f("capacitados", "Personas capacitadas en emergencias viales", "number", { min: 0 }), f("equipos", "Equipos disponibles", "tabla", { min: 1, c: [f("equipo", "Equipo", "text", { a: "Botiquín, extintor, camilla, kit de carretera…" }), f("cantidad", "Cantidad", "number", { min: 0 }), f("ubicacion", "Ubicación")] }),
        f("hubo_sim", "¿Hicieron simulacros en el último año?", "sino"), f("simulacros", "Simulacros", "tabla", { min: 1, si: es("hubo_sim"), c: [f("tipo", "Tipo", "select", { op: MEDIO_EMERG }), f("fecha", "Fecha", "date"), f("participantes", "Participantes", "number", { min: 0 })] })]],
      ["Conclusión", "", [f("fecha", "Fecha del diagnóstico", "date"), f("hallazgos", "Principales problemas encontrados", "textarea"), f("prioridades", "Prioridades para el plan anual", "textarea"), resp("elabora", "Quién lo elaboró", { pre: lider })]]],
    d: function (d, x) {
      var act = x.veh.filter(function (v) { return v.estado !== "inactivo"; });
      function grupo(l, k, n) { var m = {}; l.forEach(function (y) { var z = y[k] || "Sin dato"; m[z] = (m[z] || 0) + 1; }); return ["t", [n, "Personas"], Object.keys(m).sort().map(function (z) { return [z, m[z]]; })]; }
      var b = [x.empresa(), ["h", "1. Sedes y servicios"], x.tabla("sedes"), ["h", "2. Contratistas y terceros"], d.hay_contr === "no" ? ["p", "La empresa no contrata servicios que impliquen desplazamientos."] : x.tabla("contratistas"),
        ["h", "3. Personas"], x.dl([["Total de colaboradores", "total_personas"], ["Conductores", "conductores_total"], ["Motociclistas", "motociclistas"], ["Ciclistas", "ciclistas"], ["Peatones y transporte público", "peatones"], ["Comparendos del último año", "infracciones"], ["Fecha de la consulta", "fecha_simit"], ["Siniestros del último año", "siniestros_previos"]])];
      if (x.cols.length) b.push(["p", "Caracterización de las " + x.cols.length + " personas registradas en el sistema. El detalle individual se conserva en el módulo Conductores y no se publica aquí (Ley 1581 de 2012)."], grupo(x.cols, "genero", "Género"), grupo(x.cols, "escolaridad", "Escolaridad"), grupo(x.cols, "tipo_vinculacion", "Vinculación"), grupo(x.cols, "medio_transporte", "Medio de transporte"), grupo(x.cols.filter(function (c) { return c.es_conductor; }), "licencia_categoria", "Categoría de licencia"));
      b.push(["h", "4. Vehículos"], act.length ? ["t", ["Placa", "Tipo", "Marca y línea", "Modelo", "VIN y motor", "Kilometraje", "Km al mes", "SOAT", "RTM"], act.map(function (v) { return [v.placa, App.tipoVehiculo(v.tipo), [v.marca, v.linea].filter(Boolean).join(" ") || "—", v.modelo || "—", [v.vin, v.numero_motor].filter(Boolean).join(" · ") || "—", v.kilometraje == null ? "—" : App.fmtNum(v.kilometraje, 0), v.km_mes_estimado == null ? "—" : App.fmtNum(v.km_mes_estimado, 0), corta(v.soat_vence), corta(v.rtm_vence)]; })] : ["p", x.hueco("Vehículos registrados")],
        ["h", "5. Rutas frecuentes"], x.tabla("rutas"), ["h", "6. Preparación para emergencias"], x.dl([["Personas capacitadas", "capacitados"]]), x.tabla("equipos"), d.hubo_sim === "no" ? ["p", "No se realizaron simulacros en el último año."] : x.tabla("simulacros"),
        ["h", "7. Conclusiones"], x.dl([["Problemas encontrados", "hallazgos"], ["Prioridades", "prioridades"], ["Fecha del diagnóstico", "fecha"]]), ["p", "Este diagnóstico se actualiza cada año o cuando cambie de forma importante la operación."], ["firmas", [[x.v("elabora"), cargoLider(x) || "", "Elabora"]]]);
      return b;
    }
  };

  P[6] = {
    doc: "Procedimiento y matriz de riesgos viales",
    pide: "Cómo se identifican, analizan, valoran y tratan los riesgos viales. Se actualiza cada año y después de cada siniestro.",
    mod: [
      mod("Riesgos en la matriz", "riesgos", function (x) { return x.riesgos.length ? null : "Registra los riesgos viales de tu operación"; }),
      mod("Tratamiento de los riesgos críticos y moderados", "riesgos", function (x) { var n = cuantos(x.riesgos, function (r) { return r.valoracion !== "bajo" && !r.tratamiento; }); return n ? n + " sin tratamiento propuesto" : null; })],
    s: [
      ["Cómo se identifican", "", [
        f("fuentes", "Fuentes de información", "multi", { op: lista("Diagnóstico del Paso 5|Encuesta a los colaboradores|Inspecciones diarias|Comparendos e infracciones|Investigaciones de siniestros|Recorrido e inspección de rutas|Reportes de conductores|Datos de GPS o telemetría") }),
        f("actores", "Actores viales analizados", "multi", { op: ACTORES }), f("factores", "Factores analizados", "multi", { op: lista("Comportamiento humano|Velocidad|Vehículos|Vías y entorno|Planificación de los viajes"), debe: ["Comportamiento humano", "Velocidad", "Vehículos", "Vías y entorno", "Planificación de los viajes"], a: "La norma pide revisar todos." }), f("participan", "Quiénes participan", "text", { a: "Cargos o áreas." })]],
      ["Tratamiento y revisión", "", [
        f("plazo_critico", "Plazo para tratar un riesgo crítico (días)", "number", { min: 0, max: 90 }), f("plazo_moderado", "Plazo para tratar un riesgo moderado (días)", "number", { min: 1, max: 365 }), f("aprueba", "Cargo que aprueba los controles"), resp("responsable", "Responsable de actualizar la matriz", { pre: lider }), f("fecha", "Fecha de la última valoración", "date"), f("proxima", "Próxima revisión", "date", { a: "Máximo un año después." })]]],
    val: function (d) { return d.fecha && d.proxima && (new Date(d.proxima) - new Date(d.fecha)) / 864e5 > 366 ? ["La próxima revisión no puede quedar a más de un año de la última valoración."] : d.fecha && d.proxima && d.proxima <= d.fecha ? ["La próxima revisión debe ser posterior a la última valoración."] : []; },
    d: function (d, x) {
      var T = { critico: "Crítico", moderado: "Moderado", bajo: "Bajo" };
      return [["h", "1. Identificación"], ["p", "Se revisan estas fuentes: " + x.v("fuentes") + ". Actores viales: " + x.v("actores") + ". Factores: " + x.v("factores") + ". Participan: " + x.v("participan") + "."],
        ["h", "2. Análisis y valoración"], ["p", "Cada riesgo se califica de 1 a 3 en exposición y de 1 a 3 en probabilidad. El producto da su nivel."], ["t", ["Resultado", "Nivel", "Plazo de tratamiento"], [["6 a 9", "Crítico", x.v("plazo_critico") + " días"], ["3 a 4", "Moderado", x.v("plazo_moderado") + " días"], ["1 a 2", "Bajo", "Se mantiene en seguimiento"]]],
        ["h", "3. Tratamiento"], ["p", "Según el caso, el riesgo se evita, se elimina en su fuente, se modifica con controles o se acepta con justificación. Aprueba: " + x.v("aprueba") + "."],
        ["h", "4. Matriz de riesgos viales"], x.riesgos.length ? ["t", ["Proceso", "Actor vial", "Peligro", "Exp.", "Prob.", "Nivel", "Controles", "Tratamiento"], x.riesgos.map(function (r) { return [r.proceso || "—", r.actor_vial || "—", r.peligro, r.exposicion, r.probabilidad, r.nivel + " · " + (T[r.valoracion] || r.valoracion), r.controles || "—", r.tratamiento || "—"]; })] : ["p", x.hueco("Riesgos de la matriz")],
        ["h", "5. Revisión"], ["p", "Última valoración: " + x.v("fecha") + ". Próxima revisión: " + x.v("proxima") + ". También se revisa después de cada siniestro vial o cambio en la operación. Responsable: " + x.v("responsable") + "."], ["firmas", [[x.v("responsable"), "", "Responsable"], [x.v("aprueba"), "", "Aprueba"]]]];
    }
  };

  var INDICADORES = [
    ["TSV", "Tasa de siniestros viales por nivel de pérdida", "Siniestros × K ÷ kilómetros recorridos", "Trimestral y anual", "bea"], ["SSV", "Costos de siniestros viales por nivel de pérdida", "Costos directos + costos indirectos", "Trimestral y anual", "ea"],
    ["RSVI y GRV", "Riesgos viales identificados y gestión de riesgos altos", "Riesgos al final del año − riesgos al inicio del año", "Anual", "bea"], ["CM", "Cumplimiento de metas", "Metas alcanzadas ÷ metas definidas × 100", "Trimestral y anual", "bea"], ["CPlan", "Cumplimiento del plan anual", "Actividades ejecutadas ÷ programadas × 100", "Trimestral y anual", "bea"],
    ["%EJLC", "Excesos de jornada de conductores", "Excesos de jornada ÷ días trabajados por los conductores × 100", "Mensual y anual", "bea"], ["GVE", "Cobertura del programa de velocidad", "Vehículos en el programa ÷ vehículos usados × 100", "Mensual y anual", "ea"], ["ELVL", "Excesos del límite de velocidad", "Desplazamientos con exceso ÷ total de desplazamientos × 100", "Mensual y anual", "a"],
    ["IDP", "Inspecciones diarias", "Vehículos inspeccionados ÷ vehículos que trabajan × 100", "Mensual y anual", "bea"], ["CPMVh", "Cumplimiento del mantenimiento preventivo", "Mantenimientos ejecutados ÷ programados × 100", "Trimestral y anual", "bea"], ["CPFSV", "Cumplimiento del plan de formación", "Capacitaciones ejecutadas ÷ programadas × 100", "Trimestral y anual", "bea"],
    ["Cobertura", "Cobertura del plan de formación", "Colaboradores capacitados ÷ total de colaboradores × 100", "Trimestral y anual", "bea"], ["NCAC", "No conformidades de auditoría cerradas", "No conformidades cerradas ÷ identificadas × 100", "Anual", "bea"]];
  function indicadores(x) { var n = (x.e.nivel_pesv || "b").charAt(0); return INDICADORES.filter(function (i) { return i[4].indexOf(n) >= 0; }); }
  var OP_IND = function (x) { return indicadores(x).map(function (i) { return [i[0], i[0] + " · " + i[1]]; }); };

  P[7] = {
    doc: "Objetivos y metas del PESV",
    pide: "Objetivos medibles, coherentes con la política y con los riesgos encontrados. Se comunican a todos y se revisan cada año.",
    s: [
      ["Objetivos y metas", "Un renglón por meta. La meta debe ser un número que se pueda comprobar.", [
        f("metas", "Metas", "tabla", { min: 1, c: [f("objetivo", "Objetivo", "textarea"), f("indicador", "Indicador", "select", { cerrada: true, op: OP_IND }), f("base", "Punto de partida", "text", { a: "Valor actual, o «sin medición»." }), f("meta", "Meta (número)", "number"), f("unidad", "Unidad", "select", { op: lista("%|por K km|siniestros|riesgos|COP") }), f("plazo", "Plazo", "date"), resp("responsable", "Responsable")] })]],
      ["Seguimiento", "", [f("vigencia", "Año", "number", { min: 2020, max: 2100 }), f("medios", "Cómo se comunican", "multi", { op: MEDIOS }), f("fecha", "Fecha de aprobación", "date"), f("revision", "Fecha de la revisión anual", "date"), resp("aprueba", "Quién los aprueba", { pre: repLegal })]]],
    d: function (d, x) { return [["p", "Objetivos y metas de " + x.e.razon_social + " para " + x.v("vigencia") + ", coherentes con la Política de Seguridad Vial (Paso 3), la valoración de riesgos (Paso 6) y los programas (Paso 8)."], x.tabla("metas"), ["p", "Se comunican por: " + x.v("medios") + ". Aprobados el " + x.v("fecha") + ". Revisión anual: " + x.v("revision") + "."], ["firmas", [[x.v("aprueba"), "", "Aprueba"]]]]; }
  };

  // Paso 8: los cinco programas mínimos comparten ficha y cada uno agrega sus propias reglas.
  var PROG = [
    ["vel", "Velocidad segura", "GVE", [f("vel_urbana", "Límite en vía urbana (km/h)", "number", { min: 10, max: 50, a: "El máximo legal es 50." }), f("vel_escolar", "Límite en zona escolar o residencial (km/h)", "number", { min: 5, max: 30, a: "El máximo legal es 30." }), f("vel_carretera", "Límite en carretera (km/h)", "number", { min: 20, max: 90, a: "El máximo legal es 90." }), f("vel_equipo", "Cómo se mide la velocidad", "select", { op: lista("GPS con reporte de velocidad|Tacógrafo o registrador|Aplicación en el celular del vehículo|Revisión del SIMIT y reportes de pasajeros") }), f("vel_calibra", "Calibración o verificación del equipo", "text", { a: "Cada cuánto y quién la hace." }), f("vel_exceso", "Qué se hace ante un exceso", "textarea"), f("vel_reitera", "Qué se hace si se repite", "textarea")],
      function (x) { return [["t", ["Vía", "Límite de la empresa"], [["Urbana", x.v("vel_urbana") + " km/h"], ["Zona escolar o residencial", x.v("vel_escolar") + " km/h"], ["Carretera", x.v("vel_carretera") + " km/h"]]], x.dl([["Medición", "vel_equipo"], ["Calibración", "vel_calibra"], ["Ante un exceso", "vel_exceso"], ["Si se repite", "vel_reitera"]])]; }],
    ["fat", "Prevención de la fatiga", "%EJLC", [f("fat_jornada", "Jornada máxima al día (horas)", "number", { min: 1, max: 12 }), f("fat_continuo", "Conducción continua máxima (horas)", "number", { min: 1, max: 5, step: 0.5 }), f("fat_pausa", "Pausa después de ese tiempo (minutos)", "number", { min: 5, max: 120 }), f("fat_descanso", "Descanso entre jornadas (horas)", "number", { min: 8, max: 24 }), f("fat_noche", "Conducción nocturna", "select", { op: lista("No se permite|Solo con autorización previa|Permitida en turnos programados") }), f("fat_control", "Cómo se controla", "textarea", { a: "Registro de turnos, reporte del conductor, relevo…" })],
      function (x) { return [x.dl([["Jornada máxima", "fat_jornada", " horas al día"], ["Conducción continua", "fat_continuo", " horas"], ["Pausa", "fat_pausa", " minutos"], ["Descanso entre jornadas", "fat_descanso", " horas"], ["Conducción nocturna", "fat_noche"], ["Control", "fat_control"]])]; }],
    ["dis", "Prevención de la distracción", "", [f("dis_causas", "Principales distracciones encontradas", "multi", { op: lista("Celular|Manos libres|GPS o pantallas|Radio de comunicaciones|Comer o beber|Fumar|Conversar con pasajeros|Objetos sueltos en la cabina") }), f("dis_celular", "Regla sobre el celular", "select", { op: lista("Prohibido, incluso con manos libres|Prohibido, salvo manos libres para llamadas de la operación") }), f("dis_urgente", "Qué hace el conductor si debe responder"), f("dis_control", "Cómo se controla", "textarea")],
      function (x) { return [x.dl([["Distracciones encontradas", "dis_causas"], ["Celular", "dis_celular"], ["Si debe responder", "dis_urgente"], ["Control", "dis_control"]])]; }],
    ["alc", "Cero tolerancia al alcohol y las sustancias psicoactivas", "", [f("alc_pruebas", "Pruebas que hace la empresa", "multi", { op: lista("Alcohol con alcohosensor|Sustancias psicoactivas en saliva|Sustancias psicoactivas en orina") }), f("alc_cuando", "Cuándo se hacen", "multi", { op: lista("Al azar|Antes de cada turno|Después de un siniestro|Ante sospecha|Al ingresar a la empresa") }), f("alc_porc", "Conductores evaluados al mes (%)", "number", { min: 1, max: 100 }), f("alc_quien", "Quién las aplica", "text", { a: "Cargo o laboratorio, con su idoneidad." }), f("alc_consent", "¿Hay consentimiento informado firmado?", "sino", { debe: "si" }), f("alc_positivo", "Qué se hace ante un positivo", "textarea", { a: "Retiro inmediato del vehículo, prueba confirmatoria, relevo, apoyo y proceso." }), f("alc_medic", "Reporte de medicamentos que afectan la conducción", "textarea")],
      function (x) { return [x.dl([["Pruebas", "alc_pruebas"], ["Cuándo", "alc_cuando"], ["Conductores evaluados al mes", "alc_porc", " %"], ["Aplica", "alc_quien"], ["Consentimiento informado", "alc_consent"], ["Ante un positivo", "alc_positivo"], ["Medicamentos", "alc_medic"]])]; }],
    ["vul", "Protección de actores viales vulnerables", "", [f("vul_actores", "Actores que protege", "multi", { op: lista("Peatones|Ciclistas|Motociclistas|Pasajeros|Niños|Adultos mayores|Personas con discapacidad") }), f("vul_epp", "Elementos de protección que exige o entrega", "multi", { op: lista("Casco certificado|Chaleco o prendas reflectivas|Guantes|Protecciones de rodilla y codo|Luces para bicicleta|Calzado cerrado") }), f("vul_entrega", "Cómo se entregan y se reponen"), f("vul_directriz", "Directrices para los conductores", "textarea", { a: "Distancia al adelantar ciclistas, prioridad del peatón, ascenso y descenso de pasajeros…" })],
      function (x) { return [x.dl([["Actores", "vul_actores"], ["Elementos de protección", "vul_epp"], ["Entrega y reposición", "vul_entrega"], ["Directrices", "vul_directriz"]])]; }]];
  P[8] = {
    doc: "Programas de gestión de riesgos críticos y factores de desempeño",
    pide: "Cinco programas mínimos, cada uno con línea base, metas, actividades, responsable y presupuesto. Se revisan cada trimestre.",
    s: PROG.map(function (g) {
      var k = g[0];
      return [g[1], "", g[3].concat([
        f(k + "_alcance", "A quién aplica", "text", { a: "Cargos, sedes o vehículos." }), resp(k + "_resp", "Responsable", { pre: lider }), f(k + "_inicio", "Fecha de inicio", "date"), f(k + "_dur", "Duración (meses)", "number", { min: 1, max: 60 }),
        f(k + "_ind", "Indicador", "text", { pre: function (x) { var i = indicadores(x).filter(function (y) { return y[0] === g[2]; })[0]; return i ? i[0] + ": " + i[1] : null; } }), f(k + "_base", "Línea base", "text", { a: "Valor actual, o «sin medición»." }), f(k + "_meta", "Meta"), f(k + "_presup", "Presupuesto (COP)", "number", { min: 0 }),
        f(k + "_acts", "Actividades y cronograma", "tabla", { min: 1, c: [f("actividad", "Actividad"), resp("responsable", "Responsable"), f("fecha", "Fecha", "date")] })])];
    }).concat([["Seguimiento", "", [f("seguimiento", "Cada cuánto se revisan", "select", { cerrada: true, op: FREC_TRIM, a: "Lo mínimo es cada trimestre." }), f("fecha", "Fecha de aprobación", "date"), resp("aprueba", "Quién los aprueba", { pre: repLegal })]]]),
    d: function (d, x) {
      var b = [["p", "Programas de " + x.e.razon_social + " para controlar los factores que más aportan a los siniestros viales. Se revisan con periodicidad " + x.min("seguimiento") + "."]];
      PROG.forEach(function (g, i) { var k = g[0]; b.push(["h", (i + 1) + ". " + g[1]], x.dl([["Alcance", k + "_alcance"], ["Responsable", k + "_resp"], ["Inicio", k + "_inicio"], ["Duración", k + "_dur", " meses"], ["Indicador", k + "_ind"], ["Línea base", k + "_base"], ["Meta", k + "_meta"], ["Presupuesto (COP)", k + "_presup"]]), ["s", "Lineamientos"]); b.push.apply(b, g[4](x)); b.push(["s", "Actividades"], x.tabla(k + "_acts")); });
      return b.concat([["p", "Aprobados el " + x.v("fecha") + "."], ["firmas", [[x.v("aprueba"), "", "Aprueba"]]]]);
    }
  };

  P[9] = {
    doc: "Plan anual de trabajo del PESV",
    pide: "Actividades del año con responsable, fecha y recursos, ligadas a los objetivos, los riesgos y los programas.",
    mod: [
      mod("Actividades del año", "plan-anual", function (x) { return x.act.length ? null : "Agrega las actividades programadas"; }),
      mod("Responsable y fecha en cada actividad", "plan-anual", function (x) { var n = cuantos(x.act, function (a) { return !a.responsable || !a.programada_para; }); return n ? n + " sin responsable o fecha" : null; }),
      mod("Metas marcadas en el plan", "plan-anual", function (x) { return x.act.some(function (a) { return a.meta; }) ? null : "Marca al menos una actividad como meta"; })],
    s: [["Aprobación y recursos", "", [f("vigencia", "Año del plan", "number", { min: 2020, max: 2100, pre: function (x) { return x.anio; } }), f("presupuesto", "Presupuesto total (COP)", "number", { min: 0, pre: function (x) { var p = (x.D[4] || {}).presupuesto; return p && p.length ? p.reduce(function (s, r) { return s + (Number(r.valor) || 0); }, 0) : null; } }), f("recursos", "Recursos técnicos y humanos", "textarea"), f("seguimiento", "Cada cuánto se revisa", "select", { cerrada: true, op: FREC_TRIM }), f("fecha", "Fecha de aprobación", "date"), resp("elabora", "Quién lo elabora", { pre: lider }), resp("aprueba", "Quién lo aprueba", { pre: repLegal })]]],
    d: function (d, x) {
      return [["p", "Plan anual de trabajo " + x.v("vigencia") + " de " + x.e.razon_social + ". Presupuesto: " + x.v("presupuesto") + " COP. Seguimiento: " + x.min("seguimiento") + "."], x.act.length ? ["t", ["Paso", "Actividad", "Responsable", "Programada", "Ejecutada", "Meta"], x.act.map(function (a) { return [a.paso || "—", a.actividad, a.responsable || "—", a.programada_para ? App.fecha(a.programada_para) : "—", a.ejecutada_en ? App.fecha(a.ejecutada_en) : "Pendiente", a.meta ? "Sí" : "No"]; })] : ["p", x.hueco("Actividades del año")],
        x.dl([["Recursos", "recursos"], ["Fecha de aprobación", "fecha"]]), ["firmas", [[x.v("elabora"), "", "Elabora"], [x.v("aprueba"), "", "Aprueba"]]]];
    }
  };

  var ROLES10 = ["Líder del PESV", "Integrantes del comité", "Capacitadores", "Planificadores de rutas", "Personal de mantenimiento", "Auditores", "Brigadistas", "Investigadores de siniestros", "Conductores"];
  P[10] = {
    doc: "Perfiles de competencia y plan anual de formación",
    pide: "Educación, formación y experiencia que exige cada rol, y el plan de capacitación del año por tipo de actor vial.",
    mod: [
      mod("Capacitaciones programadas", "capacitacion", function (x) { return x.caps.length ? null : "Programa las capacitaciones del año"; }),
      mod("Horas, modalidad y responsable de cada capacitación", "capacitacion", function (x) { var n = cuantos(x.caps, function (c) { return !c.intensidad_horas || !c.modalidad || !c.responsable || !c.actor_vial; }); return n ? n + " con datos incompletos" : null; })],
    s: [
      ["Competencia por rol", "Escribe lo que la empresa exige. Si un rol no existe en tu empresa, escribe «No aplica».", [f("roles", "Perfiles", "tabla", { fijas: function (x) { return x.e.nivel_pesv === "basico" ? ROLES10.filter(function (r) { return r !== "Integrantes del comité"; }) : ROLES10; }, fija: "Rol", c: [f("educacion", "Educación"), f("formacion", "Formación en seguridad vial"), f("experiencia", "Experiencia")] })]],
      ["Plan de formación", "", [f("vigencia", "Año", "number", { min: 2020, max: 2100, pre: function (x) { return x.anio; } }), f("actores", "Actores viales incluidos", "multi", { op: ACTORES }), f("evaluacion", "Cómo se evalúa lo aprendido", "select", { op: lista("Prueba escrita o virtual|Prueba práctica de conducción|Prueba escrita y práctica|Observación en ruta") }), f("minimo", "Puntaje mínimo para aprobar (%)", "number", { min: 1, max: 100 }), f("recursos", "Recursos", "text", { a: "Presupuesto, ARL, SENA, plataforma…" }), resp("responsable", "Responsable del plan", { pre: lider }), f("fecha", "Fecha de aprobación", "date"), resp("aprueba", "Quién lo aprueba", { pre: repLegal })]]],
    d: function (d, x) {
      return [["h", "1. Competencia por rol"], x.tabla("roles"), ["h", "2. Plan de formación " + x.v("vigencia")], x.caps.length ? ["t", ["Tema", "Dirigida a", "Modalidad", "Horas", "Responsable", "Programada", "Ejecutada"], x.caps.map(function (c) { return [c.tema, c.actor_vial || "—", c.modalidad || "—", c.intensidad_horas == null ? "—" : c.intensidad_horas, c.responsable || "—", c.programada_para ? App.fecha(c.programada_para) : "—", c.ejecutada_en ? App.fecha(c.ejecutada_en) : "Pendiente"]; })] : ["p", x.hueco("Capacitaciones programadas")],
        x.dl([["Actores viales", "actores"], ["Evaluación", "evaluacion"], ["Puntaje mínimo", "minimo", " %"], ["Recursos", "recursos"], ["Responsable", "responsable"], ["Aprobado el", "fecha"]]), ["firmas", [[x.v("responsable"), "", "Responsable"], [x.v("aprueba"), "", "Aprueba"]]]];
    }
  };

  P[11] = {
    doc: "Procedimiento de responsabilidad y comportamiento seguro",
    pide: "Requisitos para contratar conductores, responsabilidades de cada nivel y evaluación anual del comportamiento en la vía.",
    s: [
      ["Contratación de conductores", "", [f("edad_min", "Edad mínima", "number", { min: 18, max: 40 }), f("exp_min", "Experiencia mínima (años)", "number", { min: 0, max: 20 }), f("pruebas", "Pruebas de ingreso", "multi", { op: lista("Teórica de normas de tránsito|Práctica de conducción|Psicotécnica|Alcohol y sustancias psicoactivas") }), f("examenes", "Exámenes médicos de ingreso", "multi", { op: lista("Visiometría|Audiometría|Coordinación motriz|Examen médico general|Laboratorio clínico") }), f("simit", "Comparendos pendientes al ingresar", "select", { op: lista("No se contrata con comparendos pendientes|Se contrata con acuerdo de pago vigente") }), f("contrata", "Cargo que verifica estos requisitos")]],
      ["Responsabilidades", "", [f("resp_dir", "Del nivel directivo", "textarea"), f("resp_mandos", "De los jefes de área", "textarea"), f("resp_cond", "De los conductores", "textarea"), f("resp_todos", "De los demás colaboradores", "textarea")]],
      ["Evaluación anual", "", [f("criterios", "Qué se evalúa", "multi", { op: lista("Siniestros|Infracciones|Quejas y reportes|Capacitaciones cumplidas"), debe: ["Siniestros", "Infracciones", "Quejas y reportes", "Capacitaciones cumplidas"], a: "La norma pide los cuatro." }), f("mes", "Fecha de la próxima evaluación", "date"), resp("evalua", "Quién evalúa"), f("reconoce", "Reconocimiento al buen desempeño"), f("corrige", "Qué se hace con un resultado bajo", "textarea"), f("estrategia", "Estrategia para que unos cuiden a otros", "textarea", { a: "Comportamiento interdependiente: observación entre pares, reporte sin represalias, padrinos de ruta…" }), f("fecha", "Fecha de aprobación", "date")]]],
    d: function (d, x) { return [["h", "1. Requisitos de contratación"], x.dl([["Edad mínima", "edad_min", " años"], ["Experiencia mínima", "exp_min", " años"], ["Pruebas", "pruebas"], ["Exámenes médicos", "examenes"], ["Comparendos", "simit"], ["Verifica", "contrata"]]), ["h", "2. Responsabilidades"], x.dl([["Nivel directivo", "resp_dir"], ["Jefes de área", "resp_mandos"], ["Conductores", "resp_cond"], ["Demás colaboradores", "resp_todos"]]), ["h", "3. Evaluación anual del desempeño vial"], x.dl([["Criterios", "criterios"], ["Próxima evaluación", "mes"], ["Evalúa", "evalua"], ["Reconocimiento", "reconoce"], ["Resultado bajo", "corrige"]]), ["h", "4. Comportamiento interdependiente"], x.pt("estrategia"), ["p", "Aprobado el " + x.v("fecha") + "."], ["firmas", [[x.v("evalua"), "", "Responsable"]]]]; }
  };

  P[12] = {
    doc: "Plan de preparación y respuesta ante emergencias viales",
    pide: "A quién se llama, qué se hace en el sitio, dónde se atiende a los heridos y un simulacro al año como mínimo.",
    s: [
      ["Cadena de llamado", "En orden: quién se entera primero y a quién avisa.", [f("cadena", "Contactos internos", "tabla", { min: 2, c: [resp("nombre", "Nombre", { cargo: "cargo" }), f("cargo", "Cargo"), f("telefono", "Teléfono 24 horas", "tel"), f("accion", "Qué hace")] }), f("externos", "Contactos externos", "tabla", { min: 1, c: [f("entidad", "Entidad"), f("telefono", "Teléfono", "tel")], a: "ARL, aseguradora, policía de tránsito, grúa. La línea 123 ya va en el documento." })]],
      ["Riesgos y centros de atención", "", [f("riesgos", "Emergencias posibles en las rutas", "multi", { op: lista("Choque|Atropello|Volcamiento|Caída de motocicleta|Incendio del vehículo|Derrame de carga o residuos|Falla mecánica en vía|Derrumbe o inundación|Orden público") }), f("centros", "Centros médicos en las rutas", "tabla", { min: 1, c: [f("nombre", "Centro médico"), f("municipio", "Municipio"), f("nivel", "Nivel", "select", { cerrada: true, op: lista("1|2|3|4") }), f("telefono", "Teléfono", "tel")] })]],
      ["Actuación", "", [f("proteger", "Proteger: cómo se asegura la escena", "textarea"), f("avisar", "Avisar: qué se informa y a quién", "textarea"), f("socorrer", "Socorrer: qué hace el brigadista y qué no", "textarea"), f("brigada", "Brigadistas en emergencias viales", "tabla", { min: 1, c: [resp("nombre", "Nombre"), f("formacion", "Formación"), f("vence", "Vigente hasta", "date")] }), f("equipos", "Equipo en cada vehículo", "multi", { op: lista("Botiquín|Extintor vigente|Señales reflectivas|Chaleco reflectivo|Linterna|Gato y cruceta|Tacos|Llanta de repuesto") })]],
      ["Simulacro", "Al menos uno al año.", [f("simulacro", "Fecha del próximo simulacro", "date"), f("escenario", "Escenario"), resp("responsable", "Responsable del plan", { pre: lider }), f("fecha", "Fecha de aprobación", "date")]]],
    d: function (d, x) { return [["h", "1. Cadena de llamado"], ["p", "Ante cualquier emergencia vial se llama primero a la línea 123 y después a los contactos internos, en este orden:"], x.tabla("cadena"), ["s", "Contactos externos"], x.tabla("externos"), ["h", "2. Emergencias previstas"], x.ul("riesgos"), ["h", "3. Centros médicos en las rutas"], x.tabla("centros"), ["h", "4. Protocolo PAS"], x.dl([["Proteger", "proteger"], ["Avisar", "avisar"], ["Socorrer", "socorrer"]]), ["h", "5. Brigada y equipos"], x.tabla("brigada"), ["s", "Equipo en cada vehículo"], x.ul("equipos"), ["h", "6. Simulacro anual"], x.dl([["Fecha", "simulacro"], ["Escenario", "escenario"]]), ["p", "Después de cada simulacro o emergencia se documentan los resultados y se ajusta el plan. Aprobado el " + x.v("fecha") + "."], ["firmas", [[x.v("responsable"), "", "Responsable"]]]]; }
  };

  P[13] = {
    doc: "Procedimiento de investigación interna de siniestros viales",
    pide: "Quién investiga, con qué método y en qué plazo, y cómo se divulgan las lecciones aprendidas.",
    s: [
      ["Reporte y equipo", "", [f("plazo_reporte", "Plazo para reportar internamente (horas)", "number", { min: 1, max: 48 }), f("canal", "Canal de reporte"), f("equipo", "Equipo investigador", "tabla", { min: 2, c: [resp("nombre", "Nombre", { cargo: "cargo" }), f("cargo", "Cargo"), f("formacion", "Formación en investigación")] }), f("plazo_inv", "Plazo para terminar la investigación (días)", "number", { min: 1, max: 60, a: "Para accidentes de trabajo, la Resolución 1401 de 2007 da 15 días." })]],
      ["Método", "", [f("metodo", "Metodología", "select", { op: lista("Árbol de causas|Espina de pescado|Cinco porqués|Matriz de Haddon") }), f("factores", "Factores que analiza", "multi", { op: lista("Humano|Vehículo|Infraestructura y entorno"), debe: ["Humano", "Vehículo", "Infraestructura y entorno"], a: "La norma pide los tres." }), f("evidencias", "Evidencias que se recogen", "multi", { op: lista("Fotos y videos|Croquis|Informe policial (IPAT)|Versiones y testimonios|Inspección diaria del vehículo|Hoja de vida del vehículo|Datos de GPS|Prueba de alcohol y sustancias") })]],
      ["Cierre", "", [f("plan_accion", "Quién aprueba el plan de acción"), f("eficacia", "Verificación de la eficacia (días después)", "number", { min: 15, max: 365 }), f("lecciones", "Cómo se divulgan las lecciones aprendidas", "multi", { op: MEDIOS }), resp("responsable", "Responsable del procedimiento", { pre: lider }), f("fecha", "Fecha de aprobación", "date")]]],
    d: function (d, x) { return [["h", "1. Reporte"], ["p", "Todo siniestro vial se reporta por " + x.v("canal") + " en un plazo máximo de " + x.v("plazo_reporte") + " horas."], ["h", "2. Equipo investigador"], x.tabla("equipo"), ["h", "3. Investigación"], ["ul", ["Metodología: " + x.v("metodo") + ".", "Factores: " + x.v("factores") + ".", "Evidencias: " + x.v("evidencias") + ".", "Se identifican las causas inmediatas, las causas raíz y las fallas de control.", "Plazo: " + x.v("plazo_inv") + " días."]], ["h", "4. Plan de acción y lecciones"], ["ul", ["El plan de acción define actividad, responsable y fecha. Lo aprueba: " + x.v("plan_accion") + ".", "La eficacia se verifica " + x.v("eficacia") + " días después del cierre.", "Las lecciones se divulgan por: " + x.v("lecciones") + ", sin exponer datos personales de los involucrados."]], ["h", "5. Investigaciones registradas"], x.sin.length ? ["t", ["Fecha", "Tipo", "Lugar", "Causa raíz", "Estado"], x.sin.map(function (s) { return [App.fecha(String(s.fecha).slice(0, 10)), s.tipo_evento || "—", s.lugar || "—", s.causa_raiz || "Pendiente", s.estado_investigacion ? s.estado_investigacion.replace(/_/g, " ") : "Sin definir"]; })] : ["p", "No hay siniestros viales registrados a la fecha."], ["p", "Aprobado el " + x.v("fecha") + "."], ["firmas", [[x.v("responsable"), "", "Responsable"]]]]; }
  };

  P[14] = {
    doc: "Protocolo de vías seguras administradas por la organización",
    pide: "Aplica si la empresa tiene vías internas, parqueaderos, patios o accesos. Si no tiene, el documento deja la constancia.",
    s: [
      ["Vías internas", "", [f("hay", "¿La empresa administra vías internas, parqueaderos o accesos?", "sino"), f("constancia", "Por qué no tiene vías a cargo", "textarea", { si: es("hay", "no"), a: "Ejemplo: funciona en un local arrendado sin parqueadero propio." }), f("vias", "Vías y zonas", "tabla", { min: 1, si: es("hay"), c: [f("zona", "Zona o vía"), f("sede", "Sede"), f("usuarios", "Quiénes circulan"), f("limite", "Velocidad máxima (km/h)", "number", { min: 5, max: 30 })] })]],
      ["Conflictos y mejoras", "", [f("conflictos", "Zonas de conflicto", "tabla", { min: 1, si: es("hay"), c: [f("zona", "Zona"), f("problema", "Problema", "text", { a: "Cruce de peatones y ambulancias, poca luz…" }), f("accion", "Acción"), resp("responsable", "Responsable"), f("fecha", "Fecha", "date")] }), f("senales", "Señalización existente", "multi", { si: es("hay"), op: lista("Límite de velocidad|Senderos peatonales|Cruces peatonales|Sentido de circulación|Zonas de parqueo|Pare y ceda el paso|Reductores de velocidad|Salidas de emergencia") })]],
      ["Inspección y mantenimiento", "", [f("inspeccion", "Próxima inspección", "date", { si: es("hay"), a: "Al menos una al año." }), resp("inspecciona", "Quién inspecciona", { si: es("hay") }), f("mantenimiento", "Mantenimiento preventivo de vías y señales", "textarea", { si: es("hay") }), f("siniestros", "Siniestros en estas vías en el último año", "number", { min: 0, si: es("hay") }), f("fecha", "Fecha del documento", "date"), resp("responsable", "Responsable", { pre: lider })]]],
    d: function (d, x) {
      if (d.hay === "no") return [["p", x.e.razon_social + " deja constancia de que no administra vías internas, parqueaderos ni accesos vehiculares. Motivo: " + x.v("constancia")], ["p", "Si esta condición cambia, la empresa aplicará el Paso 14 de la Res. 40595 de 2022. Fecha: " + x.v("fecha") + "."], ["firmas", [[x.v("responsable"), "", "Responsable"]]]];
      return [["h", "1. Vías y zonas"], x.tabla("vias"), ["h", "2. Zonas de conflicto y plan de acción"], x.tabla("conflictos"), ["h", "3. Señalización"], x.ul("senales"), ["h", "4. Inspección y mantenimiento"], x.dl([["Próxima inspección", "inspeccion"], ["Inspecciona", "inspecciona"], ["Mantenimiento", "mantenimiento"], ["Siniestros del último año", "siniestros"]]), ["p", "Fecha: " + x.v("fecha") + "."], ["firmas", [[x.v("responsable"), "", "Responsable"]]]];
    }
  };

  P[15] = {
    doc: "Procedimiento de planificación de desplazamientos laborales",
    pide: "Cómo se autoriza, prepara, controla y cierra cada viaje de trabajo, incluidos los de urgencia.",
    s: [
      ["Antes de salir", "", [f("antelacion", "Antelación para pedir un viaje (horas)", "number", { min: 0, max: 168 }), f("autoriza", "Cargo que autoriza"), f("formato", "Dónde se registra el viaje"), f("req_cond", "Requisitos del conductor", "multi", { op: lista("Licencia vigente y de la categoría|Sin comparendos pendientes|Descanso mínimo cumplido|Capacitaciones al día|Prueba de alcohol negativa|Apto en el examen médico") }), f("req_veh", "Requisitos del vehículo", "multi", { op: lista("SOAT vigente|Revisión técnico-mecánica vigente|Inspección diaria aprobada|Mantenimiento al día|Equipo de carretera completo|Habilitación o permiso especial") }), f("urgencias", "Reglas para salidas urgentes", "textarea", { a: "Traslados de pacientes o servicios sin programar." })]],
      ["En la ruta", "", [f("hora_ini", "Hora más temprana de salida", "time"), f("hora_fin", "Hora límite de llegada", "time", { a: "Para servicios de 24 horas, escribe 23:59 y explica la regla en salidas urgentes." }), f("paradas", "Paradas seguras autorizadas", "textarea"), f("puntos", "Puntos críticos de las rutas", "textarea"), f("control", "Cómo se hace seguimiento", "multi", { op: lista("GPS|Llamada en paradas programadas|WhatsApp corporativo sin conducir|Radio de comunicaciones|Planilla de recorrido") }), f("reporte", "Qué hace el conductor ante un imprevisto", "textarea")]],
      ["Instalaciones y extramurales", "", [f("ingreso", "Ingreso y salida de vehículos de las instalaciones", "textarea"), f("extramural", "¿Hay salidas a veredas o jornadas extramurales?", "sino"), f("extra_reglas", "Reglas para salidas extramurales", "textarea", { si: es("extramural"), a: "Estado de la vía, clima, orden público, transporte fluvial o a lomo." })]],
      ["Al terminar", "", [f("cierre", "Qué se registra al finalizar", "multi", { op: lista("Kilometraje final|Novedades del vehículo|Hora de llegada|Combustible|Incidentes en la vía") }), resp("responsable", "Responsable del procedimiento", { pre: lider }), f("fecha", "Fecha de aprobación", "date")]]],
    d: function (d, x) {
      var p8 = x.D[8] || {}, b = [["h", "1. Solicitud y autorización"], ["p", "Todo viaje se solicita con " + x.v("antelacion") + " horas de antelación, lo autoriza " + x.v("autoriza") + " y se registra en " + x.v("formato") + "."], ["s", "Requisitos del conductor"], x.ul("req_cond"), ["s", "Requisitos del vehículo"], x.ul("req_veh"), ["s", "Salidas urgentes"], x.pt("urgencias"), ["h", "2. Durante el recorrido"], x.dl([["Salida desde", "hora_ini"], ["Llegada máxima", "hora_fin"], ["Paradas seguras", "paradas"], ["Puntos críticos", "puntos"], ["Seguimiento", "control"], ["Imprevistos", "reporte"]])];
      if (p8.fat_continuo) b.push(["p", "Límites del Paso 8: conducción continua de " + p8.fat_continuo + " horas" + (p8.fat_pausa ? ", pausa de " + p8.fat_pausa + " minutos" : "") + (p8.fat_jornada ? " y jornada máxima de " + p8.fat_jornada + " horas" : "") + (p8.vel_urbana && p8.vel_carretera ? ". Velocidad: " + p8.vel_urbana + " km/h en vía urbana y " + p8.vel_carretera + " km/h en carretera" : "") + "."]);
      b.push(["s", "Rutas frecuentes"], ((x.D[5] || {}).rutas || []).length ? ["t", ["Origen", "Destino", "Kilómetros", "Punto crítico"], x.D[5].rutas.map(function (r) { return [r.origen || "—", r.destino || "—", r.km == null ? "—" : r.km, r.riesgo || "—"]; })] : ["p", "Las rutas se detallan en el diagnóstico (Paso 5)."], ["h", "3. Instalaciones y salidas extramurales"], x.pt("ingreso"));
      b.push(d.extramural === "no" ? ["p", "La empresa no realiza salidas extramurales."] : x.pt("extra_reglas"), ["h", "4. Cierre del viaje"], x.ul("cierre"), ["p", "Aprobado el " + x.v("fecha") + "."], ["firmas", [[x.v("responsable"), "", "Responsable"]]]); return b;
    }
  };

  P[16] = {
    doc: "Protocolo de inspección diaria de vehículos y equipos",
    pide: "Quién inspecciona, quién controla y qué se revisa antes de operar. Los registros se guardan al menos 1 año.",
    s: [["Inspección diaria", "La lista de chequeo ya está en la app del conductor.", [
      f("quien", "Cargos que hacen la inspección", "text", { a: "Normalmente, quien conduce." }), resp("controla", "Quién controla que se haga"), f("momento", "Cuándo se hace", "select", { op: lista("Antes de iniciar cada turno|Antes del primer viaje del día|Antes de cada viaje") }), f("elementos", "Elementos que se revisan", "multi", { op: lista("Documentos|Luces|Llantas|Niveles de fluidos|Frenos|Cinturones de seguridad|Limpiabrisas|Espejos|Equipo de prevención y seguridad|Casco (motocicletas)") }),
      f("critica", "Qué se hace si hay una falla crítica", "textarea", { a: "El sistema bloquea el vehículo. Explica quién lo libera y cómo se reemplaza." }), f("libera", "Cargo que autoriza volver a operar"), f("equipos", "Equipos de seguridad que se inspeccionan aparte", "text", { a: "Extintores, camillas, botiquines… y cada cuánto." }), f("conserva", "Años que se guardan los registros", "number", { min: 1, max: 20 }), f("noautom", "Inspección de bicicletas y motocicletas de colaboradores", "textarea"), f("fecha", "Fecha de aprobación", "date"), resp("aprueba", "Quién lo aprueba", { pre: lider })]]],
    d: function (d, x) { return [["dl", [["Hace la inspección", x.v("quien")], ["Controla", x.v("controla")], ["Momento", x.v("momento")], ["Conservación de registros", x.v("conserva") + " año(s)"]]], ["h", "1. Qué se revisa"], x.ul("elementos"), ["h", "2. Fallas críticas"], ["p", "Un vehículo con una falla crítica no sale a operar. " + x.v("critica")], ["p", "Autoriza volver a operar: " + x.v("libera") + "."], ["h", "3. Otros equipos y vehículos"], x.dl([["Equipos de seguridad", "equipos"], ["Bicicletas y motocicletas de colaboradores", "noautom"]]), ["p", "Los registros se guardan en Integral SGSST. " + (x.nInsp == null ? "" : "A la fecha hay " + x.nInsp + " inspecciones registradas en el año. ") + "Aprobado el " + x.v("fecha") + "."], ["firmas", [[x.v("aprueba"), "", "Aprueba"]]]]; }
  };

  P[17] = {
    doc: "Plan de mantenimiento preventivo y hoja de vida de vehículos",
    pide: "Frecuencia de cada mantenimiento, quién lo hace y la hoja de vida de cada vehículo.",
    mod: [mod("Mantenimientos preventivos programados", "mantenimiento", function (x) { var act = x.veh.filter(function (v) { return v.estado !== "inactivo"; }), con = {}; x.mant.forEach(function (m) { if (m.tipo === "preventivo") con[m.vehiculo_id] = 1; }); var n = cuantos(act, function (v) { return !con[v.id]; }); return !act.length ? "Registra primero los vehículos" : n ? n + " vehículos sin mantenimiento preventivo" : null; })],
    s: [
      ["Rutina preventiva", "Usa el manual del fabricante.", [f("rutina", "Actividades", "tabla", { min: 3, c: [f("actividad", "Actividad", "text", { a: "Aceite, frenos, llantas, alineación…" }), f("km", "Cada cuántos km", "number", { min: 0 }), f("meses", "O cada cuántos meses", "number", { min: 0 }), f("quien", "Quién la hace")] })]],
      ["Talleres y repuestos", "", [f("talleres", "Talleres", "tabla", { min: 1, c: [f("nombre", "Taller"), f("nit", "NIT"), f("servicio", "Servicio")] }), f("repuestos", "Requisito de los repuestos", "select", { op: lista("Originales|Originales u homologados") }), f("trazabilidad", "Cómo se registra lo reparado y lo reemplazado", "textarea"), f("adquisicion", "Dónde están los datos de compra de cada vehículo")]],
      ["Vehículos de colaboradores y contratistas", "", [f("hay_col", "¿Se usan vehículos de colaboradores para trabajar?", "sino"), f("col_reglas", "Cómo se verifica su mantenimiento", "textarea", { si: es("hay_col") }), f("correctivo", "Qué se hace ante una falla", "textarea"), resp("responsable", "Responsable del mantenimiento"), f("fecha", "Fecha de aprobación", "date")]]],
    d: function (d, x) {
      var pl = {}; x.veh.forEach(function (v) { pl[v.id] = v.placa; });
      return [["h", "1. Rutina preventiva"], x.tabla("rutina"), ["h", "2. Talleres y repuestos"], x.tabla("talleres"), x.dl([["Repuestos", "repuestos"], ["Trazabilidad", "trazabilidad"], ["Datos de adquisición", "adquisicion"], ["Ante una falla", "correctivo"]]), ["h", "3. Vehículos de colaboradores"], d.hay_col === "no" ? ["p", "La empresa no usa vehículos de colaboradores para el trabajo."] : x.pt("col_reglas"),
        ["h", "4. Mantenimientos registrados"], x.mant.length ? ["t", ["Placa", "Tipo", "Actividad", "Taller", "Programado", "Ejecutado", "Km"], x.mant.map(function (m) { return [pl[m.vehiculo_id] || "—", m.tipo === "preventivo" ? "Preventivo" : "Correctivo", m.descripcion || "—", m.proveedor || "—", m.programado_para ? App.fecha(m.programado_para) : "—", m.ejecutado_en ? App.fecha(m.ejecutado_en) : "Pendiente", m.kilometraje == null ? "—" : App.fmtNum(m.kilometraje, 0)]; })] : ["p", x.hueco("Mantenimientos programados")], ["p", "Aprobado el " + x.v("fecha") + "."], ["firmas", [[x.v("responsable"), "", "Responsable"]]]];
    }
  };

  P[18] = {
    doc: "Procedimiento de gestión del cambio y de contratistas",
    pide: "Cómo se evalúan los cambios antes de hacerlos y qué se exige a quien transporta para la empresa.",
    s: [
      ["Gestión del cambio", "", [f("cambios", "Cambios que se evalúan", "multi", { op: lista("Nuevas rutas o sedes|Compra o reemplazo de vehículos|Cambio de turnos u horarios|Nuevos servicios|Cambios en las normas|Cambio de contratistas|Nuevas tecnologías") }), f("antes", "Pasos antes de aprobar un cambio", "textarea"), f("aprueba_cambio", "Cargo que aprueba el cambio"), f("comunica", "Cómo se comunica")]],
      ["Requisitos de contratistas", "", [f("hay", "¿Contratas transporte o conductores?", "sino", { pre: function (x) { return (x.D[5] || {}).hay_contr; } }), f("pesv", "Verificación del PESV del contratista", "textarea", { si: es("hay") }), f("antig", "Antigüedad máxima de los vehículos (años)", "number", { min: 0, max: 40, si: es("hay") }), f("edad_min", "Edad mínima del conductor", "number", { min: 18, max: 40, si: es("hay") }), f("edad_max", "Edad máxima del conductor", "number", { min: 40, max: 80, si: es("hay") }), f("docs", "Documentos que entrega", "multi", { si: es("hay"), op: lista("Licencia de conducción|SOAT|Revisión técnico-mecánica|Pólizas|Tarjeta de operación|Seguridad social y ARL|Plan de mantenimiento|Certificados de capacitación|Examen médico") }), f("cuando", "Cuándo se verifican", "select", { si: es("hay"), op: lista("Una vez al año|En cada recorrido|Una vez al año y en cada recorrido") }), f("preop", "¿Hace inspección diaria?", "sino", { si: es("hay"), debe: "si" }), f("reporte", "Cómo reporta siniestros y problemas de salud", "textarea", { si: es("hay") }), f("capacita", "Capacitación que debe cumplir", "text", { si: es("hay") })]],
      ["Evaluación", "", [f("evalua", "Cómo se evalúa al contratista", "textarea", { si: es("hay") }), f("frecuencia", "Cada cuánto", "select", { op: FREC, si: es("hay") }), resp("supervisa", "Quién supervisa", { si: es("hay") }), f("fecha", "Fecha de aprobación", "date"), resp("responsable", "Responsable del procedimiento", { pre: lider })]]],
    d: function (d, x) { var b = [["h", "1. Gestión del cambio"], x.dl([["Cambios que se evalúan", "cambios"], ["Antes de aprobar", "antes"], ["Aprueba", "aprueba_cambio"], ["Comunicación", "comunica"]]), ["h", "2. Contratistas"]]; if (d.hay === "no") b.push(["p", "La empresa no contrata transporte ni conductores. Si lo hace en el futuro, completará esta sección antes de firmar el contrato."]); else b.push(x.dl([["Verificación del PESV", "pesv"], ["Antigüedad máxima de vehículos", "antig", " años"], ["Edad mínima del conductor", "edad_min", " años"], ["Edad máxima del conductor", "edad_max", " años"], ["Documentos", "docs"], ["Verificación", "cuando"], ["Inspección diaria", "preop"], ["Capacitación", "capacita"], ["Reportes", "reporte"], ["Evaluación", "evalua"], ["Frecuencia", "frecuencia"], ["Supervisa", "supervisa"]])); b.push(["p", "Aprobado el " + x.v("fecha") + "."], ["firmas", [[x.v("responsable"), "", "Responsable"]]]); return b; }
  };

  P[19] = {
    doc: "Procedimiento de archivo y retención documental",
    pide: "Dónde se guarda cada documento, quién lo cuida y cuánto tiempo. Mínimo 5 años; las inspecciones diarias, 1 año.",
    s: [["Archivo", "", [f("tabla", "Documentos del PESV", "tabla", { min: 3, c: [f("documento", "Documento o registro"), f("medio", "Medio", "select", { op: lista("Digital|Físico|Digital y físico") }), f("ubicacion", "Ubicación"), f("responsable", "Cargo responsable"), f("anios", "Años", "number", { min: 1, max: 100 })] }), f("codificacion", "Cómo se identifican y codifican"), f("acceso", "Quién puede consultarlos"), f("proteccion", "Cómo se protegen de daño o pérdida", "textarea", { a: "Copias de seguridad, control de acceso, archivo con llave…" }), f("disposicion", "Qué se hace al cumplir el tiempo", "select", { op: lista("Eliminación segura|Conservación permanente|Selección y eliminación segura") })]],
      ["Datos personales (Ley 1581 de 2012)", "", [f("politica", "¿Existe política de tratamiento de datos?", "sino", { debe: "si" }), f("autoriza", "¿Se pide autorización a los titulares?", "sino", { debe: "si" }), f("canal", "Canal para consultas y reclamos", "email"), f("fecha", "Fecha de aprobación", "date"), resp("responsable", "Responsable del archivo")]]],
    val: function (d) { return (d.tabla || []).filter(function (r) { return r.anios && r.anios < 5 && !/inspecci|preoperacional/i.test(r.documento || ""); }).map(function (r) { return "«" + (r.documento || "Documento") + "» debe guardarse al menos 5 años; solo las inspecciones diarias pueden guardarse 1 año."; }); },
    d: function (d, x) { return [["h", "1. Documentos y tiempos de retención"], x.tabla("tabla"), ["h", "2. Control"], x.dl([["Identificación", "codificacion"], ["Acceso", "acceso"], ["Protección", "proteccion"], ["Disposición final", "disposicion"]]), ["h", "3. Datos personales"], ["p", "La empresa trata los datos personales conforme a la Ley 1581 de 2012. Política de tratamiento: " + x.min("politica") + ". Autorización de los titulares: " + x.min("autoriza") + ". Consultas y reclamos: " + x.v("canal") + "."], ["p", "Aprobado el " + x.v("fecha") + "."], ["firmas", [[x.v("responsable"), "", "Responsable"]]]]; }
  };

  P[20] = {
    doc: "Protocolo de indicadores y reporte de autogestión",
    pide: "Quién mide cada indicador, de dónde sale el dato y cuál es la meta. El reporte del año se envía a más tardar el 31 de enero.",
    mod: [mod("Kilómetros recorridos del año", "kilometraje", function (x) { return x.km.length ? null : "Registra el kilometraje mensual: sin él no se calcula la tasa de siniestros"; })],
    s: [
      ["Indicadores de tu nivel", "Los exigidos en la Tabla 10 de la norma.", [f("ind", "Ficha de cada indicador", "tabla", { fijas: function (x) { return indicadores(x).map(function (i) { return i[0]; }); }, fija: "Indicador", nota: function (x, k) { var i = INDICADORES.filter(function (y) { return y[0] === k; })[0]; return i ? i[1] : ""; }, c: [f("fuente", "Fuente del dato"), f("responsable", "Quién lo mide"), f("base", "Línea base"), f("meta", "Meta")] })]],
      ["Análisis y reporte", "", [f("analiza", "Quién analiza los resultados", "text", { pre: function (x) { return x.e.nivel_pesv === "basico" ? null : "Comité de Seguridad Vial"; } }), f("entidad", "Entidad verificadora", "select", { cerrada: true, op: lista("Superintendencia de Transporte|Organismo de tránsito|Ministerio del Trabajo") }), resp("reporta", "Quién envía el reporte de autogestión", { pre: lider }), f("anio_rep", "Año que se reporta", "number", { min: 2020, max: 2100 }), f("infracciones", "Infracciones de tránsito en ese año, por código", "textarea", { a: "Ejemplo: C29, 2; C02, 1. Si no hubo, escribe «Ninguna»." }), f("auditor", "Auditor del último año"), f("auditor_correo", "Correo del auditor", "email"), f("auditor_cargo", "Cargo o empresa del auditor"), f("fecha", "Fecha de aprobación", "date")]]],
    d: function (d, x) {
      var l = x.D[1] || {}, p5 = x.D[5] || {}, tv = {}; x.veh.filter(function (v) { return v.estado !== "inactivo"; }).forEach(function (v) { var k = App.tipoVehiculo(v.tipo); tv[k] = (tv[k] || 0) + 1; });
      var fi = d.ind || {}, fal = function (k, c, e) { var r = fi[k] || {}; return r[c] || x.hueco(e + " de " + k); };
      return [["h", "1. Indicadores"], ["t", ["Indicador", "Fórmula", "Frecuencia", "Fuente", "Mide", "Línea base", "Meta"], indicadores(x).map(function (i) { return [i[0] + ". " + i[1], i[2], i[3], fal(i[0], "fuente", "Fuente"), fal(i[0], "responsable", "Responsable"), fal(i[0], "base", "Línea base"), fal(i[0], "meta", "Meta")]; })],
        ["p", "Cortes trimestrales: 31 de marzo, 30 de junio, 30 de septiembre y 31 de diciembre. Constante K para la tasa de siniestros: " + App.fmtNum(x.e.constante_k_tsv || 1000000, 0) + " km. Analiza los resultados: " + x.v("analiza") + "."],
        ["h", "2. Datos del reporte de autogestión " + x.v("anio_rep")], ["dl", [["Empresa", x.e.razon_social + " · NIT " + x.e.nit], ["Domicilio", [x.e.direccion, x.e.municipio].filter(Boolean).join(", ") || x.hueco("Dirección de la empresa")], ["Teléfono", x.e.telefono || x.hueco("Teléfono de la empresa")], ["Representante legal", x.e.representante_legal || x.hueco("Representante legal")], ["Líder del PESV", l.nombre ? [l.nombre, l.cargo, l.correo].filter(Boolean).join(" · ") : x.hueco("Líder (Paso 1)")], ["Auditor", x.v("auditor") + " · " + x.v("auditor_cargo") + " · " + x.v("auditor_correo")], ["Misionalidad y nivel", (x.e.misionalidad === 1 ? "El transporte es la actividad principal" : "La actividad principal es otra") + " · Nivel " + App.nombreNivel(x.e.nivel_pesv)], ["Vehículos por tipo", Object.keys(tv).map(function (k) { return k + ": " + tv[k]; }).join("; ") || x.hueco("Vehículos registrados")], ["Actores viales", p5.total_personas != null ? "Conductores " + (p5.conductores_total || 0) + ", motociclistas " + (p5.motociclistas || 0) + ", ciclistas " + (p5.ciclistas || 0) + ", peatones " + (p5.peatones || 0) : x.hueco("Personas por actor vial (Paso 5)")], ["Contratistas", p5.hay_contr === "no" ? "No contrata servicios con desplazamientos" : (p5.contratistas || []).length ? p5.contratistas.length + " (detalle en el Paso 5)" : x.hueco("Contratistas (Paso 5)")], ["Infracciones", x.v("infracciones")]]],
        ["p", "Los objetivos, las metas y los programas que acompañan el reporte están en los Pasos 7 y 8. El reporte se envía a: " + x.v("entidad") + ", con corte al 31 de diciembre y a más tardar el 31 de enero. Aprobado el " + x.v("fecha") + "."], ["firmas", [[x.v("reporta"), "", "Reporta"]]]];
    }
  };

  P[21] = {
    doc: "Registro y análisis estadístico de siniestros viales",
    pide: "Siniestros por nivel de pérdida, de los últimos 5 años si hay datos, con su tendencia y el límite que la empresa tolera.",
    s: [
      ["Matriz de nivel de pérdida", "Define los topes de tu empresa.", [f("matriz", "Niveles", "tabla", { fijas: function () { return ["Fatalidad", "Herido grave", "Herido leve", "Choque simple"]; }, fija: "Nivel", c: [f("personas", "Afectación a personas"), f("costo", "Costo desde (COP)", "number", { min: 0 }), f("imagen", "Afectación a la imagen")] })]],
      ["Historia", "", [f("hay", "¿Tienes datos de años anteriores?", "sino"), f("historia", "Siniestros por año", "tabla", { min: 1, max: 5, si: es("hay"), c: [f("anio", "Año", "number", { min: 2000, max: 2100 }), f("fatal", "Fatalidades", "number", { min: 0 }), f("grave", "Heridos graves", "number", { min: 0 }), f("leve", "Heridos leves", "number", { min: 0 }), f("choque", "Choques simples", "number", { min: 0 }), f("laborales", "De ellos, laborales", "number", { min: 0 })] })]],
      ["Análisis", "", [f("limite", "Límite máximo tolerable de siniestros al año", "number", { min: 0 }), f("limite_por", "Por qué ese límite", "textarea"), f("proyeccion", "Siniestros proyectados para el próximo año", "number", { min: 0 }), f("tendencia", "Tendencia observada", "select", { cerrada: true, op: lista("En aumento|Estable|En descenso|Aún sin datos suficientes") }), f("conclusiones", "Conclusiones", "textarea"), f("fecha", "Fecha del análisis", "date"), resp("responsable", "Quién lo analizó", { pre: lider })]]],
    d: function (d, x) {
      var N = { fatalidad: "Fatalidad", herido_grave: "Herido grave", herido_leve: "Herido leve", choque_simple: "Choque simple" }, an = x.sin.filter(function (s) { return String(s.fecha).slice(0, 4) === String(x.anio); });
      return [["h", "1. Matriz de nivel de pérdida"], x.tabla("matriz"), ["h", "2. Años anteriores"], d.hay === "no" ? ["p", "La empresa no cuenta con datos históricos. El registro se construye a partir de la implementación del PESV."] : x.tabla("historia"), ["h", "3. Año " + x.anio], ["t", ["Nivel de pérdida", "Laborales", "No laborales", "Total"], Object.keys(N).map(function (k) { var l = an.filter(function (s) { return s.nivel_perdida === k; }), b = cuantos(l, function (s) { return s.laboral || s.en_mision; }); return [N[k], b, l.length - b, l.length]; })],
        ["h", "4. Análisis"], x.dl([["Tendencia", "tendencia"], ["Límite máximo tolerable", "limite", " al año"], ["Justificación", "limite_por"], ["Proyección del próximo año", "proyeccion"], ["Conclusiones", "conclusiones"], ["Fecha", "fecha"]]), ["p", "La empresa mantiene la visión de cero siniestros con víctimas."], ["firmas", [[x.v("responsable"), "", "Analiza"]]]];
    }
  };

  P[22] = {
    doc: "Procedimiento y programa de auditoría anual del PESV",
    pide: "Una auditoría al año como mínimo, hecha por alguien distinto del líder y con la competencia del Paso 10.",
    s: [
      ["Auditor", "", [resp("auditor", "Nombre del auditor"), f("tipo", "Tipo", "select", { cerrada: true, op: lista("Interno|Externo") }), f("empresa", "Cargo o empresa"), f("correo", "Correo", "email"), f("formacion", "Formación y certificados"), f("experiencia", "Años de experiencia en auditoría", "number", { min: 0, max: 60 })]],
      ["Programa", "", [f("fecha", "Fecha de la auditoría", "date"), f("alcance", "Alcance", "textarea", { a: "Pasos, sedes y periodo que revisa." }), f("criterios", "Criterios", "multi", { op: lista("Res. 40595 de 2022|Política de Seguridad Vial|Procedimientos de la empresa|Requisitos legales de tránsito y transporte|Contratos con terceros") }), f("metodos", "Métodos", "multi", { op: lista("Revisión de documentos|Entrevistas|Observación en campo|Muestreo de registros") }), f("planifica", "Con quién se planificó", "text", { a: "La norma pide planificarla con el comité o el nivel directivo." }), f("informe", "Plazo para entregar el informe (días)", "number", { min: 1, max: 60 }), f("recibe", "Quién recibe el informe"), f("cierre", "Plazo para cerrar no conformidades (días)", "number", { min: 1, max: 365 }), f("fecha_doc", "Fecha de aprobación", "date"), resp("aprueba", "Quién lo aprueba", { pre: repLegal })]]],
    val: function (d, x) { var l = (x.D[1] || {}).nombre; return l && d.auditor && l.trim().toLowerCase() === d.auditor.trim().toLowerCase() ? ["El auditor no puede ser el líder del PESV."] : []; },
    d: function (d, x) { return [["h", "1. Auditor"], x.dl([["Nombre", "auditor"], ["Tipo", "tipo"], ["Cargo o empresa", "empresa"], ["Correo", "correo"], ["Formación", "formacion"], ["Experiencia", "experiencia", " años"]]), ["p", "El auditor es independiente del líder del PESV."], ["h", "2. Programa"], x.dl([["Fecha", "fecha"], ["Alcance", "alcance"], ["Criterios", "criterios"], ["Métodos", "metodos"], ["Planificada con", "planifica"]]), ["h", "3. Informe y cierre"], ["ul", ["El informe se entrega en " + x.v("informe") + " días a " + x.v("recibe") + ".", "Incluye hallazgos, no conformidades, oportunidades de mejora y la validación de los pasos o requisitos que la empresa declaró no aplicables.", "Las no conformidades se cierran en " + x.v("cierre") + " días, con su plan de acción (Paso 23)."]], ["p", "Aprobado el " + x.v("fecha_doc") + "."], ["firmas", [[x.v("aprueba"), "", "Aprueba"], [x.v("auditor"), "", "Auditor"]]]]; }
  };

  P[23] = {
    doc: "Procedimiento de mejora continua y plan de acción",
    pide: "Cómo se corrige lo que falla y se comprueba que la corrección funcionó.",
    s: [
      ["Método", "", [f("fuentes", "De dónde salen las acciones", "multi", { op: lista("Resultados de los indicadores|Auditorías|Visitas de entidades verificadoras|Investigación de siniestros|Inspecciones|Reportes de colaboradores|Revisión por la dirección") }), f("causas", "Cómo se analizan las causas", "select", { op: lista("Cinco porqués|Espina de pescado|Árbol de causas") }), f("eficacia", "Cuándo se verifica la eficacia (días)", "number", { min: 15, max: 365 }), f("cierra", "Cargo que cierra las acciones")]],
      ["Acciones", "", [f("hay", "¿Hay acciones abiertas hoy?", "sino"), f("acciones", "Plan de acción", "tabla", { min: 1, si: es("hay"), c: [f("hallazgo", "Hallazgo"), f("tipo", "Tipo", "select", { op: lista("Correctiva|Preventiva|De mejora") }), f("causa", "Causa"), f("accion", "Acción"), resp("responsable", "Responsable"), f("fecha", "Fecha", "date"), f("estado", "Estado", "select", { cerrada: true, op: lista("Abierta|En curso|Cerrada y eficaz|Cerrada sin eficacia") })] }), f("fecha", "Fecha de aprobación", "date"), resp("responsable", "Responsable del procedimiento", { pre: lider })]]],
    d: function (d, x) { return [["h", "1. Método"], ["ul", ["Fuentes: " + x.v("fuentes") + ".", "Análisis de causas: " + x.v("causas") + ".", "Cada acción tiene responsable y fecha.", "La eficacia se verifica " + x.v("eficacia") + " días después. Si no fue eficaz, se abre una nueva acción.", "Cierra las acciones: " + x.v("cierra") + "."]], ["h", "2. Plan de acción"], d.hay === "no" ? ["p", "A la fecha no hay acciones abiertas."] : x.tabla("acciones"), ["p", "Aprobado el " + x.v("fecha") + "."], ["firmas", [[x.v("responsable"), "", "Responsable"]]]]; }
  };

  P[24] = {
    doc: "Plan de comunicación y participación",
    pide: "Qué se comunica, a quién y por dónde, al menos cada trimestre, y cómo se responde a quien reporta.",
    s: [
      ["Comunicaciones", "", [f("plan", "Plan de comunicación", "tabla", { min: 2, c: [f("mensaje", "Qué se comunica", "text", { a: "Política, indicadores, lecciones aprendidas, campañas…" }), f("publico", "A quién"), f("medio", "Medio"), f("frecuencia", "Frecuencia", "select", { op: lista("Semanal|Mensual|Bimestral|Trimestral") }), f("responsable", "Cargo responsable")] })]],
      ["Participación", "", [f("canales", "Canales para reportar", "multi", { op: lista("Correo electrónico|WhatsApp o línea telefónica|Buzón físico|Formulario en línea|Reuniones de equipo") }), f("contacto", "Correo o número del canal principal"), f("plazo", "Plazo de respuesta (días hábiles)", "number", { min: 1, max: 30 }), f("responde", "Cargo que responde"), f("externas", "Cómo se atienden solicitudes de autoridades y comunidad", "textarea"), f("habitos", "Campañas de hábitos seguros del año", "textarea"), f("retro", "Cómo se mide si el mensaje llegó", "select", { op: lista("Encuesta|Preguntas en capacitaciones|Lista de asistencia y evaluación|Buzón de sugerencias") }), f("fecha", "Fecha de aprobación", "date"), resp("responsable", "Responsable del plan", { pre: lider })]]],
    d: function (d, x) { return [["h", "1. Plan de comunicación"], x.tabla("plan"), ["h", "2. Participación y respuesta"], x.dl([["Canales", "canales"], ["Canal principal", "contacto"], ["Plazo de respuesta", "plazo", " días hábiles"], ["Responde", "responde"], ["Autoridades y comunidad", "externas"]]), ["h", "3. Hábitos seguros y retroalimentación"], x.dl([["Campañas", "habitos"], ["Medición", "retro"]]), ["p", "Aprobado el " + x.v("fecha") + "."], ["firmas", [[x.v("responsable"), "", "Responsable"]]]]; }
  };

  App.PASOS_DEF = P;
  App.INDICADORES_PESV = indicadores;
})();
