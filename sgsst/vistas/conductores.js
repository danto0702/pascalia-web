(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  App.registrar("conductores", {
    titulo: "Conductores",
    async render(el) {
      await App.crud(el, {
        tabla: "sgsst_colaboradores", titulo: "Conductores y colaboradores", singular: "colaborador", botonNuevo: "Agregar colaborador", orden: ["nombre"], borrar: false,
        descripcion: "Personas de la empresa, con la categoría y el vencimiento de la licencia de quienes conducen.",
        buscar: ["nombre", "documento", "cargo"], etqFila: function (r) { return r.nombre; },
        vacio: { titulo: "Aún no hay colaboradores", texto: "Registra a tus conductores con su licencia para que el sistema te avise antes de que venza." },
        columnas: [
          { t: "Nombre", f: function (r) { return "<strong>" + esc(r.nombre) + "</strong>"; } }, { t: "Documento", f: function (r) { return esc(r.documento || "—"); } }, { t: "Cargo", f: function (r) { return esc(r.cargo || "—"); } },
          { t: "Conductor", f: function (r) { return r.es_conductor ? "Sí" : "No"; } }, { t: "Licencia", f: function (r) { return esc(r.licencia_categoria || "—"); } },
          { t: "Vence", f: function (r) { return r.es_conductor ? App.chipFecha(r.licencia_vence) : "—"; } }, { t: "Estado", f: function (r) { return r.activo === false ? App.chip("c-neutro", "Inactivo", "ban") : App.chip("c-ok", "Activo", "check"); } }
        ],
        campos: [
          { k: "nombre", etq: "Nombre completo", req: true, ancho: true }, { k: "documento", etq: "Documento de identidad" }, { k: "cargo", etq: "Cargo" },
          { k: "es_conductor", etq: "Conduce vehículos para la empresa", tipo: "checkbox", defecto: true, ancho: true },
          { k: "licencia_categoria", etq: "Categoría de licencia", tipo: "select", opciones: ["A1", "A2", "B1", "B2", "B3", "C1", "C2", "C3"].map(function (x) { return [x, x]; }), vacio: "Sin licencia" }, { k: "licencia_vence", etq: "La licencia vence", tipo: "date" },
          { k: "activo", etq: "Activo", tipo: "checkbox", defecto: true }
        ]
      });
    }
  });
})();
