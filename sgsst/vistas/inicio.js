// Portada: dos sistemas independientes y, aparte, lo que comparten (empresa, accesos y cuenta).
(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  function dato(etq, valor) { return "<div><dt>" + esc(etq) + "</dt><dd>" + valor + "</dd></div>"; }
  async function datosPesv(e) {
    var sb = App.sb, r = await Promise.all([App.cargarPasos(),
      App.q(sb.from("sgsst_v_vencimientos").select("semaforo").eq("empresa_id", e.id).in("semaforo", ["vencido", "critico"]).limit(1000)),
      App.q(sb.from("sgsst_vehiculos").select("id").eq("empresa_id", e.id).eq("estado", "operativo").limit(2000)),
      App.q(sb.from("sgsst_inspecciones").select("vehiculo_id").eq("empresa_id", e.id).eq("fecha", App.hoy()).limit(2000))]);
    var ap = r[0].filter(function (p) { return p.aplica; }), hechas = {}; (r[3] || []).forEach(function (i) { hechas[i.vehiculo_id] = 1; });
    var op = r[2] || [], n = op.filter(function (v) { return hechas[v.id]; }).length, v = (r[1] || []).length;
    return dato("Plan de 24 pasos", ap.length ? ap.filter(function (p) { return p.estado === "cumplido"; }).length + " de " + ap.length + " cumplidos" : "Sin nivel definido") +
      dato("Documentos vencidos o por vencer", v ? String(v) : "Ninguno") + dato("Inspecciones de hoy", op.length ? n + " de " + op.length + " vehículos" : "Sin vehículos operativos");
  }
  async function datosPsico(e) {
    var U = App.psicoUtil, apps = await App.psicoAplicaciones(), a = App.psicoActual(apps);
    if (!a) return dato("Aplicación de la batería", "Aún no hay ninguna") + dato("Participación", "—") + dato("Informes por firmar", "Ninguno");
    var r = await Promise.all([U.rpc("sgsst_psico_avance", { p_aplicacion: a.id }), App.q(App.sb.from("sgsst_informes").select("id").eq("empresa_id", e.id).eq("tipo", "psicosocial").eq("estado", "listo_para_firma"))]), n = (r[1] || []).length;
    return dato("Aplicación más reciente", esc(a.nombre) + " " + U.chip(U.EST_APL, a.estado)) + dato("Participación", r[0].total ? (r[0].completo || 0) + " de " + r[0].total + " completaron" : "Sin participantes") + dato("Informes por firmar", n ? String(n) : "Ninguno");
  }
  var TEXTO = { pesv: "Plan de 24 pasos, flota, inspecciones, siniestros e indicadores, según la Resolución 40595 de 2022.", psico: "Aplicación de la batería oficial por el profesional, resultados, informes y Comité de Convivencia, según la Resolución 2646 de 2008." };
  App.registrar("inicio", {
    titulo: "Inicio",
    async render(el) {
      var e = App.st.empresa, S = App.SISTEMAS, disp = App.sistemas();
      el.innerHTML = '<div class="cab"><div><h1>' + esc(e.razon_social) + '</h1><p>Elige el sistema en el que vas a trabajar.</p></div></div><div class="puertas">' + disp.map(function (k) {
        return '<section class="puerta" data-sis="' + k + '" aria-labelledby="pt-' + k + '"><header>' + App.icono(S[k].icono) + '<h2 id="pt-' + k + '">' + esc(S[k].largo) + "</h2><p>" + esc(TEXTO[k]) + '</p></header><dl id="pd-' + k + '">' + App.skeleton(3) + '</dl><a class="btn btn-entrar" href="#/' + k + '">Entrar a ' + esc(S[k].nombre.toLowerCase()) + "</a></section>";
      }).join("") + '</div><ul class="comunes"><li><a href="#/empresa">' + App.icono("building") + '<span><strong>Empresa y accesos</strong>Datos y personas que comparten los dos sistemas</span></a></li><li><a href="#/seguridad">' + App.icono("lock") + "<span><strong>Seguridad de la cuenta</strong>Verificación en dos pasos</span></a></li></ul>";
      // Cada sistema carga por su lado: si uno falla, el otro se puede usar.
      await Promise.all(disp.map(async function (k) {
        var h; try { h = await (k === "pesv" ? datosPesv : datosPsico)(e); } catch (er) { console.error(er); h = dato("Estado", "No pudimos cargarlo. Entra para verlo."); }
        var d = App.$("#pd-" + k, el); if (d) d.innerHTML = h;
      }));
    }
  });
})();
