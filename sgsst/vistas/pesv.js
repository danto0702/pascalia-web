(function () {
  "use strict";
  var App = window.App, esc = App.esc;
    App.registrar("pesv", {
    titulo: "Tablero",
    async render(el) {
      var e = App.st.empresa, sb = App.sb, hoy = App.hoy();
      var r = await Promise.all([
        App.cargarPasos(),
        App.q(sb.from("sgsst_v_vencimientos").select("*").eq("empresa_id", e.id).in("semaforo", ["vencido", "critico"]).order("fecha").limit(50)),
        App.q(sb.from("sgsst_vehiculos").select("id,placa,tipo,estado").eq("empresa_id", e.id).limit(2000)),
        App.q(sb.from("sgsst_novedades").select("*").eq("empresa_id", e.id).neq("estado", "cerrada").order("creado_en", { ascending: false }).limit(200)),
        App.q(sb.from("sgsst_inspecciones").select("vehiculo_id").eq("empresa_id", e.id).eq("fecha", hoy).limit(2000))
      ]);
      var pasos = r[0], venc = r[1] || [], veh = r[2] || [], nov = r[3] || [], insp = r[4] || [];
      var mapaVeh = {}; veh.forEach(function (v) { mapaVeh[v.id] = v; });
      var aplic = pasos.filter(function (p) { return p.aplica; }), cumpl = aplic.filter(function (p) { return p.estado === "cumplido"; }).length;
      var bloq = veh.filter(function (v) { return v.estado === "bloqueado"; });
      var hechas = {}; insp.forEach(function (i) { hechas[i.vehiculo_id] = 1; });
      var operativos = veh.filter(function (v) { return v.estado === "operativo"; }), sin = operativos.filter(function (v) { return !hechas[v.id]; });
      var h = '<div class="cab"><div><h1>Seguridad vial</h1><p>' + esc(e.razon_social) + " · " + (e.nivel_pesv ? "Nivel " + esc(App.nombreNivel(e.nivel_pesv)) : "Sin nivel definido") + "</p></div></div>";
      if (!e.nivel_pesv) h += App.alerta("info", "Define el nivel de tu PESV", "Con la misionalidad, los vehículos y los conductores calculamos cuántos pasos te aplican.", ' <a href="#/configuracion">Definir el nivel</a>');
      h += '<div class="rejilla"><div class="col">';
      h += '<section class="panel" aria-labelledby="t-v"><h2 id="t-v">Vencimientos que requieren acción</h2>' + (venc.length ? '<ul class="lista">' + venc.slice(0, 10).map(function (v) { var d = v.dias_restantes; return "<li><div><strong>" + esc(v.documento) + '</strong><span class="sub">' + esc(v.sujeto || "") + " · " + App.fecha(v.fecha) + (d != null ? " · " + (d < 0 ? "hace " + Math.abs(d) + " d" : "en " + d + " d") : "") + "</span></div>" + App.chipSem(v.semaforo) + "</li>"; }).join("") + "</ul>" + (venc.length > 10 ? '<p class="sec peq" style="margin:.5rem 0 0">Y ' + (venc.length - 10) + " más. Revísalos en Vehículos y Conductores.</p>" : "") : App.alerta("ok", "Todo al día", "No hay documentos vencidos ni críticos.")) + "</section>";
      h += '<section class="panel" aria-labelledby="t-b"><h2 id="t-b">Vehículos bloqueados y novedades</h2>';
      h += bloq.length ? '<h3 class="peq sec" style="margin:0 0 .25rem">Bloqueados</h3><ul class="lista">' + bloq.map(function (v) { return "<li><div><strong>" + esc(v.placa) + '</strong><span class="sub">' + esc(App.tipoVehiculo(v.tipo)) + "</span></div>" + App.chipEstadoVeh("bloqueado") + (App.puedeEscribir() ? ' <button class="btn btn-peq" type="button" data-desb="' + esc(v.id) + '">Desbloquear</button>' : "") + "</li>"; }).join("") + "</ul>" : '<p class="sec">Ningún vehículo bloqueado.</p>';
      h += '<h3 class="peq sec" style="margin:.75rem 0 .25rem">Novedades abiertas</h3>' + (nov.length ? '<ul class="lista">' + nov.slice(0, 6).map(function (n) { return "<li><div><strong>" + esc((mapaVeh[n.vehiculo_id] || {}).placa || "Vehículo") + '</strong><span class="sub">' + esc(n.descripcion || "") + "</span></div>" + App.chip(n.severidad === "critica" ? "c-crit" : "c-prox", (n.severidad === "critica" ? "Crítica" : "Menor") + (n.estado === "en_gestion" ? " · en gestión" : ""), "alert") + (App.puedeEscribir() ? ' <button class="btn btn-peq" type="button" data-cerrar="' + esc(n.id) + '">Cerrar</button>' : "") + "</li>"; }).join("") + "</ul>" : '<p class="sec">No hay novedades abiertas.</p>');
      h += "</section>";
      h += '</div><div class="col">';
      h += '<section class="panel" aria-labelledby="t-i"><h2 id="t-i">Inspecciones de hoy</h2>';
      if (!operativos.length) h += App.vacio("Aún no hay vehículos operativos", "Registra tu flota para controlar las inspecciones diarias.", '<a class="btn btn-primario" href="#/vehiculos">Ir a Vehículos</a>');
      else if (!sin.length) h += App.alerta("ok", "Todos inspeccionados", operativos.length === 1 ? "El vehículo operativo ya tiene su inspección de hoy." : "Los " + operativos.length + " vehículos operativos ya tienen su inspección de hoy.");
      else h += '<p class="sec">' + (sin.length === 1 ? "Falta" : "Faltan") + ' <strong class="tab">' + sin.length + "</strong> de <strong class=\"tab\">" + operativos.length + '</strong> ' + (operativos.length === 1 ? "vehículo operativo" : "vehículos operativos") + ' por inspeccionar hoy.</p><ul class="lista">' + sin.slice(0, 12).map(function (v) { return "<li><div><strong>" + esc(v.placa) + '</strong><span class="sub">' + esc(App.tipoVehiculo(v.tipo)) + "</span></div>" + App.chip("c-prox", "Sin inspección", "clock") + "</li>"; }).join("") + '</ul><p style="margin:.75rem 0 0"><a href="#/inspecciones">Ver historial de inspecciones</a></p>';
      h += "</section>";
      h += '<section class="panel" aria-labelledby="t-av"><h2 id="t-av">Avance del PESV</h2>';
      if (!aplic.length) h += App.vacio("Todavía no hay pasos aplicables", "Cuando tu empresa tenga nivel definido verás aquí el avance por fase.");
      else {
        h += '<p class="sec" style="margin-bottom:.9rem">Has cumplido <strong class="tab">' + cumpl + "</strong> de <strong class=\"tab\">" + aplic.length + '</strong> pasos aplicables.</p>' + App.barra(cumpl, aplic.length, "Avance total del PESV") + '<ul class="avance-lista" style="margin-top:1.1rem">';
        App.FASES.forEach(function (f) { var t = aplic.filter(function (p) { return p.fase === f[0]; }), c = t.filter(function (p) { return p.estado === "cumplido"; }).length; if (!t.length) return; h += '<li><div class="fila"><span>' + f[1] + '</span><span class="tab sec">' + c + " de " + t.length + "</span></div>" + App.barra(c, t.length, "Avance de la fase " + f[1]) + "</li>"; });
        h += '</ul><p style="margin:1rem 0 0"><a href="#/plan">Ver el plan paso a paso</a></p>';
      }
      h += "</section>";
      h += "</div></div>";
      el.innerHTML = h;
      var sb2 = App.sb;
      async function desbloquear(id) { await App.q(sb2.from("sgsst_vehiculos").update({ estado: "operativo" }).eq("id", id).eq("empresa_id", e.id)); }
      App.$$("[data-desb]", el).forEach(function (b) { b.addEventListener("click", async function () {
        var v = mapaVeh[b.dataset.desb]; var abiertas = nov.filter(function (n) { return n.vehiculo_id === v.id; }).length;
        if (!await App.confirmar("¿Desbloquear " + v.placa + "?", (abiertas ? "Tiene " + abiertas + " novedad(es) abierta(s) que seguirán abiertas. " : "") + "El vehículo queda operativo y puede salir a ruta.", "Desbloquear")) return;
        try { await desbloquear(v.id); App.toast("Vehículo desbloqueado."); App.recargar(); } catch (er) { App.toast(er.message, true); }
      }); });
      App.$$("[data-cerrar]", el).forEach(function (b) { b.addEventListener("click", function () {
        var n = nov.filter(function (x) { return String(x.id) === b.dataset.cerrar; })[0], v = mapaVeh[n.vehiculo_id], bloqueado = v && v.estado === "bloqueado";
        var otras = nov.filter(function (x) { return x.vehiculo_id === n.vehiculo_id && x.id !== n.id; }).length;
        App.modal({ titulo: "Cerrar novedad", guardar: "Cerrar novedad", cuerpo: "<p>" + esc(n.descripcion) + "</p>" + (bloqueado ? App.campo({ id: "desbloquear", etq: "Desbloquear " + v.placa + " (queda operativo)", tipo: "checkbox", valor: otras === 0, ayuda: otras ? "Hay " + otras + " novedad(es) más abierta(s) para este vehículo; revísalas antes de desbloquear." : "Marca solo si ya se reparó la falla." }) : ""),
          alGuardar: async function (f) {
            await App.q(sb2.from("sgsst_novedades").update({ estado: "cerrada" }).eq("id", n.id).eq("empresa_id", e.id));
            var d = App.leer(f); if (bloqueado && d.desbloquear) await desbloquear(v.id);
            App.toast("Novedad cerrada" + (bloqueado && d.desbloquear ? " y vehículo desbloqueado." : ".")); App.recargar();
          } });
      }); });
    }
  });
})();
