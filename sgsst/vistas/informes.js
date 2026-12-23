(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var EST = { borrador: ["c-neutro", "Borrador", "pencil"], listo_para_firma: ["c-info", "Listo para firma", "clock"], firmado: ["c-ok", "Firmado", "check"], rechazado: ["c-crit", "Devuelto con observaciones", "alert"] };
  function chipEst(e) { var c = EST[e] || ["c-neutro", e || "—", "info"]; return App.chip(c[0], c[1], c[2]); }
  var TIPOS = { pesv_diagnostico: "Diagnóstico del PESV", pesv_autogestion: "Autogestión del PESV", pesv_auditoria: "Auditoría del PESV", psicosocial: "Psicosocial" };

  async function armarContenido() {
    var e = App.st.empresa, sb = App.sb, hoy = App.hoy(), anio = hoy.slice(0, 4);
    var r = await Promise.all([App.cargarPasos(), App.q(sb.from("sgsst_vehiculos").select("*").eq("empresa_id", e.id).limit(2000)), App.q(sb.from("sgsst_colaboradores").select("*").eq("empresa_id", e.id).limit(2000)), App.pedirIndicadores(anio + "-01-01", hoy).catch(function () { return null; })]);
    var pasos = r[0], veh = r[1] || [], cols = r[2] || [], ind = r[3];
    var aplic = pasos.filter(function (p) { return p.aplica; }), porEstado = {}; veh.forEach(function (v) { porEstado[v.estado] = (porEstado[v.estado] || 0) + 1; });
    return {
      version: 1, generado_en: new Date().toISOString(),
      empresa: { razon_social: e.razon_social, nit: e.nit, ciiu: e.ciiu || null, direccion: e.direccion || null, municipio: e.municipio || null, representante_legal: e.representante_legal || null, misionalidad: e.misionalidad, num_vehiculos: e.num_vehiculos, num_conductores: e.num_conductores },
      nivel: { nivel: e.nivel_pesv || null, pasos_aplican: aplic.length, referencia: "Res. 40595 de 2022, Tabla 1" },
      pasos: { aplican: aplic.length, cumplidos: aplic.filter(function (p) { return p.estado === "cumplido"; }).length, en_curso: aplic.filter(function (p) { return p.estado === "en_curso"; }).length, pendientes: aplic.filter(function (p) { return p.estado === "pendiente"; }).length,
        por_fase: App.FASES.map(function (f) { var t = aplic.filter(function (p) { return p.fase === f[0]; }); return { fase: f[1], aplican: t.length, cumplidos: t.filter(function (p) { return p.estado === "cumplido"; }).length }; }),
        detalle: pasos.map(function (p) { return { numero: p.numero, nombre: p.nombre, fase: p.fase, aplica: p.aplica, estado: p.estado, responsable: (p.fila && p.fila.responsable) || null, fecha_compromiso: (p.fila && p.fila.fecha_compromiso) || null }; }) },
      flota: { total: veh.length, por_estado: porEstado, documentos: App.resumenDocumental(veh, cols) },
      indicadores: { desde: anio + "-01-01", hasta: hoy, k: e.constante_k_tsv || 1000000, filas: ind }
    };
  }

  function docHtml(inf, firmante) {
    var c = inf.contenido || {}, em = c.empresa || {}, n = c.nivel || {}, p = c.pasos || {}, fl = c.flota || {}, ind = c.indicadores || {};
    var h = '<article class="doc panel" aria-label="Informe de diagnóstico"><h1>Informe de diagnóstico del PESV</h1><p class="sec">' + esc(em.razon_social) + " · NIT " + esc(em.nit) + " · Generado el " + App.fechaHora(c.generado_en) + "</p>";
    h += "<h2>1. Datos de la empresa</h2><dl>" + [["Razón social", em.razon_social], ["NIT", em.nit], ["Actividad (CIIU)", em.ciiu], ["Dirección", [em.direccion, em.municipio].filter(Boolean).join(", ")], ["Representante legal", em.representante_legal], ["Misionalidad", em.misionalidad === 1 ? "1 · El transporte es la actividad principal" : em.misionalidad === 2 ? "2 · La actividad principal es otra" : ""], ["Vehículos", em.num_vehiculos], ["Conductores", em.num_conductores]].map(function (x) { return "<dt>" + x[0] + "</dt><dd>" + esc(x[1] == null || x[1] === "" ? "—" : x[1]) + "</dd>"; }).join("") + "</dl>";
    h += "<h2>2. Nivel del PESV</h2><p>" + (n.nivel ? "Nivel <strong>" + esc(App.nombreNivel(n.nivel)) + "</strong>: aplican " + esc(n.pasos_aplican) + " de 24 pasos. " : "La empresa no está obligada a tener PESV con los datos actuales. ") + esc(n.referencia || "") + ".</p>";
    h += "<h2>3. Avance del plan</h2><p>" + esc(p.cumplidos) + " de " + esc(p.aplican) + " pasos aplicables cumplidos; " + esc(p.en_curso) + " en curso y " + esc(p.pendientes) + " pendientes.</p><table><thead><tr><th scope=\"col\">Fase</th><th scope=\"col\" class=\"num\">Aplican</th><th scope=\"col\" class=\"num\">Cumplidos</th></tr></thead><tbody>" + (p.por_fase || []).map(function (f) { return "<tr><td>" + esc(f.fase) + '</td><td class="num">' + f.aplican + '</td><td class="num">' + f.cumplidos + "</td></tr>"; }).join("") + "</tbody></table>";
    var estP = { pendiente: "Pendiente", en_curso: "En curso", cumplido: "Cumplido", no_aplica: "No aplica" };
    h += '<table><thead><tr><th scope="col">N.º</th><th scope="col">Paso</th><th scope="col">Estado</th><th scope="col">Responsable</th><th scope="col">Compromiso</th></tr></thead><tbody>' + (p.detalle || []).map(function (d) { return '<tr><td class="num">' + d.numero + "</td><td>" + esc(d.nombre) + "</td><td>" + esc(d.aplica ? estP[d.estado] || d.estado : "No aplica a este nivel") + "</td><td>" + esc(d.responsable || "—") + "</td><td>" + (d.fecha_compromiso ? App.fecha(d.fecha_compromiso) : "—") + "</td></tr>"; }).join("") + "</tbody></table>";
    var doc = fl.documentos || {};
    h += "<h2>4. Flota y documentos</h2><p>" + esc(fl.total) + " vehículos registrados" + (fl.por_estado ? " (" + Object.keys(fl.por_estado).map(function (k) { return fl.por_estado[k] + " " + k; }).join(", ") + ")" : "") + '.</p><table><thead><tr><th scope="col">Documento</th><th scope="col" class="num">Vencidos</th><th scope="col" class="num">Críticos</th><th scope="col" class="num">Próximos</th><th scope="col" class="num">Vigentes</th><th scope="col" class="num">Sin fecha</th></tr></thead><tbody>' +
      [["soat", "SOAT"], ["rtm", "Revisión técnico-mecánica"], ["poliza", "Póliza"], ["licencia", "Licencias de conducción"]].map(function (d) { var o = doc[d[0]] || {}; return "<tr><td>" + d[1] + '</td><td class="num">' + (o.vencido || 0) + '</td><td class="num">' + (o.critico || 0) + '</td><td class="num">' + (o.proximo || 0) + '</td><td class="num">' + (o.vigente || 0) + '</td><td class="num">' + (o.sin || 0) + "</td></tr>"; }).join("") + "</tbody></table>";
    h += "<h2>5. Indicadores</h2><p class=\"sec\">Periodo " + App.fecha(ind.desde) + " a " + App.fecha(ind.hasta) + ". K de TSV: " + App.fmtNum(ind.k, 0) + " km.</p>";
    h += ind.filas && ind.filas.length ? '<table><thead><tr><th scope="col">Indicador</th><th scope="col" class="num">Numerador</th><th scope="col" class="num">Denominador</th><th scope="col" class="num">Resultado</th><th scope="col">Meta</th></tr></thead><tbody>' + ind.filas.map(function (x) { return "<tr><td>" + esc(x.nombre) + '</td><td class="num">' + esc(x.numerador == null ? "—" : x.numerador) + '</td><td class="num">' + esc(x.denominador == null ? "—" : x.denominador) + '</td><td class="num">' + esc(x.resultado == null ? "Sin datos" : x.resultado + (x.unidad ? " " + x.unidad : "")) + "</td><td>" + esc(x.meta == null ? "—" : x.meta) + "</td></tr>"; }).join("") + "</tbody></table>" : '<p class="sec">No se pudieron calcular indicadores al generar el borrador.</p>';
    h += '<div class="firma-bloque"><p style="margin:0 0 2.2rem">Revisó y aprobó:</p><strong>Especialista SG-SST, PascalIA</strong><br>Licencia No. ____' + (inf.estado === "firmado" ? '<br><span class="sec">Firmado electrónicamente el ' + App.fechaHora(inf.firmado_en) + (firmante ? " por " + esc(firmante) : "") + '</span><br><span class="sec peq tab" style="word-break:break-all">SHA-256: ' + esc(inf.hash_sha256) + "</span>" : "") + "</div></article>";
    return h;
  }

  async function lista(el) {
    var e = App.st.empresa, escribe = App.esLider();
    var rows = await App.q(App.sb.from("sgsst_informes").select("*").eq("empresa_id", e.id).neq("tipo", "psicosocial").order("id", { ascending: false }).limit(200)) || [];
    var h = '<div class="cab"><div><h1>Informes del PESV</h1><p>Informes del PESV para revisión y firma del especialista SG-SST.</p></div><div class="acciones">' + (escribe ? '<button class="btn btn-primario" type="button" id="b-gen">' + App.icono("plus") + " Generar borrador de diagnóstico</button>" : "") + "</div></div>";
    if (!rows.length) h += '<div class="panel">' + App.vacio("Aún no hay informes", escribe ? "Genera el borrador de diagnóstico con los datos actuales de tu empresa. Después lo envías a firma del especialista." : "Cuando el líder del PESV genere un informe aparecerá aquí.") + "</div>";
    else h += '<div class="panel sin-pad"><div class="tabla-wrap"><table><thead><tr><th scope="col">Informe</th><th scope="col">Periodo</th><th scope="col">Estado</th><th scope="col">Firmado</th><th scope="col"><span class="solo-lectores">Abrir</span></th></tr></thead><tbody>' + rows.map(function (r) { return "<tr><td><strong>" + esc(TIPOS[r.tipo] || r.tipo) + "</strong></td><td>" + esc(r.periodo || "—") + "</td><td>" + chipEst(r.estado) + "</td><td>" + (r.firmado_en ? App.fechaHora(r.firmado_en) : "—") + '</td><td><a class="btn btn-peq" href="#/informes/' + esc(r.id) + '">Abrir</a></td></tr>'; }).join("") + "</tbody></table></div></div>";
    el.innerHTML = h;
    var b = App.$("#b-gen", el);
    if (b) b.addEventListener("click", async function () {
      b.disabled = true; b.textContent = "Generando…";
      try { var c = await armarContenido(); var f = await App.q(App.sb.from("sgsst_informes").insert({ empresa_id: e.id, tipo: "pesv_diagnostico", periodo: App.hoy().slice(0, 4), estado: "borrador", contenido: c }).select().single()); App.toast("Borrador generado."); App.ir("#/informes/" + f.id); }
      catch (er) { App.toast(er.message, true); b.disabled = false; b.textContent = "Generar borrador de diagnóstico"; }
    });
  }

  async function detalle(el, id) {
    var sb = App.sb, inf = await App.q(sb.from("sgsst_informes").select("*").eq("id", id).eq("empresa_id", App.empresaId()).neq("tipo", "psicosocial").maybeSingle());
    if (!inf) { el.innerHTML = '<div class="panel">' + App.vacio("No encontramos este informe", "Puede que lo hayan eliminado o que no pertenezca a esta empresa.", '<a class="btn" href="#/informes">Volver a informes</a>') + "</div>"; return; }
    var esEsp = App.puedeFirmar(), lider = App.esLider(), firmante = null, integridad = "";
    if (inf.estado === "firmado") {
      try { var m = await sb.from("sgsst_miembros").select("nombre").eq("user_id", inf.firmado_por).limit(1); firmante = m.data && m.data[0] && m.data[0].nombre; } catch (_) {}
      var calc = await App.sha256(App.canonico(inf.contenido));
      integridad = calc === inf.hash_sha256 ? App.alerta("ok", "Integridad verificada", "El contenido coincide con la huella SHA-256 registrada al firmar.") : App.alerta("crit", "El contenido no coincide con la firma", "El informe cambió después de firmarse. No lo uses como soporte y avisa a PascalIA.");
    }
    var h = '<div class="cab no-imprimir"><div><p style="margin:0"><a href="#/informes">← Informes</a></p><h1>' + esc(TIPOS[inf.tipo] || inf.tipo) + " " + esc(inf.periodo || "") + '</h1><p>' + chipEst(inf.estado) + "</p></div><div class=\"acciones\"><button class=\"btn\" type=\"button\" id=\"b-imp\">" + App.icono("printer") + " Imprimir o guardar PDF</button>" +
      (lider && (inf.estado === "borrador" || inf.estado === "rechazado") ? '<button class="btn btn-primario" type="button" id="b-envia">Enviar a firma</button>' : "") +
      (esEsp && inf.estado === "listo_para_firma" ? '<button class="btn btn-primario" type="button" id="b-firma">Firmar</button><button class="btn" type="button" id="b-dev">Devolver con observaciones</button>' : "") + "</div></div>";
    if (inf.estado === "rechazado" && inf.observaciones_revision) h += '<div class="no-imprimir">' + App.alerta("crit", "El especialista devolvió el informe", inf.observaciones_revision) + "</div>";
    if (inf.estado === "listo_para_firma" && !esEsp) h += '<div class="no-imprimir">' + App.alerta("info", "Esperando la firma del especialista SG-SST", "Te avisaremos aquí cuando lo firme o lo devuelva con observaciones.") + "</div>";
    h += '<div class="no-imprimir">' + integridad + "</div>" + docHtml(inf, firmante);
    el.innerHTML = h;
    async function cambiar(campos, msg) { try { await App.q(sb.from("sgsst_informes").update(campos).eq("id", inf.id)); App.toast(msg); App.recargar(); } catch (er) { App.toast(er.message, true); } }
    App.$("#b-imp", el).addEventListener("click", function () { window.print(); });
    var be = App.$("#b-envia", el); if (be) be.addEventListener("click", function () { cambiar({ estado: "listo_para_firma", observaciones_revision: null }, "Enviado a firma."); });
    var bf = App.$("#b-firma", el);
    if (bf) bf.addEventListener("click", async function () {
      if (!await App.confirmar("¿Firmar este informe?", "Se calcula la huella SHA-256 del contenido y queda registrada con tu usuario y la fecha. Después el informe no se puede modificar.", "Firmar")) return;
      var hash = await App.sha256(App.canonico(inf.contenido)); cambiar({ estado: "firmado", firmado_por: App.st.user.id, firmado_en: new Date().toISOString(), hash_sha256: hash }, "Informe firmado.");
    });
    var bd = App.$("#b-dev", el);
    if (bd) bd.addEventListener("click", function () {
      App.modal({ titulo: "Devolver con observaciones", cuerpo: App.campo({ id: "obs", etq: "Observaciones para el líder del PESV", tipo: "textarea", req: true, ayuda: "Explica qué debe corregir para que puedas firmarlo." }), guardar: "Devolver",
        alGuardar: async function (f) { if (!App.validar(f)) return false; await App.q(sb.from("sgsst_informes").update({ estado: "rechazado", observaciones_revision: App.leer(f).obs }).eq("id", inf.id)); App.toast("Informe devuelto."); App.recargar(); } });
    });
  }

  App.registrar("informes", { titulo: "Informes", async render(el, args) { if (args[0]) return detalle(el, args[0]); return lista(el); } });
})();
