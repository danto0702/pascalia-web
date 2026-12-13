(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var TRIM = [["T1", "1.º trimestre", "01-01", "03-31"], ["T2", "2.º trimestre", "04-01", "06-30"], ["T3", "3.º trimestre", "07-01", "09-30"], ["T4", "4.º trimestre", "10-01", "12-31"]];
  // Respuesta de sgsst_indicadores (jsonb) → filas con nombre, fórmula (Res. 40595 de 2022, Tabla 10) y meta.
  // Las metas las fija cada empresa en su plan; aquí no se inventan umbrales normativos.
  var META = "La define tu empresa en el plan anual";
  var NIV = { fatalidad: "fatalidades", herido_grave: "heridos graves", herido_leve: "heridos leves", choque_simple: "choques simples" };
  App.normalizarIndicadores = function (j) {
    if (typeof j === "string") { try { j = JSON.parse(j); } catch (_) { j = null; } }
    if (!j || typeof j !== "object") return [];
    var f = [];
    function ratio(nombre, formula, o, unidad, notaDen) { o = o || {}; f.push({ nombre: nombre, formula: formula, numerador: o.numerador, denominador: o.denominador, resultado: o.valor, unidad: unidad || "%", meta: META, nota: notaDen || "" }); }
    var t = j.tsv || {};
    Object.keys(NIV).forEach(function (k) { var x = t[k]; if (x) f.push({ nombre: "TSV: " + NIV[k], formula: "(Siniestros con " + NIV[k] + " × K) ÷ kilómetros recorridos", numerador: x.siniestros, denominador: x.km, resultado: x.valor, unidad: "por " + App.fmtNum(x.k, 0) + " km", meta: META }); });
    ratio("Cumplimiento de metas (CM)", "Metas cumplidas ÷ metas programadas × 100", j.cm);
    ratio("Cumplimiento del plan de trabajo (CPlan)", "Actividades ejecutadas ÷ actividades programadas × 100", j.cplan);
    ratio("Cumplimiento del plan de formación (CPF)", "Capacitaciones ejecutadas ÷ programadas × 100", j.cpf);
    ratio("Cobertura de capacitación", "Colaboradores activos con asistencia ÷ colaboradores activos × 100", j.cobertura);
    ratio("Cumplimiento de mantenimiento preventivo (CPMVH)", "Mantenimientos preventivos ejecutados ÷ programados × 100", j.cpmvh);
    var i = j.idp; if (i) ratio("Inspecciones diarias de vehículos (IDP)", "Inspecciones realizadas ÷ (vehículos operativos × días hábiles) × 100", i, "%", i.vehiculos_operativos != null ? i.vehiculos_operativos + " vehículos × " + i.dias_habiles + " días hábiles (lunes a viernes, sin descontar festivos)" : "");
    if (j.rsvi) f.push({ nombre: "Riesgos viales vigentes (RSVI)", formula: "Número de riesgos viales vigentes en la matriz", numerador: j.rsvi.riesgos_vigentes, denominador: null, resultado: j.rsvi.riesgos_vigentes, unidad: "", meta: META });
    if (j.grv) f.push({ nombre: "Riesgos viales críticos (GRV)", formula: "Riesgos críticos ÷ riesgos vigentes × 100", numerador: j.grv.riesgos_criticos, denominador: j.rsvi ? j.rsvi.riesgos_vigentes : null, resultado: j.grv.porcentaje, unidad: "%", meta: META });
    return f;
  };
  App.pedirIndicadores = async function (desde, hasta) { return App.normalizarIndicadores(await App.q(App.sb.rpc("sgsst_indicadores", { p_empresa: App.empresaId(), p_desde: desde, p_hasta: hasta }))); };
  function res(x) { return x == null || x === "" ? "Sin datos" : typeof x === "number" ? App.fmtNum(x, 2) : esc(x); }
  App.registrar("indicadores", {
    titulo: "Indicadores",
    async render(el) {
      var e = App.st.empresa, k = e.constante_k_tsv || 1000000, anio = new Date().getFullYear(), hoy = App.hoy();
      var d = { desde: anio + "-01-01", hasta: hoy };
      el.innerHTML = '<div class="cab"><div><h1>Indicadores</h1><p>Indicadores del PESV (Tabla 10) calculados con los datos que registras. Elige un periodo o un trimestre.</p></div></div>' +
        '<div class="panel" style="margin-bottom:1rem"><div class="form-rej" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));align-items:end">' + App.campo({ id: "ind-desde", etq: "Desde", tipo: "date", valor: d.desde }) + App.campo({ id: "ind-hasta", etq: "Hasta", tipo: "date", valor: d.hasta }) +
        App.campo({ id: "ind-anio", etq: "Año de los atajos", tipo: "number", valor: anio, attrs: 'min="2020" max="2100" step="1"' }) + '<div class="campo"><button class="btn btn-primario" type="button" id="b-calc">Calcular</button></div></div>' +
        '<div class="filtros" style="margin:1rem 0 0" role="group" aria-label="Atajos por trimestre">' + TRIM.map(function (t) { return '<button type="button" data-t="' + t[0] + '">' + t[1] + "</button>"; }).join("") + '<button type="button" data-t="AÑO">Año completo</button></div>' +
        '<p class="sec peq" style="margin:.75rem 0 0">Constante K de TSV configurada: <strong class="tab">' + App.fmtNum(k, 0) + "</strong> km. La tasa de siniestros se expresa por cada K kilómetros. " + (App.puedeEscribir() ? '<a href="#/configuracion">Cambiar</a>' : "") + '</p></div><div class="panel sin-pad" id="res-ind"></div>';
      var out = App.$("#res-ind", el);
      async function calcular() {
        d.desde = App.$("#c-ind-desde", el).value; d.hasta = App.$("#c-ind-hasta", el).value;
        if (!d.desde || !d.hasta || d.desde > d.hasta) { out.innerHTML = '<div style="padding:1rem">' + App.alerta("crit", "Revisa las fechas", "«Desde» debe ser igual o anterior a «Hasta».") + "</div>"; return; }
        out.innerHTML = '<div style="padding:1.1rem 1.25rem">' + App.skeleton(5) + "</div>";
        try {
          var l = await App.pedirIndicadores(d.desde, d.hasta);
          if (!l.length) { out.innerHTML = '<div style="padding:.5rem">' + App.vacio("Sin indicadores para este periodo", "Aún no hay datos registrados entre el " + App.fecha(d.desde) + " y el " + App.fecha(d.hasta) + ". Registra inspecciones, capacitaciones o siniestros y vuelve a calcular.") + "</div>"; return; }
          out.innerHTML = '<div class="tabla-wrap"><table><thead><tr><th scope="col">Indicador</th><th scope="col">Fórmula</th><th scope="col" class="num">Numerador</th><th scope="col" class="num">Denominador</th><th scope="col" class="num">Resultado</th><th scope="col">Meta</th></tr></thead><tbody>' +
            l.map(function (x) { return "<tr><td><strong>" + esc(x.nombre) + '</strong></td><td class="sec">' + esc(x.formula) + (x.nota ? "<br>Denominador: " + esc(x.nota) : "") + '</td><td class="num">' + res(x.numerador).replace("Sin datos", "—") + '</td><td class="num">' + res(x.denominador).replace("Sin datos", "—") + '</td><td class="num"><strong>' + res(x.resultado) + (typeof x.resultado === "number" && x.unidad ? " " + esc(x.unidad) : "") + '</strong></td><td class="sec">' + esc(x.meta == null ? "—" : x.meta) + "</td></tr>"; }).join("") + '</tbody></table></div><div class="pie-tabla">Sin datos significa que el denominador es cero: registra <a href="#/kilometraje">kilometraje mensual</a>, <a href="#/plan-anual">plan anual</a>, inspecciones o capacitaciones. Periodo: ' + App.fecha(d.desde) + " a " + App.fecha(d.hasta) + "</div>";
        } catch (er) { App.errorPanel(out, er, calcular); }
      }
      App.$("#b-calc", el).addEventListener("click", calcular);
      App.$$("[data-t]", el).forEach(function (b) { b.addEventListener("click", function () {
        var y = App.$("#c-ind-anio", el).value || anio, t = TRIM.filter(function (x) { return x[0] === b.dataset.t; })[0];
        App.$("#c-ind-desde", el).value = y + "-" + (t ? t[2] : "01-01"); App.$("#c-ind-hasta", el).value = y + "-" + (t ? t[3] : "12-31"); calcular();
      }); });
      calcular();
    }
  });
})();
