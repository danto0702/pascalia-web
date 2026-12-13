(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var NIVEL = { fatalidad: ["c-crit", "Fatalidad"], herido_grave: ["c-crit", "Herido grave"], herido_leve: ["c-prox", "Herido leve"], choque_simple: ["c-neutro", "Choque simple"] };
  var ESTADOS = [["sin_iniciar", "Sin iniciar"], ["en_curso", "En investigación"], ["cerrada", "Cerrada"]];
  // La fecha es timestamptz: se guarda al mediodía de Bogotá para que no cambie de día en ningún huso.
  function aFecha(v) { return v ? new Date(v).toLocaleDateString("en-CA", { timeZone: "America/Bogota" }) : ""; }
  App.registrar("siniestros", {
    titulo: "Siniestros",
    async render(el) {
      await App.crud(el, {
        tabla: "sgsst_siniestros", titulo: "Siniestros viales", singular: "siniestro", botonNuevo: "Registrar siniestro", orden: ["fecha", false], borrar: true,
        descripcion: "Registro e investigación de siniestros. Alimentan la tasa de siniestralidad (TSV) por nivel de pérdida.",
        cargarCtx: async function () { var r = await Promise.all([App.mapaVehiculos(), App.mapaColaboradores()]); return { veh: r[0], col: r[1] }; }, etqFila: function (r) { return "siniestro del " + aFecha(r.fecha); }, buscar: ["descripcion", "lugar", "tipo_evento"],
        vacio: { titulo: "Sin siniestros registrados", texto: "Si ocurre uno, regístralo el mismo día con el nivel de pérdida, vehículo, colaborador y lo que pasó. Si no ha ocurrido ninguno, no hay nada que hacer." },
        columnas: [
          { t: "Fecha", f: function (r) { return App.fecha(aFecha(r.fecha)); } }, { t: "Nivel de pérdida", f: function (r) { var g = NIVEL[r.nivel_perdida]; return g ? App.chip(g[0], g[1], "alert") : esc(r.nivel_perdida); } },
          { t: "Vehículo", f: function (r, c) { return esc(c.veh[r.vehiculo_id] || "—"); } }, { t: "Colaborador", f: function (r, c) { return esc(c.col[r.colaborador_id] || "—"); } },
          { t: "Evento", f: function (r) { return esc(r.tipo_evento || "—") + (r.en_mision ? '<br><span class="sec">En misión</span>' : "") + (r.laboral ? '<br><span class="sec">Laboral</span>' : ""); } },
          { t: "Investigación", f: function (r) { var e = ESTADOS.filter(function (x) { return x[0] === r.estado_investigacion; })[0]; return e ? App.chip(r.estado_investigacion === "cerrada" ? "c-ok" : "c-prox", e[1], r.estado_investigacion === "cerrada" ? "check" : "clock") : "—"; } }
        ],
        campos: [
          { k: "fecha", etq: "Fecha", tipo: "date", req: true, defecto: App.hoy(), entrada: aFecha }, { k: "nivel_perdida", etq: "Nivel de pérdida", tipo: "select", req: true, opciones: [["fatalidad", "Fatalidad"], ["herido_grave", "Herido grave"], ["herido_leve", "Herido leve"], ["choque_simple", "Choque simple (solo daños)"]] },
          { k: "vehiculo_id", etq: "Vehículo", tipo: "select", opcionesFn: App.opcionesVehiculos }, { k: "colaborador_id", etq: "Colaborador involucrado", tipo: "select", opcionesFn: App.opcionesColaboradores },
          { k: "tipo_evento", etq: "Tipo de evento", ayuda: "Por ejemplo: choque, atropello, volcamiento, caída de motocicleta." }, { k: "lugar", etq: "Lugar" },
          { k: "laboral", etq: "Es un accidente laboral", tipo: "checkbox" }, { k: "en_mision", etq: "Ocurrió en misión (en el desplazamiento de trabajo)", tipo: "checkbox" },
          { k: "descripcion", etq: "Qué pasó", tipo: "textarea", ancho: true, req: true }, { k: "causas_inmediatas", etq: "Causas inmediatas", tipo: "textarea", ancho: true }, { k: "causa_raiz", etq: "Causa raíz", tipo: "textarea", ancho: true },
          { k: "costos_directos", etq: "Costos directos (COP)", tipo: "number", attrs: 'min="0"' }, { k: "costos_indirectos", etq: "Costos indirectos (COP)", tipo: "number", attrs: 'min="0"' },
          { k: "leccion_aprendida", etq: "Lección aprendida", tipo: "textarea", ancho: true }, { k: "estado_investigacion", etq: "Estado de la investigación", tipo: "select", opciones: ESTADOS, vacio: "Sin definir" }
        ],
        normalizar: function (d) { if (d.fecha) d.fecha = d.fecha + "T12:00:00-05:00"; return d; }
      });
    }
  });
})();
