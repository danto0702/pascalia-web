(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var EXPO = [[3, "Frecuente: más de 6 h/día"], [2, "Ocasional: de 3 a 6 h/día"], [1, "Esporádica: menos de 3 h/día"]];
  var PROB = [[3, "Muy probable"], [2, "Poco probable"], [1, "No es probable"]];
  var ACTORES = ["Conductor", "Pasajero", "Peatón", "Ciclista", "Motociclista", "Otro actor vial"];
  function nivel(e, p) { var v = e * p; return v >= 6 ? ["Crítico", "c-crit", "alert"] : v >= 3 ? ["Moderado", "c-prox", "clock"] : ["Bajo", "c-ok", "check"]; }
  App.registrar("riesgos", {
    titulo: "Riesgos viales",
    async render(el) {
      var sel = null;
      await App.crud(el, {
        tabla: "sgsst_riesgos_viales", titulo: "Riesgos viales", singular: "riesgo", botonNuevo: "Agregar riesgo", orden: ["proceso"], borrar: true,
        descripcion: "Matriz de valoración: exposición × probabilidad. Crítico 6 a 9, moderado 3 a 4, bajo 1 a 2 (Tablas 3 y 4).", buscar: ["proceso", "actor_vial", "peligro"], etqFila: function (r) { return r.peligro; },
        vacio: { titulo: "Aún no hay riesgos valorados", texto: "Agrega el primero: el proceso, quién está expuesto, el peligro, cuánto tiempo se expone y qué tan probable es que ocurra." },
        antes: function (rows) {
          var cnt = {}; rows.forEach(function (r) { var k = r.exposicion + "-" + r.probabilidad; cnt[k] = (cnt[k] || 0) + 1; });
          var h = '<div class="panel" style="margin-bottom:1rem"><h2>Mapa de calor</h2><p class="sec peq">Pulsa una celda para filtrar la lista. Pulsa otra vez para quitar el filtro.</p><div class="mapa" role="group" aria-label="Mapa de calor exposición por probabilidad"><span></span>' +
            PROB.slice().reverse().map(function (p) { return '<span class="eje">' + esc(p[1]) + "</span>"; }).join("");
          EXPO.forEach(function (e) {
            h += '<span class="eje">' + esc(e[1]) + "</span>";
            [1, 2, 3].forEach(function (p) {
              var n = nivel(e[0], p), k = e[0] + "-" + p, c = cnt[k] || 0, bg = n[1] === "c-crit" ? "var(--crit-f)" : n[1] === "c-prox" ? "var(--prox-f)" : "var(--ok-f)", fg = n[1] === "c-crit" ? "var(--crit)" : n[1] === "c-prox" ? "var(--prox)" : "var(--ok)";
              h += '<button type="button" data-cel="' + k + '" aria-pressed="' + (sel === k) + '" style="background:' + bg + ";color:" + fg + '" aria-label="' + esc(e[1] + ", " + PROB.filter(function (x) { return x[0] === p; })[0][1] + ": " + c + " riesgos, nivel " + n[0]) + '"><b>' + c + "</b><span>" + n[0] + " · " + e[0] * p + "</span></button>";
            });
          });
          return h + "</div></div>";
        },
        despues: function (e, rows, ctx, api) { App.$$("[data-cel]", e).forEach(function (b) { b.addEventListener("click", function () { var k = b.dataset.cel; sel = sel === k ? null : k; api.setFiltro(sel ? function (r) { return r.exposicion + "-" + r.probabilidad === sel; } : null); }); }); },
        columnas: [
          { t: "Proceso", f: function (r) { return esc(r.proceso || "—"); } }, { t: "Actor vial", f: function (r) { return esc(r.actor_vial || "—"); } }, { t: "Peligro", f: function (r) { return "<strong>" + esc(r.peligro) + "</strong>"; } },
          { t: "Exp.", num: true, f: function (r) { return r.exposicion; } }, { t: "Prob.", num: true, f: function (r) { return r.probabilidad; } },
          { t: "Valoración", f: function (r) { var n = nivel(r.valoracion === "critico" ? 3 : r.valoracion === "moderado" ? 2 : r.valoracion === "bajo" ? 1 : r.exposicion, r.valoracion ? 1 : r.probabilidad); if (r.valoracion) n = r.valoracion === "critico" ? ["Crítico", "c-crit", "alert"] : r.valoracion === "moderado" ? ["Moderado", "c-prox", "clock"] : ["Bajo", "c-ok", "check"]; return App.chip(n[1], n[0] + " · " + (r.nivel || r.exposicion * r.probabilidad), n[2]); } }
        ],
        campos: [
          { k: "proceso", etq: "Proceso o actividad", req: true }, { k: "actor_vial", etq: "Actor vial", tipo: "select", req: true, opciones: ACTORES.map(function (a) { return [a, a]; }) },
          { k: "peligro", etq: "Peligro", tipo: "textarea", req: true, ancho: true, ayuda: "Por ejemplo: conducción en horas pico, vías sin pavimentar, fatiga en turnos largos." },
          { k: "controles", etq: "Controles existentes", tipo: "textarea", ancho: true }, { k: "tratamiento", etq: "Tratamiento propuesto", tipo: "textarea", ancho: true },
          { k: "exposicion", etq: "Exposición", tipo: "select", req: true, opciones: EXPO }, { k: "probabilidad", etq: "Probabilidad", tipo: "select", req: true, opciones: PROB }
        ],
        normalizar: function (d) { d.exposicion = Number(d.exposicion); d.probabilidad = Number(d.probabilidad); return d; }
      });
    }
  });
})();
