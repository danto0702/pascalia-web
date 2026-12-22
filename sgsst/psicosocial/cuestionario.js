// Interfaz compartida del cuestionario psicosocial: la usa el trabajador (app/psicosocial/index.html?t=TOKEN)
// y el psicólogo en las sesiones asistidas (app/vistas/psicosocial.js). No guarda nada en el navegador:
// todo pasa por las funciones RPC del servidor, que validan token, estado, consentimiento y tiempo.
(function () {
  "use strict";
  var OPC_SI_NO = ["Sí", "No"];
  var MENSAJES = {
    token_invalido: "Este enlace no es válido o ya no está activo. Pídele a tu psicólogo que te envíe uno nuevo.",
    tiempo_vencido: "Se terminó el tiempo máximo para responder en línea. Lo que alcanzaste a responder quedó guardado; tu psicólogo te indicará cómo continuar.",
    aplicacion_no_activa: "La aplicación de estos cuestionarios no está abierta en este momento.",
    fuera_de_fechas: "Hoy no está dentro de las fechas de la aplicación. Revisa con tu psicólogo.",
    cuestionario_incompleto: "Este cuestionario aún no está disponible completo. Tu psicólogo te avisará cuando puedas responder.",
    ya_completo: "Ya terminaste. Gracias por tu participación.",
    no_acepto: "Indicaste que no deseas participar. Respetamos tu decisión.",
    consentimiento_requerido: "Primero necesitamos tu consentimiento informado.",
    datos_consentimiento: "Escribe tu nombre completo y tu número de documento para dejar constancia del consentimiento.",
    ficha_pendiente: "Antes de terminar, diligencia la ficha de datos generales.",
    ficha_invalida: "Revisa la ficha: algún dato no tiene el formato esperado (por ejemplo, un número fuera de rango).",
    valor_invalido: "Una respuesta no es válida. Vuelve a marcarla.",
    item_invalido: "Una pregunta no existe en este cuestionario. Recarga la página.",
    estado_invalido: "Esta acción no corresponde al estado actual. Recarga la página.",
    modalidad_incorrecta: "Este participante no usa esta forma de aplicación."
  };
  var ESTADO_ETQ = { pendiente: "Pendiente", consentimiento: "Con consentimiento", en_curso: "En curso", completo: "Completo", vencido: "Tiempo vencido", no_acepta: "No acepta" };
  var FICHA = [
    { k: "sexo", etq: "Sexo", t: "sel", o: [["masculino", "Masculino"], ["femenino", "Femenino"]] },
    { k: "anio_nacimiento", etq: "Año de nacimiento", t: "num", min: 1900, max: 2100, ay: "Cuatro cifras, por ejemplo 1988." },
    { k: "estado_civil", etq: "Estado civil", t: "sel", o: [["soltero", "Soltero (a)"], ["casado", "Casado (a)"], ["union_libre", "Unión libre"], ["separado", "Separado (a)"], ["divorciado", "Divorciado (a)"], ["viudo", "Viudo (a)"], ["sacerdote_monja", "Sacerdote / Monja"]] },
    { k: "escolaridad", etq: "Último nivel de estudios que alcanzó", t: "sel", o: [["ninguno", "Ninguno"], ["primaria_incompleta", "Primaria incompleta"], ["primaria_completa", "Primaria completa"], ["bachillerato_incompleto", "Bachillerato incompleto"], ["bachillerato_completo", "Bachillerato completo"], ["tecnica_incompleta", "Técnico / tecnológico incompleto"], ["tecnica_completa", "Técnico / tecnológico completo"], ["profesional_incompleto", "Profesional incompleto"], ["profesional_completo", "Profesional completo"], ["carrera_militar_policia", "Carrera militar / policía"], ["posgrado_incompleto", "Posgrado incompleto"], ["posgrado_completo", "Posgrado completo"]] },
    { k: "ocupacion", etq: "¿Cuál es su ocupación o profesión?", t: "txt" },
    { k: "municipio_residencia", etq: "Lugar de residencia actual: ciudad o municipio", t: "txt" },
    { k: "departamento_residencia", etq: "Lugar de residencia actual: departamento", t: "txt" },
    { k: "estrato", etq: "Estrato de los servicios públicos de su vivienda", t: "sel", o: [["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"], ["5", "5"], ["6", "6"], ["finca", "Finca"], ["no_sabe", "No sé"]] },
    { k: "tipo_vivienda", etq: "Tipo de vivienda", t: "sel", o: [["propia", "Propia"], ["arriendo", "En arriendo"], ["familiar", "Familiar"]] },
    { k: "personas_a_cargo", etq: "Número de personas que dependen económicamente de usted (aunque vivan en otro lugar)", t: "num", min: 0, max: 30 },
    { k: "municipio_trabajo", etq: "Lugar donde trabaja actualmente: ciudad o municipio", t: "txt" },
    { k: "departamento_trabajo", etq: "Lugar donde trabaja actualmente: departamento", t: "txt" },
    { k: "antiguedad_empresa_anios", etq: "¿Hace cuántos años trabaja en esta empresa?", t: "anios", min: 0, max: 80 },
    { k: "cargo", etq: "Nombre del cargo que ocupa en la empresa", t: "txt" },
    { k: "tipo_cargo", etq: "Tipo de cargo que más se parece al que usted desempeña", t: "sel", o: [["jefatura", "Jefatura: tiene personal a cargo"], ["profesional_tecnico", "Profesional, analista, técnico, tecnólogo"], ["auxiliar", "Auxiliar, asistente administrativo, asistente técnico"], ["operario", "Operario, operador, ayudante, servicios generales"]], ay: "Si tiene dudas, pida apoyo a la persona que le entregó el cuestionario." },
    { k: "antiguedad_cargo_anios", etq: "¿Hace cuántos años desempeña el cargo u oficio actual en esta empresa?", t: "anios", min: 0, max: 80 },
    { k: "area", etq: "Departamento, área o sección de la empresa en la que trabaja", t: "txt" },
    { k: "tipo_contrato", etq: "Tipo de contrato que tiene actualmente", t: "sel", o: [["temporal_menor_1", "Temporal de menos de 1 año"], ["temporal_1_o_mas", "Temporal de 1 año o más"], ["indefinido", "Término indefinido"], ["cooperado", "Cooperado (cooperativa)"], ["prestacion_servicios", "Prestación de servicios"], ["no_sabe", "No sé"]] },
    { k: "horas_diarias", etq: "Horas diarias de trabajo establecidas habitualmente por la empresa para su cargo", t: "num", min: 1, max: 24 },
    { k: "tipo_salario", etq: "Tipo de salario que recibe", t: "sel", o: [["fijo", "Fijo (diario, semanal, quincenal o mensual)"], ["mixto", "Una parte fija y otra variable"], ["variable", "Todo variable (a destajo, por producción, por comisión)"]] }
  ];

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function mmss(s) { s = Math.max(0, Math.floor(s)); var m = Math.floor(s / 60), r = s % 60; return (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r; }

  function montar(raiz, o) {
    var modo = o.modo === "asistida" ? "asistida" : "linea", base = o.iconos || "../iconos.svg";
    var S = { est: null, pasos: [], i: 0, resp: {}, sucias: {}, aviso: {}, pantalla: "cargando", error: "", ocupado: false, limite: null, tick: null, ficha: {}, ultimoGuardado: null };
    function ic(n) { return '<svg class="i" aria-hidden="true" focusable="false"><use href="' + base + "#i-" + n + '"/></svg>'; }
    function alerta(tipo, titulo, texto) { return '<div class="alerta ' + tipo + '" role="' + (tipo === "crit" ? "alert" : "status") + '"><div><strong>' + esc(titulo) + "</strong>" + (texto ? esc(texto) : "") + "</div></div>"; }
    function put(html, foco) { raiz.innerHTML = html; if (foco !== false) { var h = raiz.querySelector("h1, h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } window.scrollTo(0, 0); } }
    function msg(r) { return MENSAJES[r && r.codigo] || "No pudimos completar la acción. Intenta de nuevo."; }
    function esRed(e) { return /failed to fetch|network|load failed|fetch/i.test(String((e && e.message) || e || "")); }

    // ---------- estructura del cuestionario (pasos) ----------
    function cuestionarios() { return (S.est.aplicacion.cuestionarios || []); }
    function opcionesDe(c) { var k = (S.est.catalogo || []).filter(function (x) { return x.cuestionario === c; })[0]; return (k && k.opciones) || ["Siempre", "Casi siempre", "Algunas veces", "Casi nunca", "Nunca"]; }
    function nombreCuest(c) { return { intralaboral: "Condiciones de su trabajo", extralaboral: "Condiciones fuera del trabajo", estres: "Malestares y estrés" }[c] || c; }
    function construirPasos() {
      var items = S.est.items || [], pasos = [];
      // cada pregunta filtro toma el encabezado del bloque que condiciona
      items.forEach(function (it) { if (it.tipo === "filtro") { var h = items.filter(function (x) { return x.cuestionario === it.cuestionario && x.numero === it.filtra_desde; })[0]; it._bloque = h ? h.bloque : ""; } else it._bloque = it.bloque; });
      items.forEach(function (it) {
        // sesión asistida: una pregunta por pantalla; en línea: un bloque por pantalla (el filtro abre su bloque)
        if (modo === "asistida" || it.tipo === "filtro") { pasos.push({ cuestionario: it.cuestionario, bloque: it._bloque, items: [it], agrupa: it.tipo === "filtro" && modo === "linea" }); return; }
        var ult = pasos[pasos.length - 1];
        if (modo === "linea" && ult && ult.cuestionario === it.cuestionario && ult.bloque === it._bloque && ult.agrupa) ult.items.push(it);
        else pasos.push({ cuestionario: it.cuestionario, bloque: it._bloque, items: [it], agrupa: true });
      });
      S.pasos = pasos;
    }
    // siguiente paso con preguntas visibles (los bloques cuyo filtro es «No» se saltan)
    function vecino(i, d) { var k = i + d; while (k >= 0 && k < S.pasos.length && !visibles(S.pasos[k]).length) k += d; return k; }
    function ocultoPor(it) {
      var items = S.est.items || [];
      for (var k = 0; k < items.length; k++) { var f = items[k]; if (f.tipo === "filtro" && f.cuestionario === it.cuestionario && it.numero >= f.filtra_desde && it.numero <= f.filtra_hasta) { var v = val(f.cuestionario, f.numero); if (v === 0) return true; } }
      return false;
    }
    function clv(c, n) { return c + ":" + n; }
    function val(c, n) { var m = S.resp[c]; return m && m[n] !== undefined ? m[n] : undefined; }
    function setVal(c, n, v) { (S.resp[c] = S.resp[c] || {})[n] = v; S.sucias[clv(c, n)] = { c: c, n: n, v: v }; }
    function visibles(p) { return p.items.filter(function (it) { return !ocultoPor(it); }); }
    // en sesión asistida, null es «la persona no responde»: ya quedó registrada y no se vuelve a preguntar al retomar
    function porPreguntar(p) { return sinResponder(p).filter(function (it) { return modo !== "asistida" || val(it.cuestionario, it.numero) === undefined; }); }
    function sinResponder(p) { return visibles(p).filter(function (it) { var v = val(it.cuestionario, it.numero); return v === undefined || v === null; }); }
    function conteo() {
      var tot = 0, ok = 0;
      (S.est.items || []).forEach(function (it) { if (it.tipo === "filtro" || ocultoPor(it)) return; tot++; var v = val(it.cuestionario, it.numero); if (v !== undefined && v !== null) ok++; });
      return { tot: tot, ok: ok };
    }

    // ---------- servidor ----------
    async function cargar() {
      var r = await o.leer();
      if (!r || !r.ok) { S.est = null; return r; }
      S.est = r; S.resp = JSON.parse(JSON.stringify(r.respuestas || {})); S.ficha = r.ficha || {};
      S.limite = r.segundos_restantes != null && r.estado === "en_curso" ? Date.now() + r.segundos_restantes * 1000 : null;
      construirPasos(); return r;
    }
    async function guardarPendiente() {
      var claves = Object.keys(S.sucias); if (!claves.length) return true;
      var porC = {}; claves.forEach(function (k) { var s = S.sucias[k]; (porC[s.c] = porC[s.c] || {})[s.n] = s.v; });
      for (var c in porC) {
        var r = await o.accion("guardar", { cuestionario: c, respuestas: porC[c] });
        if (!r.ok) { S.error = msg(r); if (r.codigo === "tiempo_vencido") await recargar(); return false; }
        Object.keys(porC[c]).forEach(function (n) { delete S.sucias[clv(c, n)]; });
      }
      S.ultimoGuardado = new Date(); return true;
    }
    async function recargar() { var r = await cargar(); if (!r || !r.ok) return mostrarFallo(r); decidir(); }
    function mostrarFallo(r) {
      pararReloj(); put('<main class="ps-main" id="ps-main">' + alerta("crit", "No pudimos abrir el cuestionario", r && r.codigo ? msg(r) : "No hay conexión con el servidor. Revisa tu internet y recarga la página.") + '<button class="btn btn-grande" type="button" id="ps-reint">' + ic("refresh") + " Reintentar</button></main>");
      var b = raiz.querySelector("#ps-reint"); if (b) b.addEventListener("click", iniciar);
    }

    // ---------- reloj ----------
    function pararReloj() { if (S.tick) { clearInterval(S.tick); S.tick = null; } }
    function pintarReloj() {
      var el = raiz.querySelector("#ps-reloj"); if (!el || S.limite == null) return;
      var s = Math.max(0, Math.round((S.limite - Date.now()) / 1000));
      el.textContent = mmss(s); el.classList.toggle("ps-poco", s <= 300);
      if (s <= 300 && !S.avisoPoco) { S.avisoPoco = true; var a = raiz.querySelector("#ps-aviso-tiempo"); if (a) a.textContent = "Quedan menos de 5 minutos. Tus respuestas se guardan al pasar de página."; }
      if (s <= 0) { pararReloj(); guardarPendiente().then(recargar); }
    }
    function arrancarReloj() { pararReloj(); if (S.limite != null) { S.tick = setInterval(pintarReloj, 1000); pintarReloj(); } }

    // ---------- pantallas ----------
    function marco(cuerpo, pie, extraTop) {
      var c = conteo(), p = c.tot ? Math.round(c.ok * 100 / c.tot) : 0;
      var top = '<header class="ps-top"><div class="ps-marca"><div class="logo">' + (modo === "asistida" ? "Sesión asistida" : "Integral SGSST <small>Cuestionarios psicosociales</small>") + "</div>" + (S.est && (modo === "asistida" ? S.est.nombre : S.est.empresa) ? '<div class="peq sec">' + esc(modo === "asistida" ? S.est.nombre : S.est.empresa) + "</div>" : "") + "</div>" +
        (S.limite != null && S.pantalla === "preguntas" ? '<div class="ps-tiempo" role="timer" aria-label="Tiempo restante">' + ic("clock") + '<span id="ps-reloj">--:--</span></div>' : "") + "</header>";
      var prog = S.pantalla === "preguntas" || S.pantalla === "ficha" ? '<div class="ps-prog"><div class="ps-prog-fila"><span>' + c.ok + " de " + c.tot + ' preguntas respondidas</span><span>' + p + '%</span></div><div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '" aria-label="Avance del cuestionario"><span style="width:' + p + '%"></span></div><div class="peq sec" id="ps-aviso-tiempo" aria-live="polite"></div></div>' : "";
      put(top + '<main class="ps-main" id="ps-main">' + (extraTop || "") + prog + cuerpo + "</main>" + (pie ? '<div class="ps-pie">' + pie + "</div>" : ""));
      if (S.pantalla === "preguntas") arrancarReloj(); else pararReloj();
    }
    function decidir() {
      var e = S.est.estado;
      if (e === "completo") return pFin(); if (e === "no_acepta") return pNoAcepta(); if (e === "vencido") return pVencido();
      if (!S.est.catalogo_completo) return pIncompleto();
      if (e === "pendiente") return pPresentacion();
      if (e === "consentimiento") return pInicio();
      if (e === "en_curso") { var k = 0; for (; k < S.pasos.length; k++) if (porPreguntar(S.pasos[k]).length) break; S.i = Math.min(k, Math.max(0, S.pasos.length - 1)); S.aviso = {}; return k >= S.pasos.length ? pFicha() : pPreguntas(); }
      return mostrarFallo({ codigo: "estado_invalido" });
    }
    function pIncompleto() {
      S.pantalla = "incompleto";
      var filas = (S.est.catalogo || []).map(function (c) { return "<li><span><strong>" + esc(c.nombre) + '</strong><span class="sub">' + (c.nota ? esc(c.nota) : "") + "</span></span><span class=\"tab\">" + esc(c.cargados) + " de " + esc(c.esperados == null ? "?" : c.esperados) + " preguntas cargadas</span></li>"; }).join("");
      marco("<h1>Este cuestionario aún no está disponible</h1><p>El manual de la Batería exige aplicar los cuestionarios completos, sin omitir preguntas ni aplicarlos por partes. Todavía faltan preguntas por cargar en el sistema, así que por ahora no puedes responder.</p>" + '<div class="panel"><ul class="lista">' + filas + "</ul></div><p class=\"sec\">Tu psicólogo te avisará cuando puedas empezar. No tienes que hacer nada más.</p>");
    }
    function pPresentacion() {
      S.pantalla = "presentacion";
      var cs = cuestionarios().map(function (c) { return "<li>" + esc(nombreCuest(c)) + "</li>"; }).join("");
      var nombre = S.est.nombre ? esc(S.est.nombre) : "";
      marco("<h1>Hola" + (nombre ? ", " + nombre : "") + "</h1>" +
        "<p>" + esc(S.est.empresa || "Tu empresa") + " aplica los cuestionarios de la <strong>Batería de instrumentos para la evaluación de factores de riesgo psicosocial</strong> (Ministerio de la Protección Social y Pontificia Universidad Javeriana, 2010), según la Resolución 2646 de 2008.</p>" +
        "<p><strong>No te evalúa a ti como trabajador.</strong> Busca conocer cómo es el trabajo que te han asignado y cómo vives tus condiciones de trabajo y de vida fuera de él. No hay respuestas buenas ni malas: lo importante es que reflejen lo que piensas.</p>" +
        '<div class="panel"><h2>Qué vas a responder</h2><ul class="ps-lista">' + cs + "<li>Una ficha con datos generales</li></ul>" +
        "<p class=\"sec\" style=\"margin:.5rem 0 0\">Necesitas aproximadamente 1 hora. " + (modo === "linea" ? "Tienes <strong>" + esc(S.est.aplicacion.minutos_max) + " minutos</strong> como máximo desde que comienzas; el reloj se ve en pantalla." : "El psicólogo lee cada pregunta en voz alta.") + "</p></div>" +
        "<p>Tus respuestas son <strong>confidenciales</strong>: solo las conoce el psicólogo. Tu empresa recibe únicamente resultados de grupos de 5 personas o más.</p>",
        '<button class="btn btn-primario btn-grande" type="button" id="ps-sig">Continuar</button>');
      raiz.querySelector("#ps-sig").addEventListener("click", pConsentimiento);
    }
    function pConsentimiento() {
      S.pantalla = "consentimiento";
      var tel = (o.contacto ? ' Escribe a <a href="mailto:' + esc(o.contacto) + '">' + esc(o.contacto) + "</a>." : "");
      marco("<h1>Consentimiento informado</h1>" + (modo === "asistida" ? alerta("info", "Registro del consentimiento", "Confirma que la persona leyó la carta de información y firmó el consentimiento escrito (con firma o huella, nombre y número de cédula). Aquí queda el registro.") : "") +
        '<div class="panel ps-texto"><h2>Antes de empezar, esto es lo que debes saber</h2><ul class="ps-lista">' +
        "<li><strong>Libre y voluntario.</strong> Nadie puede presionarte ni inducirte. Puedes rehusarte a participar y no habrá consecuencias por ello.</li>" +
        "<li><strong>Qué es y para qué sirve.</strong> Son cuestionarios sobre tu trabajo, tu vida fuera del trabajo y síntomas de estrés. Sirven para identificar y evaluar factores de riesgo psicosocial, hacer vigilancia epidemiológica y diseñar medidas de prevención e intervención en tu empresa.</li>" +
        "<li><strong>Procedimiento.</strong> Respondes cada pregunta marcando una sola opción y al final llenas una ficha de datos generales.</li>" +
        "<li><strong>Resultados.</strong> Tus resultados individuales son <strong>reservados</strong> (Ley 1090 de 2006): solo los conoce el psicólogo que los califica y te los entrega a ti. Tu empresa solo ve resultados agrupados, nunca los tuyos. Un tercero (por ejemplo tu EPS o ARL) solo los conocería con tu autorización escrita y por intermedio de un médico especialista en salud ocupacional.</li>" +
        "<li><strong>Riesgos y beneficios.</strong> Algunas preguntas tocan temas personales o de salud y pueden incomodarte; puedes dejar preguntas sin responder. El beneficio es que tu empresa pueda mejorar las condiciones de trabajo.</li>" +
        "<li><strong>Datos personales (Ley 1581 de 2012).</strong> Estos datos se relacionan con tu salud y son datos sensibles: responderlos es facultativo. Se tratan solo para salud ocupacional. Tienes derecho a conocerlos, actualizarlos, rectificarlos y a revocar tu autorización." + tel + "</li></ul></div>" +
        '<form id="ps-f-cons" novalidate class="ps-form">' +
        '<div class="campo"><label for="ps-cn">Nombre completo <span class="sec" aria-hidden="true">*</span></label><input id="ps-cn" name="nombre" autocomplete="name" required value="' + esc(modo === "asistida" ? (S.est.nombre || "") : "") + '"></div>' +
        '<div class="campo"><label for="ps-cd">Número de documento <span class="sec" aria-hidden="true">*</span></label><input id="ps-cd" name="documento" inputmode="numeric" autocomplete="off" required></div>' +
        '<label class="check"><input type="checkbox" id="ps-cc" required> ' + (modo === "asistida" ? "Confirmo que la persona comprendió la información y aceptó participar." : "Leí y comprendí esta información y acepto participar de forma libre.") + "</label>" +
        '<div id="ps-err" aria-live="assertive"></div></form>',
        '<button class="btn btn-grande" type="button" id="ps-no">No deseo participar</button><button class="btn btn-primario btn-grande" type="button" id="ps-si">Acepto y continúo</button>');
      var err = raiz.querySelector("#ps-err");
      raiz.querySelector("#ps-si").addEventListener("click", async function () {
        var n = raiz.querySelector("#ps-cn").value.trim(), d = raiz.querySelector("#ps-cd").value.trim(), c = raiz.querySelector("#ps-cc").checked;
        if (n.length < 3 || d.length < 4) { err.innerHTML = alerta("crit", MENSAJES.datos_consentimiento); return; }
        if (!c) { err.innerHTML = alerta("crit", "Marca la casilla para confirmar que aceptas participar."); return; }
        await enviar("consentimiento", { acepta: true, nombre: n, documento: d });
      });
      raiz.querySelector("#ps-no").addEventListener("click", async function () {
        if (!window.confirm("¿Seguro que no deseas participar? Quedará registrada tu decisión y no se te hará ninguna pregunta.")) return;
        await enviar("consentimiento", { acepta: false });
      });
    }
    async function enviar(accion, datos) {
      if (S.ocupado) return; S.ocupado = true;
      try { var r = await o.accion(accion, datos); if (!r.ok) { var e = raiz.querySelector("#ps-err"); if (e) e.innerHTML = alerta("crit", msg(r)); if (r.codigo === "tiempo_vencido" || r.codigo === "ya_completo") await recargar(); S.ocupado = false; return r; } S.ocupado = false; await recargar(); return r; }
      catch (e) { S.ocupado = false; var x = raiz.querySelector("#ps-err"); if (x) x.innerHTML = alerta("crit", esRed(e) ? "Sin conexión. Revisa tu internet e inténtalo de nuevo." : "No pudimos enviar la información. Inténtalo de nuevo."); }
    }
    function pInicio() {
      S.pantalla = "inicio";
      marco("<h1>Instrucciones</h1><div class=\"panel ps-texto\"><ul class=\"ps-lista\">" +
        "<li>Lee con cuidado cada pregunta, piensa cómo es tu situación y marca <strong>una sola respuesta</strong>.</li>" +
        "<li>Puedes cambiar una respuesta tocando otra opción.</li>" +
        "<li>Responde todas las preguntas que puedas; si alguna no quieres responderla, puedes dejarla en blanco.</li>" +
        (modo === "linea" ? "<li>Tienes <strong>" + esc(S.est.aplicacion.minutos_max) + " minutos</strong> desde que pulses «Comenzar». Tus respuestas se guardan al pasar de página y puedes salir y volver con el mismo enlace dentro de ese tiempo.</li>" : "<li>Lee cada pregunta y sus opciones en voz alta, sin parafrasear. Solo aclara el significado de una palabra si te lo piden.</li>") +
        "<li>Si una pregunta empieza con un «Sí / No», solo responderás las siguientes si tu respuesta es «Sí».</li></ul></div>",
        '<button class="btn btn-primario btn-grande" type="button" id="ps-ini">Comenzar</button>');
      raiz.querySelector("#ps-ini").addEventListener("click", function () { enviar("iniciar", {}); });
    }
    function etiquetaBloque(p) { var vis = S.pasos.filter(function (x) { return visibles(x).length; }); return (modo === "asistida" ? "Pregunta " : "Parte ") + (vis.indexOf(p) + 1) + " de " + vis.length; }
    function pPreguntas() {
      S.pantalla = "preguntas"; var p = S.pasos[S.i]; if (!p) return pFicha();
      if (!visibles(p).length) { var v2 = vecino(S.i, 1); if (v2 >= S.pasos.length) return pFicha(); S.i = v2; p = S.pasos[S.i]; }
      var vis = visibles(p), opc = opcionesDe(p.cuestionario);
      var h = '<section aria-labelledby="ps-bl"><p class="sec peq" style="margin:0">' + etiquetaBloque(p) + " · " + esc(nombreCuest(p.cuestionario)) + '</p><h1 id="ps-bl" class="ps-bloque">' + esc(p.bloque) + "</h1>";
      if (modo === "asistida") h += '<p class="ps-leer">' + ic("info") + " Lee en voz alta la pregunta y las opciones.</p>";
      h += '<ol class="ps-preguntas">' + vis.map(function (it) {
        var v = val(it.cuestionario, it.numero), id = "q" + it.cuestionario + it.numero;
        var o2 = it.tipo === "filtro" ? OPC_SI_NO : opc;
        return '<li class="ps-preg" id="' + id + '"><fieldset><legend>' + (it.tipo === "filtro" ? "" : '<span class="ps-num">' + it.numero + ".</span> ") + esc(it.texto) + '</legend><div class="ps-opciones' + (it.tipo === "filtro" ? " dos" : "") + '" role="group">' +
          o2.map(function (t, k) { var valor = it.tipo === "filtro" ? (k === 0 ? 1 : 0) : k; var sel = v === valor; return '<button type="button" class="ps-op" data-c="' + it.cuestionario + '" data-n="' + it.numero + '" data-v="' + valor + '" aria-pressed="' + sel + '">' + (sel ? ic("check") : "") + "<span>" + esc(t) + "</span></button>"; }).join("") +
          "</div>" + (modo === "asistida" && it.tipo !== "filtro" ? '<button type="button" class="linkbtn ps-nr" data-c="' + it.cuestionario + '" data-n="' + it.numero + '">La persona no responde esta pregunta</button>' : "") + "</fieldset></li>";
      }).join("") + "</ol></section>";
      var pend = sinResponder(p).length, avisar = S.aviso[S.i];
      if (avisar && pend) h += alerta("prox", pend + (pend === 1 ? " pregunta sin responder" : " preguntas sin responder"), " Puedes continuar sin responderlas, pero te recomendamos revisarlas.");
      h += '<div id="ps-err" aria-live="assertive">' + (S.error ? alerta("crit", S.error) : "") + "</div>"; S.error = "";
      var ultimo = vecino(S.i, 1) >= S.pasos.length;
      marco(h, (vecino(S.i, -1) >= 0 ? '<button class="btn btn-grande" type="button" id="ps-ant">Anterior</button>' : "") + (modo === "linea" ? '<button class="btn btn-grande" type="button" id="ps-salir">Guardar y salir</button>' : "") +
        '<button class="btn btn-primario btn-grande" type="button" id="ps-sig">' + (avisar && pend ? "Continuar sin responder" : ultimo ? "Ir a la ficha" : "Siguiente") + "</button>");
      raiz.querySelectorAll(".ps-op").forEach(function (b) { b.addEventListener("click", function () {
        setVal(b.dataset.c, +b.dataset.n, +b.dataset.v); var y = window.scrollY; pPreguntas(); window.scrollTo(0, y);
        var f = raiz.querySelector('.ps-op[data-c="' + b.dataset.c + '"][data-n="' + b.dataset.n + '"][aria-pressed="true"]'); if (f) f.focus({ preventScroll: true });
      }); });
      raiz.querySelectorAll(".ps-nr").forEach(function (b) { b.addEventListener("click", function () { setVal(b.dataset.c, +b.dataset.n, null); S.aviso[S.i] = true; avanzar(1); }); });
      var ant = raiz.querySelector("#ps-ant"); if (ant) ant.addEventListener("click", async function () { await guardarPendiente(); S.i = vecino(S.i, -1); pPreguntas(); });
      raiz.querySelector("#ps-sig").addEventListener("click", function () { avanzar(1); });
      var sal = raiz.querySelector("#ps-salir"); if (sal) sal.addEventListener("click", async function () { var ok = await guardarPendiente(); if (!ok) return pPreguntas(); pararReloj(); put('<main class="ps-main">' + alerta("ok", "Avance guardado", "Puedes cerrar esta página. Vuelve a abrir el mismo enlace para continuar; recuerda que el tiempo máximo sigue corriendo.") + '<button class="btn btn-grande" type="button" id="ps-vuelve">Seguir respondiendo</button></main>'); raiz.querySelector("#ps-vuelve").addEventListener("click", recargar); });
    }
    async function avanzar() {
      var p = S.pasos[S.i], pend = sinResponder(p).length;
      if (pend && !S.aviso[S.i]) { S.aviso[S.i] = true; pPreguntas(); var a = raiz.querySelector("#ps-sig"); if (a) a.focus(); return; }
      var ok; try { ok = await guardarPendiente(); } catch (e) { S.error = esRed(e) ? "Sin conexión: tus respuestas siguen en pantalla. Revisa tu internet y vuelve a pulsar «Siguiente»." : "No pudimos guardar. Inténtalo de nuevo."; return pPreguntas(); }
      if (!ok) { if (S.est.estado === "vencido") return; return pPreguntas(); }
      var nx = vecino(S.i, 1); if (nx < S.pasos.length) { S.i = nx; pPreguntas(); } else pFicha();
    }
    function campoFicha(f) {
      var v = S.ficha[f.k], id = "pf-" + f.k, h = '<div class="campo"><label for="' + id + '">' + esc(f.etq) + "</label>";
      if (f.t === "sel") h += '<select id="' + id + '" name="' + f.k + '"><option value="">Selecciona…</option>' + f.o.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(v) === x[0] ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join("") + "</select>";
      else if (f.t === "num") h += '<input id="' + id + '" name="' + f.k + '" type="number" inputmode="numeric" min="' + f.min + '" max="' + f.max + '" value="' + esc(v == null ? "" : v) + '">';
      else if (f.t === "anios") h += '<input id="' + id + '" name="' + f.k + '" type="number" inputmode="decimal" min="0" max="' + f.max + '" step="1" value="' + esc(v != null && +v >= 1 ? v : "") + '" aria-describedby="' + id + '-ay"><label class="check" style="margin-top:.4rem"><input type="checkbox" id="' + id + '-m1" name="' + f.k + '__m1"' + (v != null && +v < 1 ? " checked" : "") + '> Si lleva menos de un año marque esta opción</label><span class="ayuda" id="' + id + '-ay">Si lleva más de un año, escriba cuántos años.</span>';
      else h += '<input id="' + id + '" name="' + f.k + '" type="text" maxlength="160" value="' + esc(v == null ? "" : v) + '">';
      return h + (f.ay && f.t !== "anios" ? '<span class="ayuda">' + esc(f.ay) + "</span>" : "") + "</div>";
    }
    function leerFicha(form) {
      var d = {};
      FICHA.forEach(function (f) {
        var el = form.elements[f.k]; if (!el) return;
        if (f.t === "anios") { var m1 = form.elements[f.k + "__m1"]; if (m1 && m1.checked) d[f.k] = 0; else if (el.value !== "") d[f.k] = Number(el.value); }
        else if (f.t === "num") { if (el.value !== "") d[f.k] = Number(el.value); }
        else if (el.value.trim() !== "") d[f.k] = el.value.trim();
      });
      return d;
    }
    function pFicha() {
      S.pantalla = "ficha";
      marco("<h1>Ficha de datos generales</h1><p>Estas preguntas se refieren a información general tuya o de tu ocupación. Elige una sola respuesta para cada una. Tu nombre no se vuelve a pedir: ya lo tenemos en tu registro.</p>" +
        '<form id="ps-f-ficha" class="ps-form" novalidate>' + FICHA.map(campoFicha).join("") + '<div id="ps-err" aria-live="assertive"></div></form>',
        '<button class="btn btn-grande" type="button" id="ps-ant">Volver a las preguntas</button><button class="btn btn-primario btn-grande" type="button" id="ps-fin">Terminar</button>');
      var form = raiz.querySelector("#ps-f-ficha");
      raiz.querySelector("#ps-ant").addEventListener("click", function () { S.ficha = leerFicha(form); S.i = vecino(S.pasos.length, -1); pPreguntas(); });
      raiz.querySelector("#ps-fin").addEventListener("click", async function () {
        if (S.ocupado) return; S.ocupado = true; var err = raiz.querySelector("#ps-err");
        try {
          S.ficha = leerFicha(form); var ok = await guardarPendiente(); if (!ok) { S.ocupado = false; return pFicha(); }
          var r = await o.accion("ficha", { ficha: S.ficha }); if (!r.ok) { err.innerHTML = alerta("crit", msg(r)); S.ocupado = false; return; }
          r = await o.accion("finalizar", {}); if (!r.ok) { err.innerHTML = alerta("crit", msg(r)); S.ocupado = false; if (r.codigo === "tiempo_vencido") await recargar(); return; }
          S.ocupado = false; await recargar();
        } catch (e) { S.ocupado = false; err.innerHTML = alerta("crit", esRed(e) ? "Sin conexión. Tus respuestas siguen en pantalla; revisa tu internet y vuelve a pulsar «Terminar»." : "No pudimos enviar. Inténtalo de nuevo."); }
      });
    }
    function pFin() { S.pantalla = "fin"; marco("<h1>Gracias, terminaste</h1>" + alerta("ok", "Tus respuestas quedaron registradas", "Ya puedes cerrar esta página.") + "<p>Tus resultados individuales son confidenciales: el psicólogo que califica los cuestionarios te los entregará a ti. Tu empresa solo recibirá resultados de grupos.</p>" + (o.volver ? '<button class="btn btn-grande" type="button" id="ps-volver">Volver a la aplicación</button>' : "")); var b = raiz.querySelector("#ps-volver"); if (b) b.addEventListener("click", o.volver); }
    function pNoAcepta() { S.pantalla = "fin"; marco("<h1>Gracias por avisar</h1>" + alerta("info", "Registramos que no deseas participar", "No se te hará ninguna pregunta ni habrá consecuencias por tu decisión.") + (o.volver ? '<button class="btn btn-grande" type="button" id="ps-volver">Volver a la aplicación</button>' : "")); var b = raiz.querySelector("#ps-volver"); if (b) b.addEventListener("click", o.volver); }
    function pVencido() { S.pantalla = "fin"; marco("<h1>Se terminó el tiempo</h1>" + alerta("prox", "Tiempo máximo agotado", MENSAJES.tiempo_vencido) + (o.volver ? '<button class="btn btn-grande" type="button" id="ps-volver">Volver a la aplicación</button>' : "")); var b = raiz.querySelector("#ps-volver"); if (b) b.addEventListener("click", o.volver); }

    async function iniciar() {
      S.pantalla = "cargando"; put('<main class="ps-main"><div class="sk alto" role="status" aria-label="Cargando"><i></i><i></i><i></i></div></main>', false);
      try { var r = await cargar(); if (!r || !r.ok) return mostrarFallo(r); decidir(); } catch (e) { mostrarFallo(null); }
    }
    iniciar();
    return { destruir: pararReloj, recargar: recargar };
  }
  window.PsicoCuestionario = { montar: montar, ESTADO_ETQ: ESTADO_ETQ, MENSAJES: MENSAJES };
})();
