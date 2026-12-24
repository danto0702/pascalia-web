// Módulo psicosocial: aplicaciones de la Batería, avance, aplicación por el profesional, resultados agregados e informe.
// El líder y el gerente solo ven conteos y resultados agregados (grupos de 5 o más personas); los datos
// individuales los lee únicamente el psicólogo de la empresa (lo imponen RLS y las funciones del servidor).
(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var EST_APL = { borrador: ["c-neutro", "Borrador", "pencil"], en_curso: ["c-info", "En curso", "clock"], cerrada: ["c-ok", "Cerrada", "check"] };
  var EST_PART = { pendiente: ["c-prox", "Pendiente", "clock"], consentimiento: ["c-info", "Con consentimiento", "info"], en_curso: ["c-info", "En curso", "clock"], completo: ["c-ok", "Completo", "check"], vencido: ["c-crit", "Sin terminar", "alert"], no_acepta: ["c-neutro", "No acepta", "ban"] };
  var MEDIO = { lectura: "Lectura del profesional", papel: "Formato en papel" };
  var EST_INF = { borrador: ["c-neutro", "Borrador", "pencil"], listo_para_firma: ["c-info", "Listo para firma", "clock"], firmado: ["c-ok", "Firmado", "check"], rechazado: ["c-crit", "Devuelto con observaciones", "alert"] };
  var NIVEL = { sin_riesgo: ["c-ok", "Sin riesgo", "check"], muy_bajo: ["c-ok", "Muy bajo", "check"], bajo: ["c-info", "Bajo", "info"], medio: ["c-prox", "Medio", "clock"], alto: ["c-crit", "Alto", "alert"], muy_alto: ["c-crit", "Muy alto", "alert"] };
  var CUEST = { intralaboral: "Intralaboral", extralaboral: "Extralaboral", estres: "Estrés", general: "Total general" };
  var AGRUPAR = [["ninguno", "Todos juntos"], ["forma", "Por forma (A o B)"], ["tipo_cargo", "Por tipo de cargo"], ["area", "Por área"], ["cargo", "Por cargo"]];
  function chip(m, k) { var c = m[k] || ["c-neutro", k || "—", "info"]; return App.chip(c[0], c[1], c[2]); }
  function esPsi() { return App.st.admin || App.tieneRol("psicologo"); }
  function puedeGestionar() { return App.st.admin || App.tieneRol("lider") || App.tieneRol("psicologo"); }
  async function rpc(nombre, args) { var r = await App.sb.rpc(nombre, args || {}); if (r.error) { var e = new Error(App.msgError(r.error)); e.original = r.error; throw e; } return r.data; }
  // Aclaración que acompaña la aplicación: la hace un profesional, con su propia sesión.
  var AVISO_PROF = App.alerta("info", "La encuesta la aplica un profesional", "Debe aplicarla un psicólogo con licencia en seguridad y salud en el trabajo, que inicia sesión con su propia cuenta para incluir las respuestas. Ningún trabajador responde por su cuenta.");
  function pct(a, b) { return b ? Math.round(a * 100 / b) : 0; }
  function sugerirForma(cargo) {
    if (/^\s*(jef[ea]|coordinador|director|gerente|subgerente|supervisor|l[ií]der|profesional|t[eé]cnic|tecn[oó]log)/i.test(cargo || "")) return "A";
    return /secretari|camiller|celador|porter|cociner|lavander|jardiner|cajer|auxiliar|operari|conductor|vigilan|aseo|servicios generales|ayudante|recepcion|almacen|digitad|obrer|mensajer|aprendiz/i.test(cargo || "") ? "B" : "A";
  }
  var NOTAS_PENDIENTES = null;
  App.psicoUtil = { rpc: rpc, chip: chip, pct: pct, esPsi: esPsi, gestiona: puedeGestionar, EST_APL: EST_APL, EST_INF: EST_INF, CUEST: CUEST, sugerirForma: sugerirForma };

  // ---------------------------------------------------------------- lista de aplicaciones
  async function lista(el) {
    var e = App.st.empresa, sb = App.sb;
    var r = await Promise.all([App.q(sb.from("sgsst_psico_aplicaciones").select("*").eq("empresa_id", e.id).order("creado_en", { ascending: false })), rpc("sgsst_psico_catalogo_estado"), App.q(sb.from("sgsst_miembros").select("user_id,nombre,rol").eq("empresa_id", e.id).eq("rol", "psicologo").eq("activo", true))]);
    var apps = r[0] || [], cat = r[1] || [], psis = r[2] || [], gest = puedeGestionar();
    var faltan = cat.filter(function (c) { return !c.completo; });
    var h = '<div class="cab"><div><h1>Aplicaciones</h1><p>Aplicación de la Batería de riesgo psicosocial (Res. 2646 de 2008): cuestionarios intralaboral, extralaboral y de estrés, con ficha de datos. Tú ves el avance y los resultados por grupos; las respuestas individuales son solo del psicólogo.</p></div>' +
      '<div class="acciones">' + (gest ? '<button class="btn btn-primario" type="button" id="b-nueva">' + App.icono("plus") + " Nueva aplicación</button>" : "") + "</div></div>";
    if (faltan.length) h += App.alerta("prox", "Hay cuestionarios sin todos sus ítems cargados", "Mientras falten ítems, no se podrá aplicar la batería: " + faltan.map(function (c) { return CUEST[c.cuestionario] + " forma " + c.forma + " (" + c.cargados + " de " + (c.esperados == null ? "?" : c.esperados) + ")"; }).join("; ") + ".");
    if (!psis.length) h += App.alerta("info", "La empresa aún no tiene un psicólogo vinculado", "Para iniciar una aplicación se necesita un miembro con rol psicólogo. Pídele a PascalIA que lo vincule.");
    if (!apps.length) h += '<div class="panel">' + App.vacio("Aún no hay aplicaciones", gest ? "Crea la primera: defines las fechas y a quiénes se les aplica. Después el psicólogo la aplica persona por persona." : "Cuando el líder o el psicólogo creen una aplicación aparecerá aquí.", gest ? '<button class="btn btn-primario" type="button" data-nuevo>' + App.icono("plus") + " Nueva aplicación</button>" : "") + "</div>";
    else h += '<div class="panel sin-pad"><div class="tabla-wrap"><table><thead><tr><th scope="col">Aplicación</th><th scope="col">Fechas</th><th scope="col">Cuestionarios</th><th scope="col">Estado</th><th scope="col"><span class="solo-lectores">Abrir</span></th></tr></thead><tbody>' +
      apps.map(function (a) { return '<tr><td><strong>' + esc(a.nombre) + '</strong><div class="sec peq">' + esc(a.periodo || "") + "</div></td><td>" + App.fecha(a.fecha_inicio) + " a " + App.fecha(a.fecha_cierre) + '</td><td>' + esc((a.cuestionarios || []).map(function (c) { return CUEST[c]; }).join(", ")) + "</td><td>" + chip(EST_APL, a.estado) + '</td><td><a class="btn btn-peq" href="#/psicosocial/' + esc(a.id) + '/avance">Abrir</a></td></tr>'; }).join("") + "</tbody></table></div></div>";
    el.innerHTML = h + AVISO_PROF;
    var nb = App.$("#b-nueva", el), nb2 = App.$("[data-nuevo]", el);
    [nb, nb2].forEach(function (b) { if (b) b.addEventListener("click", function () { formAplicacion(null, psis); }); });
  }

  function formAplicacion(a, psis) {
    var edita = !!a, bloquea = edita && a.estado !== "borrador", cs = a ? a.cuestionarios : ["intralaboral"];
    var cuerpo = '<div class="form-rej">' +
      App.campo({ id: "nombre", etq: "Nombre de la aplicación", req: true, valor: a && a.nombre, ancho: true, attrs: 'minlength="3" maxlength="160"' }) +
      App.campo({ id: "periodo", etq: "Periodo", valor: a && a.periodo, ayuda: "Por ejemplo, 2026." }) +
      App.campo({ id: "fecha_inicio", etq: "Fecha de inicio", tipo: "date", valor: a && a.fecha_inicio }) + App.campo({ id: "fecha_cierre", etq: "Fecha de cierre", tipo: "date", valor: a && a.fecha_cierre }) +
      App.campo({ id: "psicologo_id", etq: "Psicólogo responsable", tipo: "select", opciones: psis.map(function (p) { return [p.user_id, p.nombre || "Psicólogo"]; }), valor: a && a.psicologo_id, ayuda: "Obligatorio para iniciar la aplicación. Es quien califica y ve las respuestas." }) +
      '<fieldset class="campo ancho"' + (bloquea ? " disabled" : "") + "><legend>Cuestionarios</legend>" +
      '<label class="check"><input type="checkbox" name="cu_intralaboral" checked disabled> Intralaboral (forma A o B según el cargo)</label>' +
      '<label class="check"><input type="checkbox" name="cu_extralaboral"' + (cs.indexOf("extralaboral") >= 0 ? " checked" : "") + "> Extralaboral</label>" +
      '<label class="check"><input type="checkbox" name="cu_estres"' + (cs.indexOf("estres") >= 0 ? " checked" : "") + "> Estrés</label>" +
      '<span class="ayuda">' + (bloquea ? "No se cambian una vez iniciada la aplicación: los cuestionarios se aplican completos." : "Se aplican completos y en este orden: intralaboral, extralaboral, estrés y la ficha de datos.") + "</span></fieldset></div>";
    App.modal({ titulo: edita ? "Editar aplicación" : "Nueva aplicación", cuerpo: cuerpo, alGuardar: async function (f) {
      var old = App.$(".err-form", f); if (old) old.remove(); if (!App.validar(f)) return false;
      var d = App.leer(f), cu = ["intralaboral"]; if (f.elements.cu_extralaboral.checked) cu.push("extralaboral"); if (f.elements.cu_estres.checked) cu.push("estres");
      var fila = { nombre: d.nombre, periodo: d.periodo, fecha_inicio: d.fecha_inicio, fecha_cierre: d.fecha_cierre, psicologo_id: d.psicologo_id };
      if (!bloquea) fila.cuestionarios = cu;
      if (fila.fecha_inicio && fila.fecha_cierre && fila.fecha_cierre < fila.fecha_inicio) { App.errorForm(f, "La fecha de cierre no puede ser anterior a la de inicio."); return false; }
      if (edita) await App.q(App.sb.from("sgsst_psico_aplicaciones").update(fila).eq("id", a.id));
      else { fila.empresa_id = App.empresaId(); var n = await App.q(App.sb.from("sgsst_psico_aplicaciones").insert(fila).select().single()); App.toast("Aplicación creada."); App.ir("#/psicosocial/" + n.id + "/participantes"); return; }
      App.toast("Cambios guardados."); App.recargar();
    } });
  }

  // ---------------------------------------------------------------- detalle con pestañas
  var TABS = [["avance", "Avance"], ["participantes", "Participantes"], ["asistida", "Aplicar batería"], ["resultados", "Resultados"], ["individuales", "Individuales"], ["informe", "Informe"]];
  async function detalle(el, id, tab, extra) {
    var sb = App.sb, a = await App.q(sb.from("sgsst_psico_aplicaciones").select("*").eq("id", id).eq("empresa_id", App.empresaId()).maybeSingle());
    if (!a) { el.innerHTML = '<div class="panel">' + App.vacio("No encontramos esta aplicación", "Puede que la hayan eliminado o que no pertenezca a esta empresa.", '<a class="btn" href="#/psicosocial">Volver a aplicaciones</a>') + "</div>"; return; }
    var tabs = TABS.filter(function (t) { return t[0] !== "individuales" || esPsi(); });
    tab = tabs.some(function (t) { return t[0] === tab; }) ? tab : "avance";
    var gest = puedeGestionar(), psis = await App.q(sb.from("sgsst_miembros").select("user_id,nombre").eq("empresa_id", App.empresaId()).eq("rol", "psicologo").eq("activo", true)) || [];
    var psi = psis.filter(function (p) { return p.user_id === a.psicologo_id; })[0];
    var h = '<div class="cab no-imprimir"><div><p style="margin:0"><a href="#/psicosocial">← Aplicaciones</a></p><h1>' + esc(a.nombre) + "</h1><p>" + chip(EST_APL, a.estado) + " &nbsp;" + esc(a.periodo || "") + " · " + App.fecha(a.fecha_inicio) + " a " + App.fecha(a.fecha_cierre) + " · Psicólogo: " + esc(psi ? psi.nombre || "sin nombre" : "sin asignar") + "</p></div>" +
      '<div class="acciones">' + (gest && a.estado !== "cerrada" ? '<button class="btn" type="button" id="b-ed">' + App.icono("pencil") + " Editar</button>" : "") +
      (gest && a.estado === "borrador" ? '<button class="btn btn-primario" type="button" id="b-ini">Iniciar aplicación</button>' : "") +
      (gest && a.estado === "en_curso" ? '<button class="btn" type="button" id="b-cer">Cerrar aplicación</button>' : "") + "</div></div>" +
      '<nav class="tabs no-imprimir" aria-label="Secciones de la aplicación">' + tabs.map(function (t) { return '<a href="#/psicosocial/' + esc(id) + "/" + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : "") + ">" + t[1] + "</a>"; }).join("") + "</nav>" + '<div id="tab-cont">' + App.skeleton(4) + "</div>";
    el.innerHTML = h;
    var ed = App.$("#b-ed", el); if (ed) ed.addEventListener("click", function () { formAplicacion(a, psis); });
    var bi = App.$("#b-ini", el); if (bi) bi.addEventListener("click", async function () {
      if (!a.psicologo_id) { App.toast("Primero asigna el psicólogo responsable (Editar).", true); return; }
      if (!await App.confirmar("¿Iniciar la aplicación?", "El psicólogo podrá aplicar la batería a las personas asignadas. Los cuestionarios ya no se podrán cambiar.", "Iniciar")) return;
      try { await App.q(sb.from("sgsst_psico_aplicaciones").update({ estado: "en_curso" }).eq("id", a.id)); App.toast("Aplicación en curso."); App.recargar(); } catch (er) { App.toast(er.message, true); }
    });
    var bc = App.$("#b-cer", el); if (bc) bc.addEventListener("click", async function () {
      if (!await App.confirmar("¿Cerrar la aplicación?", "Quienes no hayan terminado quedarán como «Sin terminar» y no contarán en los resultados. Esta acción no se puede deshacer.", "Cerrar aplicación")) return;
      try { await App.q(sb.from("sgsst_psico_aplicaciones").update({ estado: "cerrada" }).eq("id", a.id)); App.toast("Aplicación cerrada."); App.recargar(); } catch (er) { App.toast(er.message, true); }
    });
    var cont = App.$("#tab-cont", el);
    try { await ({ avance: tAvance, participantes: tParticipantes, asistida: tAsistida, resultados: tResultados, individuales: App.psicoIndividual, informe: tInforme }[tab])(cont, a, extra); } catch (er) { App.errorPanel(cont, er, function () { App.recargar(); }); }
  }

  async function tAvance(el, a) {
    var v = await rpc("sgsst_psico_avance", { p_aplicacion: a.id }), t = v.total || 0;
    var fila = function (etq, n) { return '<li><div class="fila"><span>' + esc(etq) + '</span><span class="tab"><strong>' + n + "</strong> de " + t + " (" + pct(n, t) + "%)</span></div>" + App.barra(n, t, etq) + "</li>"; };
    var h = '<div class="stat-grid"><div class="stat"><b>' + t + '</b><span>Personas asignadas</span></div><div class="stat"><b>' + pct(v.completo, t) + '%</b><span>Completaron</span></div><div class="stat"><b>' + ((v.en_curso || 0) + (v.consentimiento || 0)) + '</b><span>En proceso</span></div><div class="stat"><b>' + (v.pendiente || 0) + '</b><span>Sin empezar</span></div></div>';
    if (!t) h += '<div class="panel">' + App.vacio("Aún no hay participantes", "Asigna colaboradores en la pestaña Participantes.", '<a class="btn btn-primario" href="#/psicosocial/' + esc(a.id) + '/participantes">Asignar participantes</a>') + "</div>";
    else h += '<div class="rejilla"><section class="panel" aria-labelledby="h-av"><h2 id="h-av">Estado de la aplicación</h2><ul class="avance-lista">' + fila("Completaron", v.completo) + fila("En curso o con consentimiento", (v.en_curso || 0) + (v.consentimiento || 0)) + fila("Sin empezar", v.pendiente) + fila("Sin terminar", v.vencido) + fila("No aceptaron participar", v.no_acepta) + "</ul></section>" +
      '<section class="panel" aria-labelledby="h-md"><h2 id="h-md">Cuestionarios por cargo</h2><ul class="lista"><li><span>Forma A (jefaturas, profesionales y técnicos)</span><strong>' + v.forma_a + "</strong></li><li><span>Forma B (auxiliares y operarios)</span><strong>" + v.forma_b + "</strong></li></ul></section></div>";
    h += App.alerta("info", "Confidencialidad", " Por la Ley 1090 de 2006 aquí solo ves conteos. Las respuestas y los resultados individuales los conoce únicamente el psicólogo; tú recibes resultados por grupos de 5 personas o más cuando se cierra la aplicación.");
    el.innerHTML = h;
  }

  // ---------------------------------------------------------------- participantes
  async function tParticipantes(el, a) {
    var sb = App.sb, emp = App.empresaId(), psi = esPsi(), cerrada = a.estado === "cerrada";
    var r = await Promise.all([App.q(sb.from("sgsst_colaboradores").select("id,nombre,documento,cargo").eq("empresa_id", emp).eq("activo", true).order("nombre").limit(2000)), rpc("sgsst_psico_asignados", { p_aplicacion: a.id }), psi ? App.q(sb.from("sgsst_psico_participantes").select("*").eq("aplicacion_id", a.id)) : Promise.resolve([]), psi ? App.mapaColaboradores() : Promise.resolve({})]);
    var cols = r[0] || [], asignados = {}; (r[1] || []).forEach(function (c) { asignados[c] = true; });
    var nombres = r[3] || {}, parts = (r[2] || []).slice().sort(function (x, y) { return String(nombres[x.colaborador_id] || "").localeCompare(String(nombres[y.colaborador_id] || ""), "es"); });
    var h = "";
    if (psi) {
      h += '<section class="panel sin-pad" aria-labelledby="h-pa"><div style="padding:1.1rem 1.25rem 0"><div class="cab" style="margin-bottom:.5rem"><div><h2 id="h-pa">Participantes</h2><p class="sec peq" style="margin:.25rem 0 0">Solo tú, como psicólogo, ves a quién ya se le aplicó.</p></div><div class="acciones">' +
        (a.estado === "en_curso" ? '<a class="btn btn-primario" href="#/psicosocial/' + esc(a.id) + '/asistida">Aplicar la batería</a>' : "") + "</div></div></div>";
      h += parts.length ? '<div class="tabla-wrap"><table><thead><tr><th scope="col">Persona</th><th scope="col">Forma</th><th scope="col">Registro</th><th scope="col">Estado</th><th scope="col"><span class="solo-lectores">Acciones</span></th></tr></thead><tbody>' +
        parts.map(function (p) { var c = cols.filter(function (x) { return x.id === p.colaborador_id; })[0] || { nombre: nombres[p.colaborador_id] || "Colaborador", cargo: "Inactivo" };
          return "<tr><td><strong>" + esc(c.nombre) + '</strong><div class="sec peq">' + esc(c.cargo || "") + '</div></td><td>' + p.forma + "</td><td>" + (MEDIO[p.medio] || '<span class="sec">Sin empezar</span>') + "</td><td>" + chip(EST_PART, p.estado) + (p.sin_jefe_formal ? '<div class="peq sec">Sin jefe formal</div>' : "") + '</td><td><div class="acciones" style="white-space:nowrap">' + (p.estado === "vencido" ? '<button class="btn btn-peq" type="button" data-reab="' + esc(p.id) + '">Reabrir</button>' : "") +
            (p.forma === "A" ? '<button class="btn btn-lig btn-peq" type="button" data-jefe="' + esc(p.id) + '" data-v="' + (p.sin_jefe_formal ? "0" : "1") + '" title="El trabajador no reconoce una figura formal de jefe: liderazgo vale 0 (Batería §3.7)">' + (p.sin_jefe_formal ? "Tiene jefe" : "Sin jefe formal") + "</button>" : "") + "</div></td></tr>"; }).join("") + "</tbody></table></div>" : '<div style="padding:0 1.25rem 1.25rem"><p class="sec">Aún no hay participantes.</p></div>';
      h += "</section>";
    } else h += App.alerta("info", "Confidencialidad", " Aquí asignas a quién se le aplica, pero no ves quién ha respondido ni qué respondió: eso solo lo ve el psicólogo. En la pestaña Avance ves los conteos.");
    h += '<section class="panel sin-pad" style="margin-top:1rem" aria-labelledby="h-as"><div style="padding:1.1rem 1.25rem 0"><h2 id="h-as">Asignar colaboradores</h2><p class="sec peq" style="margin:.25rem 0 0">La forma depende del cargo (Tabla 1 del manual): <strong>A</strong> para jefaturas, profesionales y técnicos; <strong>B</strong> para auxiliares y operarios (incluye conductores). Revisa la sugerida antes de asignar.</p></div>';
    if (!cols.length) h += '<div style="padding:1rem 1.25rem">' + App.vacio("No hay colaboradores activos", "Registra a tu equipo en Trabajadores para poder asignarlos.", '<a class="btn" href="#/psico-personas">Ir a Trabajadores</a>') + "</div>";
    else h += '<div class="tabla-wrap"><table><thead><tr><th scope="col"><span class="solo-lectores">Seleccionar</span></th><th scope="col">Colaborador</th><th scope="col">Cargo</th><th scope="col">Forma</th><th scope="col">Estado</th></tr></thead><tbody>' +
      cols.map(function (c) { var asg = asignados[c.id], f = sugerirForma(c.cargo);
        return "<tr><td>" + (asg ? "" : '<input type="checkbox" data-sel="' + esc(c.id) + '" aria-label="Asignar a ' + esc(c.nombre) + '"' + (cerrada ? " disabled" : "") + ">") + "</td><td><strong>" + esc(c.nombre) + '</strong><div class="sec peq">' + esc(c.documento || "") + "</div></td><td>" + esc(c.cargo || "—") + "</td><td>" +
          (asg ? '<span class="sec">Asignado</span>' : '<label class="solo-lectores" for="f-' + esc(c.id) + '">Forma de ' + esc(c.nombre) + '</label><select id="f-' + esc(c.id) + '" data-forma="' + esc(c.id) + '" style="min-width:5rem"><option value="A"' + (f === "A" ? " selected" : "") + '>Forma A</option><option value="B"' + (f === "B" ? " selected" : "") + ">Forma B</option></select>") + "</td><td>" +
          (asg ? App.chip("c-ok", "Asignado", "check") + ((psi || puedeGestionar() && a.estado === "borrador") && !cerrada ? ' <button class="btn btn-lig btn-peq" type="button" data-quitar="' + esc(c.id) + '" aria-label="Quitar a ' + esc(c.nombre) + '">Quitar</button>' : "") : "") + "</td></tr>"; }).join("") +
      '</tbody></table></div><div style="padding:.9rem 1.25rem;display:flex;gap:.6rem;align-items:center;flex-wrap:wrap"><button class="btn btn-primario" type="button" id="b-asig"' + (cerrada || !puedeGestionar() ? " disabled" : "") + '>Asignar seleccionados</button><button class="btn btn-lig" type="button" id="b-todos">Seleccionar todos</button><span class="sec peq" id="n-sel" aria-live="polite"></span></div>';
    h += "</section>";
    el.innerHTML = h;
    function marcados() { return App.$$("[data-sel]", el).filter(function (x) { return x.checked; }); }
    function actNum() { var n = marcados().length; var s = App.$("#n-sel", el); if (s) s.textContent = n ? n + (n === 1 ? " seleccionado" : " seleccionados") : ""; }
    App.$$("[data-sel]", el).forEach(function (x) { x.addEventListener("change", actNum); });
    var bt = App.$("#b-todos", el); if (bt) bt.addEventListener("click", function () { App.$$("[data-sel]", el).forEach(function (x) { x.checked = true; }); actNum(); });
    var ba = App.$("#b-asig", el); if (ba) ba.addEventListener("click", async function () {
      var sel = marcados(); if (!sel.length) { App.toast("Selecciona al menos un colaborador.", true); return; }
      var lista = sel.map(function (x) { var id = x.dataset.sel; return { colaborador_id: id, forma: App.$('[data-forma="' + id + '"]', el).value, modalidad: "asistida" }; });
      ba.disabled = true; try { var n = await rpc("sgsst_psico_asignar", { p_aplicacion: a.id, p_asignaciones: lista }); App.toast(n + (n === 1 ? " persona asignada." : " personas asignadas.")); App.recargar(); } catch (er) { App.toast(er.message, true); ba.disabled = false; }
    });
    App.$$("[data-quitar]", el).forEach(function (b) { b.addEventListener("click", async function () {
      if (a.estado !== "borrador" && !await App.confirmar("¿Quitar a esta persona?", "Puedes volver a asignarla después.", "Quitar")) return;
      try { var ok = await rpc("sgsst_psico_desasignar", { p_aplicacion: a.id, p_colaborador: b.dataset.quitar }); if (ok) { App.toast("Colaborador retirado."); App.recargar(); } else App.toast("No se puede quitar: ya se le empezó a aplicar.", true); } catch (er) { App.toast(er.message, true); }
    }); });
    App.$$("[data-reab]", el).forEach(function (b) { b.addEventListener("click", async function () {
      if (!await App.confirmar("¿Reabrir a esta persona?", "Conserva lo ya registrado. Podrás retomar la aplicación donde quedó.", "Reabrir")) return;
      try { await rpc("sgsst_psico_reabrir", { p_participante: b.dataset.reab }); App.toast("Reabierto."); App.recargar(); } catch (er) { App.toast(er.message, true); }
    }); });
    App.$$("[data-jefe]", el).forEach(function (b) { b.addEventListener("click", async function () { try { await rpc("sgsst_psico_marcar_sin_jefe", { p_participante: b.dataset.jefe, p_valor: b.dataset.v === "1" }); App.toast("Actualizado."); App.recargar(); } catch (er) { App.toast(er.message, true); } }); });
  }

  // ---------------------------------------------------------------- aplicación por el profesional
  // El psicólogo lee cada pregunta y registra la respuesta, o pasa a la app un formato ya diligenciado en papel.
  async function tAsistida(el, a, partId) {
    if (!App.tieneRol("psicologo")) { el.innerHTML = AVISO_PROF + '<div class="panel">' + App.vacio("Solo el psicólogo puede incluir respuestas", "Entra con su propia cuenta y aplica la batería persona por persona. Tú puedes ver cuántas personas van en la pestaña Avance.") + "</div>"; return; }
    var ev = await App.q(App.sb.from("sgsst_psico_evaluadores").select("user_id").eq("user_id", App.st.user.id).maybeSingle());
    if (!ev) { el.innerHTML = AVISO_PROF + '<div class="panel">' + App.vacio("Completa tus datos profesionales", "Antes de aplicar la batería registra tu tarjeta profesional y tu licencia. Quedan en los informes que firmes.", '<button class="btn btn-primario" type="button" id="b-ev">Completar mis datos</button>') + "</div>"; App.$("#b-ev", el).addEventListener("click", function () { App.psicoEvaluador(null); }); return; }
    var sb = App.sb, base = "#/psicosocial/" + a.id + "/asistida";
    if (partId) {
      var pt = await App.q(sb.from("sgsst_psico_participantes").select("id,estado,medio").eq("id", partId).eq("aplicacion_id", a.id).maybeSingle());
      if (!pt) { el.innerHTML = '<div class="panel">' + App.vacio("No encontramos a esta persona", "Puede que la hayan retirado de la aplicación.", '<a class="btn" href="' + esc(base) + '">Volver</a>') + "</div>"; return; }
      var abierta = ["pendiente", "consentimiento", "en_curso"].indexOf(pt.estado) >= 0;
      if (abierta && !pt.medio && a.estado === "en_curso") return elegirMedio(el, base, partId);
      // durante la aplicación solo se ve la pregunta: el encabezado y las pestañas vuelven al salir
      var cab = el.parentNode; [".cab", ".tabs"].forEach(function (s) { var x = cab && cab.querySelector(":scope > " + s); if (x) x.hidden = true; });
      el.innerHTML = '<p><a href="' + esc(base) + '">← Personas por aplicar</a></p><div class="ps-embebido" id="ps-emb"></div>';
      window.PsicoCuestionario.montar(App.$("#ps-emb", el), { modo: pt.medio === "papel" ? "papel" : "lectura", iconos: "iconos.svg", volver: function () { App.ir(base); },
        leer: function () { return rpc("sgsst_psico_asistida_leer", { p_participante: partId }); }, accion: function (ac, d) { return rpc("sgsst_psico_asistida", { p_participante: partId, p_accion: ac, p_datos: d || {} }); } });
      return;
    }
    var parts = await App.q(sb.from("sgsst_psico_participantes").select("id,colaborador_id,forma,estado,medio").eq("aplicacion_id", a.id)) || [], cols2 = await App.mapaColaboradores();
    // primero quien está en proceso, luego quien falta y al final quien ya terminó
    function turno(p) { return p.estado === "en_curso" || p.estado === "consentimiento" ? 0 : p.estado === "pendiente" ? 1 : 2; }
    parts.sort(function (x, y) { return turno(x) - turno(y) || String(cols2[x.colaborador_id] || "").localeCompare(String(cols2[y.colaborador_id] || ""), "es"); });
    var h = '<div class="cab" style="margin-bottom:.75rem"><div><h2>Aplicar batería</h2><p class="sec peq" style="margin:.25rem 0 0">La aplicas a una persona a la vez: lees cada pregunta y registras lo que responde, o pasas un formato que ya diligenció en papel. Antes, la persona firma el consentimiento escrito.</p></div></div>' + AVISO_PROF;
    if (a.estado !== "en_curso") h += App.alerta("info", a.estado === "borrador" ? "La aplicación aún no está en curso" : "La aplicación está cerrada", a.estado === "borrador" ? " Iníciala desde el encabezado para poder aplicar la batería." : "");
    h += parts.length ? '<div class="panel sin-pad"><div class="tabla-wrap"><table><thead><tr><th scope="col">Persona</th><th scope="col">Forma</th><th scope="col">Registro</th><th scope="col">Estado</th><th scope="col"><span class="solo-lectores">Acción</span></th></tr></thead><tbody>' + parts.map(function (p) {
      var fin = p.estado === "completo" || p.estado === "no_acepta" || p.estado === "vencido";
      return "<tr><td><strong>" + esc(cols2[p.colaborador_id] || "Colaborador") + "</strong></td><td>" + p.forma + "</td><td>" + (MEDIO[p.medio] || '<span class="sec">—</span>') + "</td><td>" + chip(EST_PART, p.estado) + '</td><td><a class="btn btn-peq' + (!fin && a.estado === "en_curso" ? " btn-primario" : "") + '" href="' + esc(base + "/" + p.id) + '">' + (fin ? "Ver estado" : p.estado === "pendiente" ? "Aplicar" : "Continuar") + "</a></td></tr>"; }).join("") + "</tbody></table></div></div>"
      : '<div class="panel">' + App.vacio("Aún no hay personas asignadas", "Asígnalas en Participantes para poder aplicarles la batería.", '<a class="btn" href="#/psicosocial/' + esc(a.id) + '/participantes">Ir a Participantes</a>') + "</div>";
    el.innerHTML = h;
  }
  function elegirMedio(el, base, partId) {
    el.innerHTML = '<p><a href="' + esc(base) + '">← Personas por aplicar</a></p><section class="panel" aria-labelledby="h-med"><h2 id="h-med">¿Cómo vas a registrar las respuestas?</h2><form id="f-med" class="form-rej"><fieldset class="campo ancho opciones-radio"><legend class="solo-lectores">Forma de registro</legend>' +
      '<label class="opcion"><input type="radio" name="medio" value="lectura" required><div><strong>Leo las preguntas y registro sus respuestas</strong><span>Estás con la persona. Ella contesta de viva voz y tú marcas lo que dice.</span></div></label>' +
      '<label class="opcion"><input type="radio" name="medio" value="papel"><div><strong>Paso un formato en papel</strong><span>La persona ya respondió el cuestionario impreso y tú lo digitas aquí.</span></div></label></fieldset>' +
      '<p class="sec peq ancho">Queda registrado con el cuestionario y no se puede cambiar cuando empieces.</p><div class="acciones ancho"><button class="btn btn-primario" type="submit">Continuar</button></div></form></section>';
    App.$("#f-med", el).addEventListener("submit", async function (ev) {
      ev.preventDefault(); var x = App.$('input[name="medio"]:checked', el); if (!x) { App.toast("Elige una opción para continuar.", true); return; }
      try { await rpc("sgsst_psico_medio", { p_participante: partId, p_medio: x.value }); App.recargar(); } catch (er) { App.toast(er.message, true); }
    });
  }

  // ---------------------------------------------------------------- resultados agregados
  var CARGO = { jefatura: "Jefatura", profesional_tecnico: "Profesional o técnico", auxiliar: "Auxiliar", operario: "Operario" };
  function nomGrupo(g) { return CARGO[g] || g; }
  function celdasNivel(r) {
    if (r.suprimido) return '<td colspan="5" class="oculto-n" data-rotulo="Niveles">' + (r.nota === "items_no_disponibles" ? App.chip("c-neutro", "Sin calcular: faltan ítems en el catálogo", "info") : App.chip("c-neutro", r.nota === "grupo_deducible" ? "No se muestra: permitiría deducir el resultado de alguien" : "Menos de 5 personas: no se muestra", "lock")) + "</td>";
    return [r.sin_riesgo, r.bajo, r.medio, r.alto, r.muy_alto].map(function (n) { return '<td class="num">' + n + "</td>"; }).join("");
  }
  function tablaAgregada(rows) {
    var porC = {}, orden = []; rows.forEach(function (r) { if (!porC[r.cuestionario]) { porC[r.cuestionario] = []; orden.push(r.cuestionario); } porC[r.cuestionario].push(r); });
    return orden.map(function (c) {
      var es = c === "estres";
      return "<h3 style=\"margin:1rem 0 .4rem\">" + esc(CUEST[c] || c) + '</h3><div class="tabla-wrap"><table><thead><tr><th scope="col">Dimensión, dominio o total</th><th scope="col" class="num">Personas</th><th scope="col" class="num">Promedio (0 a 100)</th><th scope="col" class="num">' + (es ? "Muy bajo" : "Sin riesgo") + '</th><th scope="col" class="num">Bajo</th><th scope="col" class="num">Medio</th><th scope="col" class="num">Alto</th><th scope="col" class="num">Muy alto</th></tr></thead><tbody>' +
        porC[c].map(function (r) { return "<tr><td>" + (r.tipo === "dimension" ? esc(r.nombre) : "<strong>" + esc(r.nombre) + "</strong>") + '</td><td class="num">' + (r.suprimido ? "—" : r.n) + '</td><td class="num">' + (r.suprimido ? "—" : App.fmtNum(r.promedio, 1)) + "</td>" + celdasNivel(r) + "</tr>"; }).join("") + "</tbody></table></div>";
    }).join("");
  }
  async function tResultados(el, a) {
    if (!esPsi() && a.estado !== "cerrada") { el.innerHTML = '<div class="panel">' + App.vacio("Los resultados aparecen al cerrar la aplicación", "Así nadie puede deducir las respuestas de una persona comparando antes y después de que termine. Mientras tanto, revisa cuántas personas van en la pestaña Avance.") + "</div>"; return; }
    var grupo = "ninguno";
    async function pintar() {
      var rows = await rpc("sgsst_psico_resultados_agregados", { p_aplicacion: a.id, p_agrupar: grupo }) || [];
      var porG = {}, ord = []; rows.forEach(function (r) { if (!porG[r.grupo]) { porG[r.grupo] = []; ord.push(r.grupo); } porG[r.grupo].push(r); });
      var h = '<div class="cab" style="margin-bottom:.75rem"><div><h2>Resultados agregados</h2><p class="sec peq" style="margin:.25rem 0 0">Suman solo a quienes completaron. No se muestran los grupos de menos de 5 personas ni los que, comparados con otros, permitirían deducir el resultado de alguien. Mayor puntaje = mayor riesgo (o más síntomas de estrés).</p></div><div class="acciones"><div class="campo"><label for="c-agr">Agrupar</label><select id="c-agr">' + AGRUPAR.map(function (g) { return '<option value="' + g[0] + '"' + (g[0] === grupo ? " selected" : "") + ">" + g[1] + "</option>"; }).join("") + "</select></div>" + (rows.length ? '<button class="btn" type="button" id="b-csv">' + App.icono("download") + " Descargar CSV</button>" : "") + "</div></div>";
      h += ord.length ? ord.map(function (g) { return '<section class="panel" style="margin-bottom:1rem"><h2>' + esc(nomGrupo(g)) + "</h2>" + tablaAgregada(porG[g]) + "</section>"; }).join("") : '<div class="panel">' + App.vacio("Aún no hay resultados", "Aparecen cuando las personas terminan sus cuestionarios y quedan calificados.") + "</div>";
      el.innerHTML = h;
      App.$("#c-agr", el).addEventListener("change", function (ev) { grupo = ev.target.value; pintar().catch(function (er) { App.errorPanel(el, er, pintar); }); });
      var bc = App.$("#b-csv", el); if (bc) bc.addEventListener("click", function () {
        var csv = "Grupo;Cuestionario;Tipo;Nombre;Personas;Promedio;Sin riesgo/Muy bajo;Bajo;Medio;Alto;Muy alto;Nota\n" + rows.map(function (r) { return [nomGrupo(r.grupo), r.cuestionario, r.tipo, r.nombre, r.n == null ? "" : r.n, r.promedio == null ? "" : String(r.promedio).replace(".", ","), r.sin_riesgo == null ? "" : r.sin_riesgo, r.bajo == null ? "" : r.bajo, r.medio == null ? "" : r.medio, r.alto == null ? "" : r.alto, r.muy_alto == null ? "" : r.muy_alto, r.nota || ""].map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(";"); }).join("\n");
        App.descargar("resultados-agregados.csv", "﻿" + csv, "text/csv;charset=utf-8");
      });
    }
    await pintar();
  }

  // ---------------------------------------------------------------- informe colectivo
  // La huella cubre el contenido y, desde que se registran, los datos profesionales de quien firma.
  function huella(inf, f) { return App.sha256(App.canonico(f ? { contenido: inf.contenido, firmante: f } : inf.contenido)); }
  var EST_ACC = { cumplida: ["c-ok", "Cumplida", "check"], atrasada: ["c-crit", "Atrasada", "alert"], en_marcha: ["c-info", "En marcha", "clock"], sin_empezar: ["c-prox", "Sin empezar", "clock"] };
  function docPlan(plan, corte) {
    if (!plan.length) return "<p>Esta aplicación aún no tiene acciones registradas en el plan de intervención.</p>";
    var n = plan.filter(function (x) { return x.estado === "cumplida"; }).length, v = plan.filter(function (x) { return x.estado === "atrasada"; }).length;
    return "<p>" + plan.length + (plan.length === 1 ? " acción" : " acciones") + " para intervenir los factores encontrados: " + n + (n === 1 ? " cumplida" : " cumplidas") + " y " + v + (v === 1 ? " atrasada" : " atrasadas") + ". Estado al " + App.fechaHora(corte).replace(/\.$/, "") + '.</p><div class="tabla-wrap"><table class="t-plan"><thead><tr><th scope="col">Acción</th><th scope="col">Factor</th><th scope="col">Responsable</th><th scope="col">Fecha límite</th><th scope="col">Estado</th><th scope="col" class="num">Avance</th></tr></thead><tbody>' +
      plan.map(function (x) { return "<tr><td><strong>" + esc(x.accion) + '</strong><div class="sec peq">Dirigida a: ' + esc(x.dirigida_a) + (x.indicador ? "<br>Cómo se sabrá que funcionó: " + esc(x.indicador) : "") + "</div></td><td>" + esc(x.factor) + "</td><td>" + esc(x.responsable) + "</td><td>" + App.fecha(x.programada_para) + "</td><td>" + chip(EST_ACC, x.estado) + '</td><td class="num">' + esc(x.avance) + "%</td></tr>"; }).join("") + "</tbody></table></div>";
  }
  function docInforme(inf, firmante, propios) {
    var f = inf.estado === "firmado" ? inf.firmante : propios;
    var c = inf.contenido || {}, em = c.empresa || {}, ap = c.aplicacion || {}, av = c.avance || {}, rs = c.resultados || {};
    var h = '<article class="doc panel" aria-label="Informe psicosocial"><h1>Informe colectivo de factores de riesgo psicosocial</h1><p class="sec">' + esc(em.razon_social) + " · NIT " + esc(em.nit) + " · Generado el " + App.fechaHora(c.generado_en) + "</p>";
    h += "<h2>1. Aplicación</h2><dl>" + [["Nombre", ap.nombre], ["Periodo", ap.periodo], ["Fechas", App.fecha(ap.fecha_inicio) + " a " + App.fecha(ap.fecha_cierre)], ["Cuestionarios", (ap.cuestionarios || []).map(function (x) { return CUEST[x]; }).join(", ")], ["Quién aplicó", "Un psicólogo, persona por persona, con su propia sesión en la plataforma"], ["Marco", "Resolución 2646 de 2008; Batería de instrumentos para la evaluación de factores de riesgo psicosocial (Ministerio de la Protección Social y Pontificia Universidad Javeriana, 2010)"]].map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1] || "—") + "</dd>"; }).join("") + "</dl>";
    h += "<h2>2. Participación</h2><p>" + esc(av.completo || 0) + " de " + esc(av.total || 0) + " personas completaron (" + pct(av.completo || 0, av.total || 0) + "%). Pendientes: " + esc(av.pendiente || 0) + "; en curso: " + esc((av.en_curso || 0) + (av.consentimiento || 0)) + "; sin terminar: " + esc(av.vencido || 0) + "; no aceptaron: " + esc(av.no_acepta || 0) + ".</p>";
    h += "<h2>3. Resultados por forma del cuestionario</h2>" + (rs.general && rs.general.length ? tablaAgregada(rs.general.map(function (r) { return Object.assign({}, r, { nombre: nomGrupo(r.grupo) + ": " + r.nombre }); })) : "<p>Aún no hay resultados calificados.</p>");
    h += "<h2>4. Dominios y totales por área</h2>" + (rs.por_area && rs.por_area.length ? tablaAgregada(rs.por_area.map(function (r) { return Object.assign({}, r, { nombre: nomGrupo(r.grupo) + ": " + r.nombre }); })) : "<p>Sin datos por área.</p>");
    h += "<h2>5. Dominios y totales por tipo de cargo</h2>" + (rs.por_tipo_cargo && rs.por_tipo_cargo.length ? tablaAgregada(rs.por_tipo_cargo.map(function (r) { return Object.assign({}, r, { nombre: nomGrupo(r.grupo) + ": " + r.nombre }); })) : "<p>Sin datos por tipo de cargo.</p>");
    if (c.plan) h += "<h2>6. Plan de intervención</h2>" + docPlan(c.plan, c.generado_en);
    h += '<section class="inf-cierre"><h2>' + (c.plan ? 7 : 6) + ". Notas metodológicas</h2><ul><li>Los resultados individuales son reservados (Ley 1090 de 2006). Este informe presenta solo grupos de " + esc(c.minimo_grupo || 5) + " o más personas. Se omiten los demás y también los que, comparados con otros, permitirían deducir el resultado de una persona.</li><li>Puntaje transformado de 0 a 100 con un decimal; mayor puntaje significa mayor riesgo. Niveles según los baremos del manual (sin riesgo, bajo, medio, alto, muy alto). En el estrés se usan los niveles muy bajo a muy alto.</li><li>Las dimensiones con ítems sin responder se invalidan según las reglas del manual y no entran en los promedios.</li></ul>";
    h += '<div class="firma-bloque"><p style="margin:0 0 2.2rem">Revisó y aprobó:</p>' + (f ? "<strong>" + esc(f.nombre) + "</strong><br>" + esc(f.profesion) + ", " + esc(f.posgrado) + "<br>Tarjeta profesional " + esc(f.tarjeta_profesional) + "<br>Licencia en salud ocupacional " + esc(f.licencia_sst) + ", expedida el " + App.fecha(f.licencia_fecha) : "<strong>Psicólogo(a) especialista en salud ocupacional</strong><br>Licencia: " + (inf.estado === "firmado" ? "sin registrar" : "se completa al firmar")) + (inf.estado === "firmado" ? '<br><span class="sec">Firmado electrónicamente el ' + App.fechaHora(inf.firmado_en) + (firmante ? " por " + esc(firmante) : "") + '</span><br><span class="sec peq tab" style="word-break:break-all">SHA-256: ' + esc(inf.hash_sha256 || "") + "</span>" : "") + "</div></section></article>";
    return h;
  }
  async function tInforme(el, a, infId) {
    var sb = App.sb, emp = App.empresaId();
    if (infId) return detalleInforme(el, a, infId);
    var rows = (await App.q(sb.from("sgsst_informes").select("id,periodo,estado,creado_en,firmado_en,contenido").eq("empresa_id", emp).eq("tipo", "psicosocial").order("creado_en", { ascending: false }).limit(200)) || []).filter(function (r) { return r.contenido && r.contenido.aplicacion_id === a.id; });
    var lider = App.puedeEscribir(), genera = lider && a.estado === "cerrada";
    var h = '<div class="cab" style="margin-bottom:.75rem"><div><h2>Informe colectivo</h2><p class="sec peq" style="margin:.25rem 0 0">Reúne los resultados por grupos y el plan de intervención, sin datos individuales. Flujo: borrador, listo para firma y firma del psicólogo; un informe firmado no se puede modificar.</p></div><div class="acciones">' + (genera ? '<button class="btn btn-primario" type="button" id="b-gen">' + App.icono("plus") + " Generar borrador</button>" : "") + "</div></div>";
    h += rows.length ? '<div class="panel sin-pad"><div class="tabla-wrap"><table><thead><tr><th scope="col">Informe</th><th scope="col">Creado</th><th scope="col">Estado</th><th scope="col">Firmado</th><th scope="col"><span class="solo-lectores">Abrir</span></th></tr></thead><tbody>' + rows.map(function (r) { return "<tr><td><strong>Informe colectivo " + esc(r.periodo || "") + "</strong></td><td>" + App.fechaHora(r.creado_en) + "</td><td>" + chip(EST_INF, r.estado) + "</td><td>" + (r.firmado_en ? App.fechaHora(r.firmado_en) : "—") + '</td><td><a class="btn btn-peq" href="#/psicosocial/' + esc(a.id) + "/informe/" + esc(r.id) + '">Abrir</a></td></tr>'; }).join("") + "</tbody></table></div></div>"
      : '<div class="panel">' + App.vacio("Aún no hay informes", genera ? "Genera el borrador con los resultados agregados actuales. Después lo envías a firma del psicólogo." : lider ? "Primero cierra la aplicación. Después podrás generar el borrador con los resultados por grupos." : "Cuando el líder genere un informe aparecerá aquí.") + "</div>";
    el.innerHTML = h;
    var b = App.$("#b-gen", el); if (b) b.addEventListener("click", async function () {
      b.disabled = true;
      try { var c = await rpc("sgsst_psico_contenido_informe", { p_aplicacion: a.id }); var f = await App.q(sb.from("sgsst_informes").insert({ empresa_id: emp, tipo: "psicosocial", periodo: a.periodo || a.nombre, estado: "borrador", contenido: c }).select().single()); App.toast("Borrador generado."); App.ir("#/psicosocial/" + a.id + "/informe/" + f.id); }
      catch (er) { App.toast(er.message, true); b.disabled = false; }
    });
  }
  async function detalleInforme(el, a, id) {
    var sb = App.sb, inf = await App.q(sb.from("sgsst_informes").select("*").eq("id", id).eq("empresa_id", App.empresaId()).eq("tipo", "psicosocial").maybeSingle());
    if (!inf) { el.innerHTML = '<div class="panel">' + App.vacio("No encontramos este informe", "Puede que lo hayan eliminado.", '<a class="btn" href="#/psicosocial/' + esc(a.id) + '/informe">Volver a informes</a>') + "</div>"; return; }
    var psi = App.tieneRol("psicologo"), lider = App.puedeEscribir(), firmante = null, integridad = "", propios = null, porFirmar = psi && inf.estado === "listo_para_firma";
    if (porFirmar) propios = await App.q(sb.from("sgsst_psico_evaluadores").select("nombre,profesion,posgrado,tarjeta_profesional,licencia_sst,licencia_fecha").eq("user_id", App.st.user.id).maybeSingle());
    if (inf.estado === "firmado") {
      try { var m = await sb.from("sgsst_miembros").select("nombre").eq("user_id", inf.firmado_por).limit(1); firmante = m.data && m.data[0] && m.data[0].nombre; } catch (_) {}
      var calc = await huella(inf, inf.firmante);
      integridad = calc === inf.hash_sha256 ? App.alerta("ok", "Integridad verificada", "El contenido coincide con la huella SHA-256 registrada al firmar.") : App.alerta("crit", "El contenido no coincide con la firma", "El informe cambió después de firmarse. No lo uses como soporte y avisa a PascalIA.");
    }
    var h = '<div class="cab no-imprimir"><div><p style="margin:0"><a href="#/psicosocial/' + esc(a.id) + '/informe">← Informes</a></p><h2>Informe colectivo ' + esc(inf.periodo || "") + "</h2><p>" + chip(EST_INF, inf.estado) + '</p></div><div class="acciones"><button class="btn" type="button" id="b-imp">' + App.icono("printer") + " Imprimir o guardar PDF</button>" +
      (lider && (inf.estado === "borrador" || inf.estado === "rechazado") ? '<button class="btn btn-primario" type="button" id="b-envia">Enviar a firma</button>' : "") +
      (porFirmar ? '<button class="btn btn-primario" type="button" id="b-firma"' + (propios ? "" : " disabled") + '>Firmar</button><button class="btn" type="button" id="b-dev">Devolver con observaciones</button>' : "") + "</div></div>";
    // mientras no esté firmado, avisa si el plan cambió después de generar el contenido
    var abierto = inf.estado !== "firmado", editable = lider && (inf.estado === "borrador" || inf.estado === "rechazado"), cont = inf.contenido || {};
    if (abierto && a.estado === "cerrada") {
      var acc = await App.q(sb.from("sgsst_psico_acciones").select("id,actualizado_en").eq("aplicacion_id", a.id)) || [], corte = new Date(cont.generado_en);
      var cambio = !cont.plan || cont.plan.length !== acc.length || acc.some(function (x) { return new Date(x.actualizado_en) > corte; });
      var act = '<div class="acciones" style="margin-top:.5rem"><button class="btn btn-peq" type="button" id="b-act">Actualizar informe</button></div>';
      if (cambio && (acc.length || !cont.plan)) h += '<div class="no-imprimir">' + App.alerta("prox", "El plan de intervención cambió después de generar este informe", editable ? "Actualízalo para incluir las acciones y el avance de hoy." : lider ? "Para actualizarlo, el psicólogo debe devolverlo con observaciones." : porFirmar ? "Devuélvelo con observaciones para que el líder lo actualice antes de firmar." : "El líder puede actualizarlo.", editable ? act : "") + "</div>";
      else if (!acc.length && editable) h += '<div class="no-imprimir">' + App.alerta("info", "El informe no tiene acciones de intervención", "Agrégalas en el plan, elige esta aplicación en cada una y vuelve para actualizar el informe.", '<div class="acciones" style="margin-top:.5rem"><a class="btn btn-peq" href="#/psico-plan">Ir al plan</a></div>') + "</div>";
    }
    if (inf.estado === "rechazado" && inf.observaciones_revision) h += '<div class="no-imprimir">' + App.alerta("crit", "El psicólogo devolvió el informe", inf.observaciones_revision) + "</div>";
    if (inf.estado === "listo_para_firma" && !psi) h += '<div class="no-imprimir">' + App.alerta("info", "Esperando la firma del psicólogo", "Aquí verás cuando lo firme o lo devuelva con observaciones.") + "</div>";
    if (porFirmar && !propios) h += '<div class="no-imprimir">' + App.alerta("prox", "Faltan tus datos profesionales", "El informe lleva tu tarjeta profesional y tu licencia. Complétalas para poder firmarlo.", '<div style="margin-top:.5rem"><button class="btn btn-peq" type="button" id="b-ev">Completar mis datos</button></div>') + "</div>";
    el.innerHTML = h + '<div class="no-imprimir">' + integridad + "</div>" + docInforme(inf, firmante, propios);
    var bv = App.$("#b-ev", el); if (bv) bv.addEventListener("click", function () { App.psicoEvaluador(null); });
    async function cambiar(campos, msg) { try { await App.q(sb.from("sgsst_informes").update(campos).eq("id", inf.id)); App.toast(msg); App.recargar(); } catch (er) { App.toast(String(er.message).replace(/^sgsst: /, ""), true); } }
    App.$("#b-imp", el).addEventListener("click", function () { window.print(); });
    var ba = App.$("#b-act", el); if (ba) ba.addEventListener("click", async function () { ba.disabled = true; try { var nuevo = await rpc("sgsst_psico_contenido_informe", { p_aplicacion: a.id }); await cambiar({ contenido: nuevo }, "Informe actualizado."); } catch (er) { App.toast(er.message, true); } ba.disabled = false; });
    var be = App.$("#b-envia", el); if (be) be.addEventListener("click", function () { cambiar({ estado: "listo_para_firma", observaciones_revision: null }, "Enviado a firma."); });
    var bf = App.$("#b-firma", el); if (bf) bf.addEventListener("click", async function () {
      if (!await App.confirmar("¿Firmar este informe?", "Queda firmado con tu nombre, tu licencia y la fecha, y se registra su huella SHA-256. Después el informe no se puede modificar.", "Firmar")) return;
      var hash = await huella(inf, propios); cambiar({ estado: "firmado", firmante: propios, firmado_por: App.st.user.id, firmado_en: new Date().toISOString(), hash_sha256: hash }, "Informe firmado.");
    });
    var bd = App.$("#b-dev", el); if (bd) bd.addEventListener("click", function () {
      App.modal({ titulo: "Devolver con observaciones", cuerpo: App.campo({ id: "obs", etq: "Observaciones para el líder", tipo: "textarea", req: true, ayuda: "Explica qué debe corregir para que puedas firmarlo." }), guardar: "Devolver",
        alGuardar: async function (f) { if (!App.validar(f)) return false; await App.q(sb.from("sgsst_informes").update({ estado: "rechazado", observaciones_revision: App.leer(f).obs }).eq("id", inf.id)); App.toast("Informe devuelto."); App.recargar(); } });
    });
  }

  App.psicoTabs = { asistida: tAsistida, resultados: tResultados, individuales: function (el, a) { return App.psicoIndividual(el, a); } };
  App.registrar("psicosocial", { titulo: "Aplicaciones", async render(el, args) { if (!App.puedeVerPsico()) { el.innerHTML = '<div class="panel">' + App.vacio("Esta sección no está disponible para tu rol", "El módulo psicosocial lo ven el líder, el gerente, el psicólogo y el auditor de la empresa.") + "</div>"; return; } if (args[0]) return detalle(el, args[0], args[1], args[2]); return lista(el); } });
})();
