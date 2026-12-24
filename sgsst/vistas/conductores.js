(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var todos = false; // el mismo directorio de personas sirve a los dos sistemas; aquí se ven los conductores
  function solo(r) { return todos || r.es_conductor; }
  function ops(s) { return s.split("|").map(function (x) { return [x, x]; }); }
  App.registrar("conductores", {
    titulo: "Conductores",
    async render(el) {
      todos = false;
      var api = await App.crud(el, {
        tabla: "sgsst_colaboradores", titulo: "Conductores", singular: "conductor", botonNuevo: "Agregar conductor", orden: ["nombre"], borrar: false,
        descripcion: "Quienes conducen para la empresa, con la categoría y el vencimiento de su licencia.",
        herramientas: function () { return '<label class="check"><input type="checkbox" id="ver-todos"' + (todos ? " checked" : "") + "> Mostrar también a quienes no conducen</label>"; },
        despues: function (e, rows, ctx, a) { var c = App.$("#ver-todos", e); if (c) c.addEventListener("change", function () { todos = c.checked; a.setFiltro(solo); App.$("#ver-todos", e).focus(); }); },
        buscar: ["nombre", "documento", "cargo"], etqFila: function (r) { return r.nombre; },
        vacio: { titulo: "Aún no hay conductores", texto: "Registra a tus conductores con su licencia para que el sistema te avise antes de que venza." },
        columnas: [
          { t: "Nombre", f: function (r) { return "<strong>" + esc(r.nombre) + "</strong>"; } }, { t: "Documento", f: function (r) { return esc(r.documento || "—"); } }, { t: "Cargo", f: function (r) { return esc(r.cargo || "—"); } },
          { t: "Conductor", f: function (r) { return r.es_conductor ? "Sí" : "No"; } }, { t: "Licencia", f: function (r) { return esc(r.licencia_categoria || "—"); } },
          { t: "Vence", f: function (r) { return r.es_conductor ? App.chipFecha(r.licencia_vence) : "—"; } }, { t: "Estado", f: function (r) { return r.activo === false ? App.chip("c-neutro", "Inactivo", "ban") : App.chip("c-ok", "Activo", "check"); } }
        ],
        campos: [
          { k: "nombre", etq: "Nombre completo", req: true, ancho: true }, { k: "documento", etq: "Documento de identidad" }, { k: "cargo", etq: "Cargo" },
          { k: "es_conductor", etq: "Conduce vehículos para la empresa", tipo: "checkbox", defecto: true, ancho: true },
          { k: "fecha_nacimiento", etq: "Fecha de nacimiento", tipo: "date" }, { k: "genero", etq: "Género", tipo: "select", opciones: ops("Femenino|Masculino|Otro|Prefiere no decirlo") },
          { k: "escolaridad", etq: "Escolaridad", tipo: "select", opciones: ops("Primaria|Bachillerato|Técnico|Tecnólogo|Profesional|Posgrado") }, { k: "tipo_vinculacion", etq: "Vinculación", tipo: "select", opciones: ops("Planta|Contrato a término fijo|Contrato a término indefinido|Prestación de servicios|Tercerizado|Aprendiz o practicante") },
          { k: "medio_transporte", etq: "Cómo llega al trabajo", tipo: "select", opciones: ops("Motocicleta|Automóvil|Bicicleta|A pie|Transporte público|Transporte de la empresa|Fluvial|Otro") }, { k: "licencia_numero", etq: "Número de licencia de conducción" },
          { k: "licencia_categoria", etq: "Categoría de licencia", tipo: "select", opciones: ["A1", "A2", "B1", "B2", "B3", "C1", "C2", "C3"].map(function (x) { return [x, x]; }), vacio: "Sin licencia" }, { k: "licencia_vence", etq: "La licencia vence", tipo: "date" },
          { k: "activo", etq: "Activo", tipo: "checkbox", defecto: true }
        ]
      });
      if (api) api.setFiltro(solo);
    }
  });
})();
