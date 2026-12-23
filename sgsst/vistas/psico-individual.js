/* Informe individual de la Batería: solo para el psicólogo de la empresa (lo imponen las funciones del servidor).
   Sigue los formatos modelo: intralaboral (Anexos 4 y 5), extralaboral (Anexo 3) y estrés (Anexo 3). */
(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var NIVEL = { sin_riesgo: ["c-ok", "Sin riesgo", "check"], muy_bajo: ["c-ok", "Muy bajo", "check"], bajo: ["c-info", "Bajo", "info"], medio: ["c-prox", "Medio", "clock"], alto: ["c-crit", "Alto", "alert"], muy_alto: ["c-crit", "Muy alto", "alert"] };
  var ESTADO = { sin_elaborar: ["c-prox", "Sin elaborar", "clock"], borrador: ["c-neutro", "Borrador", "pencil"], firmado: ["c-info", "Firmado, sin entregar", "check"], entregado: ["c-ok", "Entregado", "check"] };
  var RIESGO = [["Sin riesgo o riesgo despreciable", "ausencia de riesgo o riesgo tan bajo que no amerita desarrollar actividades de intervención. Las dimensiones y dominios que se encuentren bajo esta categoría serán objeto de acciones o programas de promoción."],
    ["Riesgo bajo", "no se espera que los factores psicosociales que obtengan puntuaciones de este nivel estén relacionados con síntomas o respuestas de estrés significativas. Las dimensiones y dominios que se encuentren bajo esta categoría serán objeto de acciones o programas de intervención, a fin de mantenerlos en los niveles de riesgo más bajos posibles."],
    ["Riesgo medio", "nivel de riesgo en el que se esperaría una respuesta de estrés moderada. Las dimensiones y dominios que se encuentren bajo esta categoría ameritan observación y acciones sistemáticas de intervención para prevenir efectos perjudiciales en la salud."],
    ["Riesgo alto", "nivel de riesgo que tiene una importante posibilidad de asociación con respuestas de estrés alto y por tanto, las dimensiones y dominios que se encuentren bajo esta categoría requieren intervención en el marco de un sistema de vigilancia epidemiológica."],
    ["Riesgo muy alto", "nivel de riesgo con amplia posibilidad de asociarse a respuestas muy altas de estrés. Por consiguiente las dimensiones y dominios que se encuentren bajo esta categoría requieren intervención inmediata en el marco de un sistema de vigilancia epidemiológica."]];
  var ESTRES = [["Muy bajo", "ausencia de síntomas de estrés u ocurrencia muy rara que no amerita desarrollar actividades de intervención específicas, salvo acciones o programas de promoción en salud."],
    ["Bajo", "es indicativo de baja frecuencia de síntomas de estrés y por tanto escasa afectación del estado general de salud. Es pertinente desarrollar acciones o programas de intervención, a fin de mantener la baja frecuencia de síntomas."],
    ["Medio", "la presentación de síntomas es indicativa de una respuesta de estrés moderada. Los síntomas más frecuentes y críticos ameritan observación y acciones sistemáticas de intervención para prevenir efectos perjudiciales en la salud. Además, se sugiere identificar los factores de riesgo psicosocial intra y extralaboral que pudieran tener alguna relación con los efectos identificados."],
    ["Alto", "la cantidad de síntomas y su frecuencia de presentación es indicativa de una respuesta de estrés alto. Los síntomas más críticos y frecuentes requieren intervención en el marco de un sistema de vigilancia epidemiológica. Además es muy importante identificar los factores de riesgo psicosocial intra y extralaboral que pudieran tener alguna relación con los efectos identificados."],
    ["Muy alto", "la cantidad de síntomas y su frecuencia de presentación es indicativa de una respuesta de estrés severa y perjudicial para la salud. Los síntomas más críticos y frecuentes requieren intervención inmediata en el marco de un sistema de vigilancia epidemiológica. Así mismo, es imperativo identificar los factores de riesgo psicosocial intra y extralaboral que pudieran tener alguna relación con los efectos identificados."]];
  function chip(m, k) { var c = m[k]; return c ? App.chip(c[0], c[1], c[2]) : "—"; }
  async function rpc(n, a) {
    var r = await App.sb.rpc(n, a), m = r.error && String(r.error.message || "");
    if (r.error) { m = /^sgsst: /.test(m) ? m.slice(7) : ""; throw new Error(m ? m.charAt(0).toUpperCase() + m.slice(1) + "." : App.msgError(r.error)); }
    return r.data;
  }
  function estadoDe(i) { return !i ? "sin_elaborar" : i.estado === "firmado" && i.entregado_en ? "entregado" : i.estado; }

  // o: { a: aplicación, id: participante } — sin id muestra la lista.
  App.psicoIndividual = function (el, a, id) { return id ? informe(el, a, id) : lista(el, a); };

  async function lista(el, a) {
    var sb = App.sb;
    var r = await Promise.all([App.q(sb.from("sgsst_psico_participantes").select("id,colaborador_id,forma").eq("aplicacion_id", a.id).eq("estado", "completo").limit(2000)),
      App.q(sb.from("sgsst_psico_resultados").select("participante_id,cuestionario,nivel").eq("aplicacion_id", a.id).eq("tipo", "total").in("cuestionario", ["intralaboral", "estres"]).limit(5000)),
      App.q(sb.from("sgsst_psico_informes_individuales").select("participante_id,estado,entregado_en").eq("empresa_id", a.empresa_id).limit(5000)), App.mapaColaboradores(),
      App.q(sb.from("sgsst_psico_evaluadores").select("*").eq("user_id", App.st.user.id).maybeSingle())]);
    var parts = r[0] || [], niv = {}, inf = {}, cols = r[3], ev = r[4], conEstres = (a.cuestionarios || []).indexOf("estres") >= 0, firma = App.tieneRol("psicologo");
    (r[1] || []).forEach(function (x) { niv[x.participante_id + x.cuestionario] = x.nivel; }); (r[2] || []).forEach(function (x) { inf[x.participante_id] = x; });
    parts.sort(function (x, y) { return String(cols[x.colaborador_id] || "").localeCompare(String(cols[y.colaborador_id] || ""), "es"); });
    var falta = parts.filter(function (p) { return estadoDe(inf[p.id]) !== "entregado"; }).length;
    el.innerHTML = '<div class="cab" style="margin-bottom:.75rem"><div><h2>Informes individuales</h2><p class="sec peq" style="margin:.25rem 0 0">Solo los ve el psicólogo. Cada informe se entrega únicamente al trabajador; otra persona o entidad lo conoce solo con su autorización escrita y por medio del médico especialista en salud ocupacional.</p></div>' +
      (firma ? '<div class="acciones"><button class="btn" type="button" id="b-ev">' + App.icono("pencil") + " Mis datos profesionales</button></div>" : "") + "</div>" +
      (firma && !ev ? App.alerta("prox", "Faltan tus datos profesionales", "La Batería exige tarjeta profesional, licencia y su fecha: sin ellos el informe no es válido y no podrás firmarlo.") : "") +
      (parts.length ? '<p class="sec peq">' + (falta ? falta + " de " + parts.length + " sin entregar." : "Todos los informes están entregados.") + '</p><div class="panel sin-pad"><div class="tabla-wrap"><table><thead><tr><th scope="col">Persona</th><th scope="col">Forma</th><th scope="col">Total intralaboral</th>' + (conEstres ? '<th scope="col">Estrés</th>' : "") + '<th scope="col">Informe</th><th scope="col"><span class="solo-lectores">Abrir</span></th></tr></thead><tbody>' +
        parts.map(function (p) { var n = cols[p.colaborador_id] || "Colaborador", cel = function (c) { return "<td>" + (niv[p.id + c] ? chip(NIVEL, niv[p.id + c]) : '<span class="sec">Sin calcular</span>') + "</td>"; };
          return "<tr><td><strong>" + esc(n) + "</strong></td><td>" + p.forma + "</td>" + cel("intralaboral") + (conEstres ? cel("estres") : "") + "<td>" + chip(ESTADO, estadoDe(inf[p.id])) + '</td><td><a class="btn btn-peq" href="#/psicosocial/' + esc(a.id) + "/individuales/" + esc(p.id) + '" aria-label="Abrir el informe de ' + esc(n) + '">Abrir</a></td></tr>'; }).join("") + "</tbody></table></div></div>"
        : '<div class="panel">' + App.vacio("Nadie ha terminado todavía", "Cuando una persona termine sus cuestionarios podrás elaborar aquí su informe.") + "</div>");
    var b = App.$("#b-ev", el); if (b) b.addEventListener("click", function () { formEvaluador(ev); });
  }

  function formEvaluador(ev) {
    ev = ev || {};
    var c = function (k, etq, tipo, ay) { return App.campo({ id: k, etq: etq, tipo: tipo, req: true, valor: ev[k], ayuda: ay, attrs: tipo === "date" ? 'max="' + new Date().toLocaleDateString("en-CA") + '"' : 'maxlength="' + ({ documento: 30, tarjeta_profesional: 60, licencia_sst: 60, profesion: 120 }[k] || 160) + '"' }); };
    App.modal({ titulo: "Mis datos profesionales", cuerpo: '<p class="sec peq" style="margin-top:0">Aparecen en cada informe que firmes. Los informes ya firmados no cambian.</p><div class="form-rej">' + c("nombre", "Nombre completo") + c("documento", "Cédula") + c("profesion", "Profesión") + c("posgrado", "Posgrado") + c("tarjeta_profesional", "N.º de tarjeta profesional") + c("licencia_sst", "N.º de licencia en salud ocupacional", null, "O en seguridad y salud en el trabajo.") + c("licencia_fecha", "Fecha de expedición de la licencia", "date") + "</div>",
      alGuardar: async function (f) { var old = App.$(".err-form", f); if (old) old.remove(); if (!App.validar(f)) return false; await rpc("sgsst_psico_evaluador_guardar", { p_datos: App.leer(f) }); App.toast("Datos guardados."); App.recargar(); } });
  }

  App.psicoEvaluador = formEvaluador;

  // ---------- documento ----------
  function nota(r) {
    if (r.motivo) return "No se calculó: " + (r.motivo === "items_faltantes" ? "faltan respuestas." : "faltan preguntas en el catálogo.");
    if (r.observacion === "filtro_no") return "0,0 porque respondió «No» a la pregunta previa.";
    if (r.observacion === "sin_jefe_formal") return "0,0 porque no reconoce un jefe formal.";
    if (r.observacion && r.tipo === "dimension") return "Calculado con " + r.respondidos + " de " + r.esperados + " respuestas.";
    if (r.observacion) return "Incluye dimensiones con alguna respuesta en blanco.";
    return "";
  }
  function fila(r, fuerte) { var n = nota(r); return "<tr" + (fuerte ? ' class="ind-total"' : "") + '><td>' + (fuerte ? "<strong>" + esc(fuerte === true ? r.nombre : fuerte) + "</strong>" : esc(r.nombre)) + (n ? '<div class="sec peq">' + esc(n) + "</div>" : "") + '</td><td class="num">' + (r.puntaje == null || r.motivo ? "—" : Number(r.puntaje).toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })) + "</td><td>" + (r.nivel ? chip(NIVEL, r.nivel) : "—") + "</td></tr>"; }
  function tabla(filas, nivel, primera) { return '<div class="tabla-wrap"><table><thead><tr><th scope="col">' + primera + '</th><th scope="col" class="num">Puntaje (transformado)</th><th scope="col">' + nivel + "</th></tr></thead><tbody>" + filas + "</tbody></table></div>"; }
  function interp(t, l) { return "<h3>" + t + '</h3><ul class="ind-niveles">' + l.map(function (x) { return "<li><strong>" + x[0] + ":</strong> " + x[1] + "</li>"; }).join("") + "</ul>"; }
  function dl(l) { return "<dl>" + l.map(function (x) { return "<dt>" + x[0] + "</dt><dd>" + esc(x[1] == null || x[1] === "" ? "—" : x[1]) + "</dd>"; }).join("") + "</dl>"; }
  function parrafos(t) { return t ? String(t).split(/\n+/).map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("") : "<p>Sin anotaciones.</p>"; }
  function documento(d) {
    var c = d.contenido, t = c.trabajador || {}, ev = c.evaluador || d.evaluador || {}, rs = c.resultados || [], firmado = d.estado === "firmado";
    var de = function (cu, ti) { return rs.filter(function (r) { return r.cuestionario === cu && (!ti || r.tipo === ti); }); }, tot = function (cu) { return de(cu, "total")[0]; };
    var h = '<article class="doc panel ind" aria-label="Informe individual"><p class="ind-reserva"><strong>Confidencial.</strong> Información reservada (Ley 1090 de 2006). Se entrega únicamente al trabajador.</p><h1>Informe individual de resultados</h1><p class="sec">Batería de instrumentos para la evaluación de factores de riesgo psicosocial (Ministerio de la Protección Social y Pontificia Universidad Javeriana, 2010)</p>' +
      "<h2>Datos generales del trabajador</h2>" + dl([["Nombre del trabajador", t.nombre], ["Número de identificación", t.documento], ["Cargo", t.cargo], ["Departamento o sección", t.area], ["Edad", t.edad == null ? null : t.edad + " años"], ["Sexo", t.sexo === "femenino" ? "Femenino" : t.sexo === "masculino" ? "Masculino" : null], ["Fecha de aplicación", App.fecha(t.fecha_aplicacion)], ["Nombre de la empresa", (c.empresa || {}).razon_social]]) +
      "<h2>Datos del evaluador</h2>" + dl([["Nombre del evaluador", ev.nombre], ["Número de identificación (c.c.)", ev.documento], ["Profesión", ev.profesion], ["Posgrado", ev.posgrado], ["N.º tarjeta profesional*", ev.tarjeta_profesional], ["N.º licencia en salud ocupacional*", ev.licencia_sst], ["Fecha de expedición de la licencia*", ev.licencia_fecha ? App.fecha(ev.licencia_fecha) : null]]) + '<p class="peq sec ind-nota">* Todo informe que carezca de estos datos no será válido.</p>';
    if (tot("intralaboral")) h += "<h2>Factores de riesgo psicosocial intralaboral, forma " + esc(c.forma) + "</h2>" + tabla(de("intralaboral", "dominio").map(function (dm) { return fila(dm, true) + de("intralaboral", "dimension").filter(function (x) { return x.dominio === dm.codigo; }).map(function (x) { return fila(x); }).join(""); }).join("") + fila(tot("intralaboral"), "Total general factores de riesgo psicosocial intralaboral"), "Nivel de riesgo", "Dominios y dimensiones");
    if (tot("extralaboral")) h += "<h2>Factores de riesgo psicosocial extralaboral</h2>" + tabla(de("extralaboral", "dimension").map(function (x) { return fila(x); }).join("") + fila(tot("extralaboral"), "Total general factores de riesgo psicosocial extralaboral"), "Nivel de riesgo", "Dimensiones");
    if (tot("general")) h += "<h2>Total general de factores de riesgo psicosocial</h2>" + tabla(fila(tot("general"), "Intralaboral y extralaboral"), "Nivel de riesgo", "Resultado");
    if (tot("intralaboral") || tot("extralaboral")) h += interp("Interpretación genérica de los niveles de riesgo", RIESGO);
    if (tot("estres")) h += "<h2>Evaluación del estrés, tercera versión</h2>" + tabla(fila(tot("estres"), "Total general síntomas de estrés"), "Nivel de estrés", "Resultado") + interp("Interpretación genérica de los niveles de estrés", ESTRES);
    if (firmado) h += "<h2>Observaciones y comentarios del evaluador</h2>" + parrafos(c.observaciones) + "<h2>Recomendaciones particulares</h2>" + parrafos(c.recomendaciones) + "<p><strong>Fecha de elaboración del informe:</strong> " + App.fechaHora(c.firmado_en) + '</p><div class="firma-bloque"><strong>' + esc(ev.nombre) + "</strong><br>" + esc(ev.profesion) + ", " + esc(ev.posgrado) + "<br>Tarjeta profesional " + esc(ev.tarjeta_profesional) + " · Licencia " + esc(ev.licencia_sst) + '<br><span class="sec">Firmado electrónicamente el ' + App.fechaHora(c.firmado_en) + '</span><br><span class="sec peq tab" style="word-break:break-all">SHA-256: ' + esc(d.hash) + "</span></div>";
    return h + "</article>";
  }

  async function informe(el, a, id) {
    var d = await rpc("sgsst_psico_ind_leer", { p_participante: id }), firmado = d.estado === "firmado", ev = d.evaluador, puede = d.puede_firmar, base = "#/psicosocial/" + a.id + "/individuales";
    var hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
    el.innerHTML = '<div class="no-imprimir"><p style="margin-top:0"><a href="' + esc(base) + '">← Informes individuales</a></p><div class="cab"><div><h2>' + esc(d.contenido.trabajador.nombre) + "</h2><p>" + chip(ESTADO, estadoDe(d)) + (d.entregado_en ? " &nbsp;El " + App.fecha(d.entregado_en) : "") + "</p></div>" +
      (firmado ? '<div class="acciones"><button class="btn' + (d.entregado_en ? " btn-primario" : "") + '" type="button" id="b-imp">' + App.icono("printer") + " Imprimir o guardar PDF</button>" + (puede && !d.entregado_en ? '<button class="btn btn-primario" type="button" id="b-ent">Registrar entrega</button>' : "") + (puede ? '<button class="btn" type="button" id="b-cor">Corregir</button>' : "") + "</div>" : "") + "</div>" +
      (firmado ? (d.integro ? App.alerta("ok", "Integridad verificada", "El contenido coincide con la huella registrada al firmar.") : App.alerta("crit", "El contenido no coincide con la firma", "El informe cambió después de firmarse. No lo entregues y avisa a PascalIA.")) : "") +
      (d.correcciones.length ? App.alerta("info", d.correcciones.length === 1 ? "Este informe se corrigió una vez" : "Este informe se corrigió " + d.correcciones.length + " veces", d.correcciones.map(function (x) { return App.fecha(String(x.en).slice(0, 10)) + ": " + x.motivo; }).join(" · ")) : "") +
      (!firmado && !puede ? App.alerta("info", "Solo lectura", "El informe lo elabora y firma el psicólogo de la empresa.") : "") + "</div>" + documento(d) +
      (!firmado && puede ? '<form class="panel no-imprimir ind-form" id="f-ind" novalidate><h2>Completa el informe</h2>' +
        (!ev ? App.alerta("prox", "Faltan tus datos profesionales", "Puedes guardar el borrador, pero para firmar necesitas completarlos.", '<div style="margin-top:.5rem"><button class="btn btn-peq" type="button" id="b-ev">Completar mis datos</button></div>') : "") +
        App.campo({ id: "observaciones", etq: "Observaciones y comentarios del evaluador", tipo: "textarea", valor: d.observaciones, attrs: 'maxlength="6000" rows="6"' }) + App.campo({ id: "recomendaciones", etq: "Recomendaciones particulares", tipo: "textarea", valor: d.recomendaciones, attrs: 'maxlength="6000" rows="6"' }) +
        '<div class="acciones"><button class="btn btn-primario" type="submit"' + (ev ? "" : " disabled") + '>Firmar informe</button><button class="btn" type="button" id="b-guarda">Guardar borrador</button></div></form>' : "");
    function on(sel, fn) { var b = App.$(sel, el); if (b) b.addEventListener("click", fn); }
    function textos() { var v = App.leer(App.$("#f-ind", el)); return { p_participante: id, p_observaciones: v.observaciones || "", p_recomendaciones: v.recomendaciones || "" }; }
    async function hacer(fn, args, msg) { try { await rpc(fn, args); App.toast(msg); App.recargar(); } catch (e) { App.toast(e.message, true); } }
    on("#b-imp", function () { window.print(); });
    on("#b-guarda", function () { hacer("sgsst_psico_ind_guardar", textos(), "Borrador guardado."); });
    on("#b-ev", async function () { try { await rpc("sgsst_psico_ind_guardar", textos()); formEvaluador(null); } catch (e) { App.toast(e.message, true); } });
    var f = App.$("#f-ind", el);
    if (f) f.addEventListener("submit", async function (e) {
      e.preventDefault(); var t = textos();
      if (!await App.confirmar("¿Firmar este informe?", (t.p_observaciones && t.p_recomendaciones ? "" : "Dejaste en blanco las observaciones o las recomendaciones. ") + "Queda firmado con tu nombre, tu licencia y la fecha. Para cambiarlo después tendrás que registrar una corrección.", "Firmar")) return;
      hacer("sgsst_psico_ind_firmar", t, "Informe firmado.");
    });
    on("#b-ent", function () {
      App.modal({ titulo: "Registrar entrega", cuerpo: '<p style="margin-top:0">Confirma que entregaste el informe directamente al trabajador.</p>' + App.campo({ id: "fecha", etq: "Fecha de entrega", tipo: "date", req: true, valor: hoy, attrs: 'max="' + hoy + '"' }), guardar: "Registrar",
        alGuardar: async function (fm) { if (!App.validar(fm)) return false; await rpc("sgsst_psico_ind_entregar", { p_participante: id, p_fecha: App.leer(fm).fecha }); App.toast("Entrega registrada."); App.recargar(); } });
    });
    on("#b-cor", function () {
      App.modal({ titulo: "Corregir el informe", cuerpo: '<p style="margin-top:0">Vuelve a borrador para que lo cambies y lo firmes de nuevo. La versión firmada y el motivo se conservan.' + (d.entregado_en ? " Tendrás que entregar la nueva versión al trabajador." : "") + "</p>" + App.campo({ id: "motivo", etq: "Motivo de la corrección", tipo: "textarea", req: true, attrs: 'minlength="5" maxlength="500"' }), guardar: "Corregir",
        alGuardar: async function (fm) { if (!App.validar(fm)) return false; await rpc("sgsst_psico_ind_corregir", { p_participante: id, p_motivo: App.leer(fm).motivo }); App.toast("El informe volvió a borrador."); App.recargar(); } });
    });
  }
})();
