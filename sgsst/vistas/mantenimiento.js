(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  App.registrar("mantenimiento", {
    titulo: "Mantenimiento",
    async render(el) {
      await App.crud(el, {
        tabla: "sgsst_mantenimientos", titulo: "Mantenimiento", singular: "mantenimiento", botonNuevo: "Registrar mantenimiento", orden: ["programado_para", false], borrar: true,
        descripcion: "Mantenimientos preventivos y correctivos de la flota: lo programado, lo ejecutado y su costo.",
        cargarCtx: async function () { return { veh: await App.mapaVehiculos() }; }, etqFila: function (r, c) { return "mantenimiento de " + (c.veh[r.vehiculo_id] || "vehículo"); },
        buscar: ["tipo", "descripcion", "proveedor"],
        vacio: { titulo: "Aún no hay mantenimientos registrados", texto: "Registra el primero. Así llevas la hoja de vida de cada vehículo y sabes cuándo toca el siguiente." },
        columnas: [
          { t: "Programado", f: function (r) { return App.fecha(r.programado_para); } }, { t: "Vehículo", f: function (r, c) { return "<strong>" + esc(c.veh[r.vehiculo_id] || "—") + "</strong>"; } },
          { t: "Tipo", f: function (r) { return r.tipo === "preventivo" ? "Preventivo" : "Correctivo"; } },
          { t: "Estado", f: function (r) { return r.ejecutado_en ? App.chip("c-ok", "Ejecutado " + App.fecha(r.ejecutado_en), "check") : (App.dias(r.programado_para) != null && App.dias(r.programado_para) < 0 ? App.chip("c-crit", "Atrasado", "alert") : App.chip("c-info", "Programado", "clock")); } },
          { t: "Descripción", f: function (r) { return esc(r.descripcion || "—"); } }, { t: "Km", num: true, f: function (r) { return App.fmtNum(r.kilometraje, 0); } },
          { t: "Costo", num: true, f: function (r) { return r.costo == null ? "—" : new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(r.costo); } }
        ],
        campos: [
          { k: "vehiculo_id", etq: "Vehículo", tipo: "select", opcionesFn: App.opcionesVehiculos, req: true }, { k: "tipo", etq: "Tipo", tipo: "select", opciones: [["preventivo", "Preventivo"], ["correctivo", "Correctivo"]], req: true },
          { k: "programado_para", etq: "Programado para", tipo: "date", ayuda: "Los preventivos programados alimentan el indicador CPMVH." }, { k: "ejecutado_en", etq: "Ejecutado el", tipo: "date", ayuda: "Déjalo vacío si aún no se hace." },
          { k: "descripcion", etq: "Qué se hace o se hizo", tipo: "textarea", ancho: true }, { k: "proveedor", etq: "Taller o proveedor" }, { k: "kilometraje", etq: "Kilometraje", tipo: "number", attrs: 'min="0" step="1"' },
          { k: "costo", etq: "Costo (COP)", tipo: "number", attrs: 'min="0"' }
        ],
        validar: function (d) { return !d.programado_para && !d.ejecutado_en ? "Indica la fecha programada o la fecha en que se ejecutó." : null; }
      });
    }
  });
})();
