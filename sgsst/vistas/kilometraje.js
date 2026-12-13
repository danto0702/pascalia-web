(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  function mes(p) { var m = /^(\d{4})-(\d{2})/.exec(p || ""); return m ? MESES[+m[2] - 1] + " de " + m[1] : "—"; }
  App.registrar("kilometraje", {
    titulo: "Kilometraje mensual",
    async render(el) {
      await App.crud(el, {
        tabla: "sgsst_kilometraje_mensual", titulo: "Kilometraje mensual", singular: "kilometraje", botonNuevo: "Registrar kilometraje", orden: ["periodo", false], borrar: true,
        descripcion: "Kilómetros recorridos por vehículo cada mes. Son el denominador de la tasa de siniestralidad (TSV): sin ellos no se calcula.",
        cargarCtx: async function () { return { veh: await App.mapaVehiculos() }; }, etqFila: function (r, c) { return (c.veh[r.vehiculo_id] || "vehículo") + " " + mes(r.periodo); }, buscar: ["periodo"],
        vacio: { titulo: "Aún no hay kilometraje registrado", texto: "Registra los kilómetros de cada vehículo por mes. Con eso se calcula la tasa de siniestralidad en Indicadores." },
        columnas: [{ t: "Mes", f: function (r) { return "<strong>" + esc(mes(r.periodo)) + "</strong>"; } }, { t: "Vehículo", f: function (r, c) { return esc(c.veh[r.vehiculo_id] || "—"); } }, { t: "Kilómetros", num: true, f: function (r) { return App.fmtNum(r.km, 0); } }],
        campos: [{ k: "vehiculo_id", etq: "Vehículo", tipo: "select", opcionesFn: App.opcionesVehiculos, req: true }, { k: "periodo", etq: "Mes", tipo: "month", req: true, entrada: function (v) { return v ? String(v).slice(0, 7) : ""; }, defecto: App.hoy().slice(0, 7) }, { k: "km", etq: "Kilómetros recorridos en el mes", tipo: "number", req: true, attrs: 'min="0" step="1"' }],
        normalizar: function (d) { if (d.periodo && d.periodo.length === 7) d.periodo += "-01"; return d; }
      });
    }
  });
})();
