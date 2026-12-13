(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  // Estado documental de la flota y licencias con el mismo semáforo de la interfaz.
  App.resumenDocumental = function (veh, cols) {
    var r = { soat: {}, rtm: {}, poliza: {}, licencia: {} };
    function suma(o, f) { var s = App.semDe(f); o[s] = (o[s] || 0) + 1; }
    veh.filter(function (v) { return v.estado !== "inactivo"; }).forEach(function (v) { suma(r.soat, v.soat_vence); suma(r.rtm, v.rtm_vence); suma(r.poliza, v.poliza_vence); });
    cols.filter(function (c) { return c.es_conductor && c.activo !== false; }).forEach(function (c) { suma(r.licencia, c.licencia_vence); });
    return r;
  };
  App.registrar("diagnostico", {
    titulo: "Diagnóstico",
    async render(el) {
      var e = App.st.empresa, sb = App.sb;
      var r = await Promise.all([App.cargarPasos(), App.q(sb.from("sgsst_vehiculos").select("*").eq("empresa_id", e.id).limit(2000)), App.q(sb.from("sgsst_colaboradores").select("*").eq("empresa_id", e.id).limit(2000))]);
      var pasos = r[0], doc = App.resumenDocumental(r[1] || [], r[2] || []), det = window.SGSSTNivel.detalle(e.misionalidad, e.num_vehiculos, e.num_conductores);
      var h = '<div class="cab"><div><h1>Diagnóstico</h1><p>Dónde está tu empresa frente a la Res. 40595 de 2022: nivel, brechas del plan y estado de los documentos.</p></div><div class="acciones"><a class="btn btn-primario" href="#/informes">' + App.icono("file") + " Generar informe de diagnóstico</a></div></div>";
      h += '<div class="rejilla"><section class="panel" aria-labelledby="d-n"><h2 id="d-n">Tu nivel</h2>';
      if (!e.nivel_pesv) h += App.vacio(det.motivo === "no_obligado" ? "No obligado" : "Nivel sin definir", det.motivo === "no_obligado" ? "Con 10 vehículos o menos y menos de 2 conductores no se exige PESV (Res. 40595 de 2022, Tabla 1)." : "Completa la misionalidad, los vehículos y los conductores de tu empresa.", '<a class="btn" href="#/configuracion">Ir a Configuración</a>');
      else h += "<p><strong>Nivel " + esc(App.nombreNivel(e.nivel_pesv)) + "</strong>. Aplican <span class=\"tab\">" + pasos.filter(function (p) { return p.aplica; }).length + "</span> de 24 pasos.</p><p class=\"sec\">Misionalidad " + esc(e.misionalidad) + ", <span class=\"tab\">" + esc(App.fmtNum(e.num_vehiculos, 0)) + "</span> vehículos y <span class=\"tab\">" + esc(App.fmtNum(e.num_conductores, 0)) + "</span> conductores. Res. 40595 de 2022, Tabla 1.</p>";
      h += "</section>";
      h += '<section class="panel" aria-labelledby="d-d"><h2 id="d-d">Documentos de la flota</h2><div class="tabla-wrap"><table><thead><tr><th scope="col">Documento</th><th scope="col" class="num">Vencidos</th><th scope="col" class="num">Críticos</th><th scope="col" class="num">Próximos</th><th scope="col" class="num">Vigentes</th><th scope="col" class="num">Sin fecha</th></tr></thead><tbody>' +
        [["soat", "SOAT"], ["rtm", "Revisión técnico-mecánica"], ["poliza", "Póliza"], ["licencia", "Licencias de conducción"]].map(function (d) { var o = doc[d[0]]; return "<tr><td>" + d[1] + '</td><td class="num">' + (o.vencido || 0) + '</td><td class="num">' + (o.critico || 0) + '</td><td class="num">' + (o.proximo || 0) + '</td><td class="num">' + (o.vigente || 0) + '</td><td class="num">' + (o.sin || 0) + "</td></tr>"; }).join("") + "</tbody></table></div></section>";
      var brechas = pasos.filter(function (p) { return p.aplica && p.estado !== "cumplido"; });
      h += '<section class="panel ancho" aria-labelledby="d-b"><h2 id="d-b">Brechas del plan</h2>';
      if (!e.nivel_pesv) h += '<p class="sec">Se mostrarán cuando tu empresa tenga nivel definido.</p>';
      else if (!brechas.length) h += App.alerta("ok", "Sin brechas", "Todos los pasos aplicables están cumplidos.");
      else h += '<p class="sec">Quedan <strong class="tab">' + brechas.length + "</strong> pasos por cumplir.</p>" + App.FASES.map(function (f) { var l = brechas.filter(function (p) { return p.fase === f[0]; }); return l.length ? '<h3 style="margin:.75rem 0 .25rem">' + f[1] + '</h3><ul class="lista">' + l.map(function (p) { return "<li><span><span class=\"tab sec\">" + p.numero + ".</span> " + esc(p.nombre) + "</span>" + App.chipEstadoPaso(p.estado) + "</li>"; }).join("") + "</ul>" : ""; }).join("") + '<p style="margin:.75rem 0 0"><a href="#/plan">Trabajar en el plan</a></p>';
      el.innerHTML = h + "</section></div>";
    }
  });
})();
