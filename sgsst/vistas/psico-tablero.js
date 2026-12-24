// Subsistema de riesgo psicosocial: tablero, trabajadores, secciones por aplicación, informes de grupo y configuración.
(function () {
  "use strict";
  var App = window.App, esc = App.esc, U = App.psicoUtil;
  var RIESGO = [["sin_riesgo", "Sin riesgo"], ["bajo", "Bajo"], ["medio", "Medio"], ["alto", "Alto"], ["muy_alto", "Muy alto"]];
  var ORDEN = ["general", "intralaboral", "extralaboral", "estres"];
  App.psicoAplicaciones = async function () { return await App.q(App.sb.from("sgsst_psico_aplicaciones").select("*").eq("empresa_id", App.empresaId()).order("creado_en", { ascending: false })) || []; };
  // La que se está aplicando; si no hay, la más reciente.
  App.psicoActual = function (apps) { return apps.filter(function (a) { return a.estado === "en_curso"; })[0] || apps[0] || null; };
  function url(a, tab) { return "#/psicosocial/" + esc(a.id) + "/" + tab; }
  function informes() { return App.q(App.sb.from("sgsst_informes").select("id,periodo,estado,creado_en,firmado_en,contenido").eq("empresa_id", App.empresaId()).eq("tipo", "psicosocial").order("creado_en", { ascending: false }).limit(200)); }
  function psicologos() { return App.q(App.sb.from("sgsst_miembros").select("user_id,nombre").eq("empresa_id", App.empresaId()).eq("rol", "psicologo").eq("activo", true)); }
  function misDatos() { return App.tieneRol("psicologo") ? App.q(App.sb.from("sgsst_psico_evaluadores").select("*").eq("user_id", App.st.user.id).maybeSingle()) : Promise.resolve(null); }

  function sinAplicaciones() { return '<div class="panel">' + App.vacio("Aún no hay aplicaciones de la batería", U.gestiona() ? "Crea la primera: defines las fechas, los cuestionarios y quiénes responden." : "Cuando el líder o el psicólogo creen una aplicación aparecerá aquí.", U.gestiona() ? '<a class="btn btn-primario" href="#/psicosocial">Ir a Aplicaciones</a>' : "") + "</div>"; }

  // ---------- tablero ----------
  function totales(rows) {
    var ord = [], g = {}; rows.filter(function (r) { return r.tipo === "total"; }).forEach(function (r) { if (!g[r.grupo]) { g[r.grupo] = []; ord.push(r.grupo); } g[r.grupo].push(r); });
    if (!ord.length) return '<p class="sec">Aún no hay resultados calificados.</p>';
    return '<ul class="riesgo-ley" aria-hidden="true">' + RIESGO.map(function (n) { return '<li><i class="rg-' + n[0] + '"></i>' + n[1] + "</li>"; }).join("") + "</ul>" + ord.map(function (k) {
      return '<h3 class="riesgo-gr">' + esc(k) + '</h3><ul class="avance-lista">' + g[k].sort(function (x, y) { return ORDEN.indexOf(x.cuestionario) - ORDEN.indexOf(y.cuestionario); }).map(function (r) {
        var et = U.CUEST[r.cuestionario] || r.nombre; if (r.suprimido) return '<li><div class="fila"><span>' + esc(et) + '</span><span class="sec">Oculto para proteger a las personas</span></div></li>';
        var t = r.n || 0, malo = (r.alto || 0) + (r.muy_alto || 0);
        return '<li><div class="fila"><span>' + esc(et) + '</span><span class="tab">' + malo + " de " + t + ' en alto o muy alto</span></div><div class="riesgo-barra" role="img" aria-label="' + RIESGO.map(function (n) { return n[1] + ": " + (r[n[0]] || 0); }).join(", ") + '">' + RIESGO.map(function (n) { var v = r[n[0]] || 0; return v ? '<span class="rg-' + n[0] + '" style="flex-grow:' + v + '" title="' + n[1] + ": " + v + '">' + v + "</span>" : ""; }).join("") + "</div></li>"; }).join("") + "</ul>";
    }).join("");
  }
  App.registrar("psico", { titulo: "Tablero", async render(el) {
    var e = App.st.empresa, lider = App.puedeEscribir(), soyPsi = App.tieneRol("psicologo");
    if (!App.st.convivencia && App.verificarConvivencia) await App.verificarConvivencia();
    var r = await Promise.all([App.psicoAplicaciones(), psicologos(), informes(), misDatos(), App.st.convivencia ? App.q(App.sb.from("sgsst_convivencia_casos").select("estado").eq("empresa_id", e.id).limit(1000)) : null, App.psicoAcciones()]);
    var apps = r[0], psis = r[1] || [], infs = r[2] || [], a = App.psicoActual(apps), casos = r[4], plan = App.psicoPlanResumen(r[5]);
    var av = a ? await U.rpc("sgsst_psico_avance", { p_aplicacion: a.id }) : null, t = av && av.total || 0;
    var cerrada = apps.filter(function (x) { return x.estado === "cerrada"; })[0];
    var asis = 0; if (a && a.estado === "en_curso" && U.esPsi()) asis = (await App.q(App.sb.from("sgsst_psico_participantes").select("id").eq("aplicacion_id", a.id).eq("modalidad", "asistida").in("estado", ["pendiente", "consentimiento", "en_curso"])) || []).length;
    var agr = cerrada ? await U.rpc("sgsst_psico_resultados_agregados", { p_aplicacion: cerrada.id, p_agrupar: "forma" }).catch(function () { return null; }) : null;
    var firma = infs.filter(function (i) { return i.estado === "listo_para_firma"; }), dev = infs.filter(function (i) { return i.estado === "rechazado"; });
    function fila2(etq, n) { return "<li><span>" + etq + '</span><strong class="tab">' + n + "</strong></li>"; }
    function linkInf(i) { return "#/psicosocial/" + esc(i.contenido && i.contenido.aplicacion_id) + "/informe/" + esc(i.id); }

    var p = []; // pendientes: [título, detalle, enlace, texto del enlace]
    if (!psis.length) p.push(["Falta vincular un psicólogo", "Sin psicólogo no se puede iniciar una aplicación. Pídele a PascalIA que lo vincule.", "#/psico-config", "Ver"]);
    if (soyPsi && !r[3]) p.push(["Completa tus datos profesionales", "Los informes no son válidos sin tu tarjeta profesional y tu licencia.", "#/psico-config", "Completar"]);
    if (a && U.gestiona() && a.estado === "borrador") p.push(t ? ["Inicia «" + a.nombre + "»", t + (t === 1 ? " persona asignada." : " personas asignadas.") + " Al iniciarla, el psicólogo podrá aplicar la batería.", url(a, "avance"), "Abrir"] : ["Asigna participantes a «" + a.nombre + "»", "Define a quiénes se les aplica y con qué forma.", url(a, "participantes"), "Asignar"]);
    if (a && a.estado === "en_curso") {
      var dias = App.dias(a.fecha_cierre), faltan = (av.pendiente || 0) + (av.consentimiento || 0) + (av.en_curso || 0);
      if (dias != null && dias <= 5 && faltan) p.push([dias < 0 ? "La fecha de cierre ya pasó" : dias === 0 ? "La aplicación cierra hoy" : "La aplicación cierra en " + dias + (dias === 1 ? " día" : " días"), "Faltan " + faltan + " por terminar.", url(a, "avance"), "Ver avance"]);
      if (asis) p.push([asis + (asis === 1 ? " persona por aplicar" : " personas por aplicar"), "La batería la aplicas tú, persona por persona.", "#/psico-asistidas/" + esc(a.id), "Aplicar"]);
      if (t && !faltan) p.push(["Todas las personas terminaron", "Cierra la aplicación para ver los resultados por grupos.", url(a, "avance"), "Abrir"]);
    }
    if (lider && cerrada && !infs.some(function (i) { return i.contenido && i.contenido.aplicacion_id === cerrada.id; })) p.push(["Genera el informe de grupo", "«" + cerrada.nombre + "» ya está cerrada.", url(cerrada, "informe"), "Generar"]);
    if (plan.atrasadas) p.push([plan.atrasadas + (plan.atrasadas === 1 ? " acción atrasada" : " acciones atrasadas") + " en el plan", "Registra el avance o ajusta la fecha.", "#/psico-plan", "Ver plan"]);
    else if (cerrada && !plan.total && U.gestiona()) p.push(["Crea el plan de intervención", "Parte de los factores con más riesgo de «" + cerrada.nombre + "».", "#/psico-plan", "Crear"]);
    if (firma.length) p.push([firma.length === 1 ? "Un informe espera firma" : firma.length + " informes esperan firma", soyPsi ? "Revísalo y fírmalo, o devuélvelo con observaciones." : "Lo firma el psicólogo.", linkInf(firma[0]), "Abrir"]);
    if (dev.length && lider) p.push(["El psicólogo devolvió un informe", dev[0].contenido && dev[0].contenido.aplicacion ? dev[0].contenido.aplicacion.nombre : "Revisa sus observaciones.", linkInf(dev[0]), "Corregir"]);

    var h = '<div class="cab"><div><h1>Riesgo psicosocial</h1><p>' + esc(e.razon_social) + '</p></div></div>';
    h += '<div class="rejilla"><div class="col"><section class="panel" aria-labelledby="k-a"><h2 id="k-a">' + (a && a.estado === "en_curso" ? "Aplicación en curso" : "Última aplicación") + "</h2>";
    if (!a) h += App.vacio("Aún no hay aplicaciones", U.gestiona() ? "Crea la primera para empezar a valorar el riesgo psicosocial." : "Aparecerá aquí cuando la creen el líder o el psicólogo.", "");
    else {
      var fila = function (etq, n) { return "<li><span>" + etq + '</span><strong class="tab">' + (n || 0) + "</strong></li>"; };
      h += '<p><strong>' + esc(a.nombre) + "</strong> " + U.chip(U.EST_APL, a.estado) + '<br><span class="sec peq">' + App.fecha(a.fecha_inicio) + " a " + App.fecha(a.fecha_cierre) + "</span></p>";
      h += t ? '<p class="sec" style="margin-bottom:.6rem">Completaron <strong class="tab">' + (av.completo || 0) + '</strong> de <strong class="tab">' + t + "</strong> personas.</p>" + App.barra(av.completo || 0, t, "Participación") + '<ul class="lista" style="margin-top:.75rem">' + fila("En proceso", (av.en_curso || 0) + (av.consentimiento || 0)) + fila("Sin empezar", av.pendiente) + fila("Sin terminar", av.vencido) + fila("No aceptaron", av.no_acepta) + "</ul>" : '<p class="sec">Todavía no tiene participantes.</p>';
      h += '<p style="margin:.9rem 0 0"><a href="' + url(a, "avance") + '">Ver la aplicación</a></p>';
    }
    h += '</section><section class="panel" aria-labelledby="k-p"><h2 id="k-p">Qué sigue</h2>' + (p.length ? '<ul class="lista">' + p.map(function (x) { return "<li><div><strong>" + esc(x[0]) + '</strong><span class="sub">' + esc(x[1]) + '</span></div><a class="btn btn-peq" href="' + x[2] + '">' + esc(x[3]) + "</a></li>"; }).join("") + "</ul>" : '<p class="sec">' + (a ? "No tienes nada pendiente." : "Crea una aplicación para comenzar.") + "</p>") + "</section></div>";
    h += '<div class="col"><section class="panel" aria-labelledby="k-r"><h2 id="k-r">Niveles de riesgo por grupo</h2>' + (cerrada ? '<p class="sec peq">' + esc(cerrada.nombre) + "</p>" + (agr ? totales(agr) : '<p class="sec">No pudimos cargar los resultados. Ábrelos en su sección.</p>') + '<p style="margin:.9rem 0 0"><a href="#/psico-resultados/' + esc(cerrada.id) + '">Ver dimensiones y otros grupos</a></p>' : '<p class="sec">Aparecen al cerrar una aplicación, solo por grupos de 5 personas o más. Así nadie puede deducir las respuestas de alguien.</p>') + "</section>";
    if (plan.total) h += '<section class="panel" aria-labelledby="k-pl"><h2 id="k-pl">Plan de intervención</h2><p class="sec" style="margin-bottom:.6rem">Cumplidas <strong class="tab">' + plan.cumplidas + '</strong> de <strong class="tab">' + plan.total + "</strong> acciones.</p>" + App.barra(plan.cumplidas, plan.total, "Acciones cumplidas") + '<ul class="lista" style="margin-top:.75rem">' + fila2("Atrasadas", plan.atrasadas) + fila2("Al día", plan.abiertas - plan.atrasadas) + '</ul><p style="margin:.9rem 0 0"><a href="#/psico-plan">Ver el plan</a></p></section>';
    if (casos) { var ab = casos.filter(function (c) { return ["cerrada", "remitida"].indexOf(c.estado) < 0; }).length; h += '<section class="panel" aria-labelledby="k-c"><h2 id="k-c">Comité de Convivencia</h2><ul class="lista"><li><span>Casos abiertos</span><strong class="tab">' + ab + '</strong></li><li><span>Casos registrados</span><strong class="tab">' + casos.length + '</strong></li></ul><p style="margin:.9rem 0 0"><a href="#/convivencia">Ver casos</a></p></section>'; }
    el.innerHTML = h + "</div></div>";
  } });

  // ---------- secciones que trabajan sobre una aplicación ----------
  function seccion(id, titulo, tab, texto, soloPsi) {
    App.registrar(id, { titulo: titulo, async render(el, args) {
      var cab = function (sel) { return '<div class="cab no-imprimir"><div><h1>' + esc(titulo) + "</h1><p>" + esc(texto) + '</p></div><div class="acciones">' + (sel || "") + "</div></div>"; };
      if (soloPsi && !U.esPsi()) { el.innerHTML = cab() + '<div class="panel">' + App.vacio("Solo para el psicólogo", "Los informes individuales son reservados (Ley 1090 de 2006).") + "</div>"; return; }
      var apps = await App.psicoAplicaciones(); if (!apps.length) { el.innerHTML = cab() + sinAplicaciones(); return; }
      var a = apps.filter(function (x) { return x.id === args[0]; })[0] || (tab === "resultados" || tab === "individuales" ? apps.filter(function (x) { return x.estado === "cerrada"; })[0] : null) || App.psicoActual(apps);
      el.innerHTML = cab(apps.length > 1 ? '<div class="campo"><label for="c-apl">Aplicación</label><select id="c-apl">' + apps.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === a.id ? " selected" : "") + ">" + esc(x.nombre) + "</option>"; }).join("") + "</select></div>" : '<p class="sec"><strong>' + esc(a.nombre) + "</strong></p>") + '<div class="seccion-apl">' + App.skeleton(4) + "</div>";
      var s = App.$("#c-apl", el); if (s) s.addEventListener("change", function () { App.ir("#/" + id + "/" + s.value); });
      await App.psicoTabs[tab](App.$(".seccion-apl", el), a);
      var h2 = App.$(".seccion-apl > .cab h2", el); if (h2 && h2.textContent === titulo) { var c = h2.parentNode; c.classList.add("sin-titulo"); h2.remove(); }
    } });
  }
  seccion("psico-asistidas", "Aplicar batería", "asistida", "El psicólogo la aplica a una persona a la vez.");
  seccion("psico-resultados", "Resultados por grupos", "resultados", "Puntajes y niveles de riesgo de cada aplicación, sin datos de personas.");
  seccion("psico-individuales", "Informes individuales", "individuales", "Uno por trabajador, reservado.", true);

  App.registrar("psico-informes", { titulo: "Informes de grupo", async render(el) {
    var r = await Promise.all([informes(), App.psicoAplicaciones()]), rows = r[0] || [], apps = r[1], cerr = apps.filter(function (a) { return a.estado === "cerrada"; }), lider = App.puedeEscribir();
    var h = '<div class="cab"><div><h1>Informes de grupo</h1><p>Informes colectivos de la batería, sin datos individuales. Los firma el psicólogo.</p></div></div>';
    if (lider && cerr.length) h += '<div class="panel" style="margin-bottom:1rem"><h2>Generar un informe</h2><ul class="lista">' + cerr.map(function (a) { return "<li><div><strong>" + esc(a.nombre) + '</strong><span class="sub">Cerrada · ' + esc(a.periodo || App.fecha(a.fecha_cierre)) + '</span></div><a class="btn btn-peq" href="' + url(a, "informe") + '">Abrir sus informes</a></li>'; }).join("") + "</ul></div>";
    h += rows.length ? '<div class="panel sin-pad"><div class="tabla-wrap"><table><thead><tr><th scope="col">Informe</th><th scope="col">Creado</th><th scope="col">Estado</th><th scope="col">Firmado</th><th scope="col"><span class="solo-lectores">Abrir</span></th></tr></thead><tbody>' + rows.map(function (i) { var c = i.contenido || {}; return "<tr><td><strong>" + esc(c.aplicacion && c.aplicacion.nombre || "Informe " + (i.periodo || "")) + "</strong></td><td>" + App.fechaHora(i.creado_en) + "</td><td>" + U.chip(U.EST_INF, i.estado) + "</td><td>" + (i.firmado_en ? App.fechaHora(i.firmado_en) : "—") + '</td><td><a class="btn btn-peq" href="#/psicosocial/' + esc(c.aplicacion_id) + "/informe/" + esc(i.id) + '">Abrir</a></td></tr>'; }).join("") + "</tbody></table></div></div>"
      : '<div class="panel">' + App.vacio("Aún no hay informes", cerr.length ? "Genera el primero desde la aplicación cerrada." : "Se generan cuando cierras una aplicación.") + "</div>";
    el.innerHTML = h;
  } });

  // ---------- trabajadores ----------
  App.registrar("psico-personas", { titulo: "Trabajadores", async render(el) {
    await App.crud(el, {
      tabla: "sgsst_colaboradores", titulo: "Trabajadores", singular: "trabajador", botonNuevo: "Agregar trabajador", orden: ["nombre"], borrar: false,
      descripcion: "Las personas a quienes puedes aplicar la batería. El cargo define la forma del cuestionario que se sugiere: A o B.",
      buscar: ["nombre", "documento", "cargo"], etqFila: function (r) { return r.nombre; },
      vacio: { titulo: "Aún no hay trabajadores", texto: "Registra a tu equipo con su cargo para poder asignarlo a una aplicación." },
      columnas: [{ t: "Nombre", f: function (r) { return "<strong>" + esc(r.nombre) + "</strong>"; } }, { t: "Documento", f: function (r) { return esc(r.documento || "—"); } }, { t: "Cargo", f: function (r) { return r.cargo ? esc(r.cargo) : App.chip("c-prox", "Falta el cargo", "alert"); } },
        { t: "Forma sugerida", f: function (r) { return r.cargo ? "Forma " + U.sugerirForma(r.cargo) : "—"; } }, { t: "Estado", f: function (r) { return r.activo === false ? App.chip("c-neutro", "Inactivo", "ban") : App.chip("c-ok", "Activo", "check"); } }],
      campos: [{ k: "nombre", etq: "Nombre completo", req: true, ancho: true }, { k: "documento", etq: "Documento de identidad" }, { k: "cargo", etq: "Cargo", ayuda: "Define si le corresponde la forma A o la B." }, { k: "activo", etq: "Activo", tipo: "checkbox", defecto: true }],
      normalizar: function (d, r) { if (!r) d.es_conductor = false; return d; }
    });
  } });

  // ---------- configuración ----------
  App.registrar("psico-config", { titulo: "Psicólogo y batería", async render(el) {
    var r = await Promise.all([psicologos(), U.rpc("sgsst_psico_catalogo_estado"), misDatos()]), psis = r[0] || [], cat = r[1] || [], ev = r[2], soy = App.tieneRol("psicologo");
    var h = '<div class="cab"><div><h1>Psicólogo y batería</h1><p>Quién dirige la valoración y con qué instrumentos.</p></div></div><div class="rejilla"><div class="col"><section class="panel" aria-labelledby="g-p"><h2 id="g-p">Psicólogo de la empresa</h2>' + (psis.length ? '<ul class="lista">' + psis.map(function (p) { return "<li><strong>" + esc(p.nombre || "Sin nombre") + "</strong>" + App.chip("c-ok", "Vinculado", "check") + "</li>"; }).join("") + "</ul>" : App.vacio("Aún no hay un psicólogo vinculado", "Es quien califica, ve las respuestas y firma. Escríbenos para vincularlo.")) + "</section>";
    if (soy) h += '<section class="panel" aria-labelledby="g-d"><h2 id="g-d">Mis datos profesionales</h2>' + (ev ? '<ul class="lista">' + [["Nombre", ev.nombre], ["Profesión", ev.profesion], ["Posgrado", ev.posgrado], ["Tarjeta profesional", ev.tarjeta_profesional], ["Licencia", ev.licencia_sst]].map(function (x) { return '<li><span class="sec">' + x[0] + "</span><strong>" + esc(x[1]) + "</strong></li>"; }).join("") + "</ul>" : '<p class="sec">Aparecen en cada informe que firmes. Sin ellos no puedes firmar.</p>') + '<div style="margin-top:.75rem"><button class="btn' + (ev ? "" : " btn-primario") + '" type="button" id="b-ev">' + (ev ? "Editar" : "Completar mis datos") + "</button></div></section>";
    h += '</div><section class="panel" aria-labelledby="g-c"><h2 id="g-c">Cuestionarios de la Batería</h2><ul class="lista">' + cat.map(function (c) { return "<li><div><strong>" + esc(U.CUEST[c.cuestionario] || c.cuestionario) + '</strong><span class="sub">Forma ' + esc(c.forma) + " · " + esc(c.cargados) + " preguntas</span></div>" + (c.completo ? App.chip("c-ok", "Completo", "check") : App.chip("c-prox", "Incompleto", "alert")) + "</li>"; }).join("") + "</ul></section></div>";
    el.innerHTML = h; var b = App.$("#b-ev", el); if (b) b.addEventListener("click", function () { App.psicoEvaluador(ev); });
  } });
})();
