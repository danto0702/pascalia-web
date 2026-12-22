(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  function hace(n) { var d = new Date(Date.now() - n * 864e5); return d.toLocaleDateString("en-CA", { timeZone: "America/Bogota" }); }
  function hh(h) { return h ? new Date(h).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Bogota" }) : ""; }
  var ALC = { negativa: ["c-ok", "Negativa", "check"], positiva: ["c-crit", "Positiva", "alert"], no_realizada: ["c-neutro", "No realizada", "ban"] };
  App.registrar("inspecciones", {
    titulo: "Inspecciones",
    async render(el) {
      var e = App.st.empresa, sb = App.sb, f = { desde: hace(30), hasta: App.hoy(), veh: "" };
      var ctx = await Promise.all([App.q(sb.from("sgsst_vehiculos").select("id,placa,tipo").eq("empresa_id", e.id).order("placa")), App.mapaColaboradores(), App.q(sb.from("sgsst_inspeccion_plantillas").select("*").or("empresa_id.eq." + e.id + ",empresa_id.is.null"))]);
      var veh = ctx[0] || [], mv = {}; veh.forEach(function (v) { mv[v.id] = v; }); var col = ctx[1], plantillas = ctx[2] || [];
      el.innerHTML = '<div class="cab"><div><h1>Inspecciones</h1><p>Historial de inspecciones preoperacionales. Abre una para ver los ítems en falla.</p></div></div><div class="panel sin-pad"><div class="herr">' +
        App.campo({ id: "desde", etq: "Desde", tipo: "date", valor: f.desde }) + App.campo({ id: "hasta", etq: "Hasta", tipo: "date", valor: f.hasta }) +
        App.campo({ id: "veh", etq: "Vehículo", tipo: "select", opciones: veh.map(function (v) { return [v.id, v.placa]; }), vacio: "Todos" }) + '</div><div id="res">' + App.skeleton(5) + "</div></div>";
      var res = App.$("#res", el);
      function leerFiltros() { f.desde = App.$("#c-desde", el).value; f.hasta = App.$("#c-hasta", el).value; f.veh = App.$("#c-veh", el).value; }
      async function cargar() {
        res.innerHTML = App.skeleton(5);
        try {
          var q = sb.from("sgsst_inspecciones").select("*").eq("empresa_id", e.id).order("fecha", { ascending: false }).order("hora", { ascending: false }).limit(500);
          if (f.desde) q = q.gte("fecha", f.desde); if (f.hasta) q = q.lte("fecha", f.hasta); if (f.veh) q = q.eq("vehiculo_id", f.veh);
          var rows = await App.q(q) || [];
          if (!rows.length) { res.innerHTML = App.vacio("No hay inspecciones en este rango", "Amplía las fechas o quita el filtro de vehículo. Los conductores las registran desde la app del conductor.", '<a class="btn" href="conductor/">Abrir app del conductor</a>'); return; }
          res.innerHTML = '<div class="tabla-wrap"><table><thead><tr><th scope="col">Fecha</th><th scope="col">Vehículo</th><th scope="col">Conductor</th><th scope="col" class="num">Km</th><th scope="col">Alcoholemia</th><th scope="col">Resultado</th><th scope="col"><span class="solo-lectores">Detalle</span></th></tr></thead><tbody>' +
            rows.map(function (r, i) {
              var fallas = Object.keys(r.respuestas || {}).filter(function (k) { return r.respuestas[k] === "falla"; }), a = ALC[r.alcoholemia];
              return "<tr><td>" + App.fecha(r.fecha) + '<span class="sec"> ' + esc(hh(r.hora)) + "</span></td><td><strong>" + esc((mv[r.vehiculo_id] || {}).placa || "—") + "</strong></td><td>" + esc(col[r.conductor_id] || "—") + '</td><td class="num">' + App.fmtNum(r.kilometraje, 0) + "</td><td>" + (a ? App.chip(a[0], a[1], a[2]) : "—") + "</td><td>" + (r.apto === false ? App.chip("c-crit", "No apto" + (fallas.length ? " · " + fallas.length + (fallas.length === 1 ? " falla" : " fallas") : ""), "lock") : fallas.length ? App.chip("c-prox", fallas.length + (fallas.length === 1 ? " falla" : " fallas") + " menores", "alert") : App.chip("c-ok", "Apto, sin fallas", "check")) + '</td><td><button class="btn btn-peq" type="button" data-i="' + i + '">Ver detalle</button></td></tr>';
            }).join("") + '</tbody></table></div><div class="pie-tabla tab">' + rows.length + (rows.length === 500 ? "+" : "") + " inspecciones</div>";
          App.$$("[data-i]", res).forEach(function (b) { b.addEventListener("click", function () { detalle(rows[Number(b.dataset.i)]); }); });
        } catch (er) { App.errorPanel(res, er, cargar); }
      }
      function detalle(r) {
        var v = mv[r.vehiculo_id] || {}, moto = /moto/i.test(v.tipo || ""), items = {};
        
        plantillas.filter(function (p) { return (p.tipo_vehiculo === "motocicleta") === moto; }).sort(function (a, b) { return (a.empresa_id ? 1 : 0) - (b.empresa_id ? 1 : 0); }).forEach(function (p) { (p.items || []).forEach(function (it) { items[it.codigo] = it; }); });
        var resp = r.respuestas || {}, fallas = Object.keys(resp).filter(function (k) { return resp[k] === "falla"; }), a = ALC[r.alcoholemia];
        var cuerpo = '<dl class="doc" style="display:grid;grid-template-columns:8rem 1fr;gap:.25rem 1rem;margin:0 0 1rem;font-size:var(--t1)"><dt class="sec">Vehículo</dt><dd style="margin:0">' + esc(v.placa || "—") + '</dd><dt class="sec">Conductor</dt><dd style="margin:0">' + esc(col[r.conductor_id] || "—") + '</dd><dt class="sec">Fecha</dt><dd style="margin:0">' + App.fecha(r.fecha) + " " + esc(hh(r.hora)) + '</dd><dt class="sec">Kilometraje</dt><dd style="margin:0" class="tab">' + App.fmtNum(r.kilometraje, 0) + '</dd><dt class="sec">Alcoholemia</dt><dd style="margin:0">' + (a ? App.chip(a[0], a[1], a[2]) : "—") + "</dd></dl>";
        cuerpo += "<h3>Ítems en falla</h3>" + (fallas.length ? '<ul class="lista">' + fallas.map(function (k) { var it = items[k] || {}; return "<li><span>" + esc(it.texto || k) + (it.grupo ? '<span class="sub">' + esc(it.grupo) + "</span>" : "") + "</span>" + (it.critico ? App.chip("c-crit", "Crítico", "alert") : App.chip("c-prox", "Falla", "alert")) + "</li>"; }).join("") + "</ul>" : '<p class="sec">Ningún ítem en falla.</p>');
        if (r.observaciones) cuerpo += '<h3 style="margin-top:1rem">Observaciones</h3><p>' + esc(r.observaciones) + "</p>";
        if (r.firma && /^data:image\//.test(r.firma)) cuerpo += '<h3 style="margin-top:1rem">Firma</h3><img src="' + esc(r.firma) + '" alt="Firma del conductor" style="max-width:100%;border:1px solid var(--linea);border-radius:10px;background:#fff">';
        App.modal({ titulo: "Inspección del " + App.fecha(r.fecha), cuerpo: cuerpo, guardar: false, cancelar: "Cerrar" });
      }
      ["desde", "hasta", "veh"].forEach(function (k) { App.$("#c-" + k, el).addEventListener("change", function () { leerFiltros(); cargar(); }); });
      cargar();
    }
  });
})();
