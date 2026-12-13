(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  App.registrar("plan-anual", {
    titulo: "Plan anual",
    async render(el) {
      var cat = await App.q(App.sb.from("sgsst_pasos_catalogo").select("numero,nombre").order("numero")), nom = {}; (cat || []).forEach(function (c) { nom[c.numero] = c.nombre; });
      await App.crud(el, {
        tabla: "sgsst_plan_actividades", titulo: "Plan anual de actividades", singular: "actividad", botonNuevo: "Agregar actividad", orden: ["programada_para", true], borrar: true,
        descripcion: "Actividades del año, asociadas a un paso del PESV. Alimentan los indicadores de cumplimiento del plan (CPlan) y de metas (CM).", buscar: ["actividad", "responsable"], etqFila: function (r) { return r.actividad; },
        vacio: { titulo: "Aún no hay actividades en el plan anual", texto: "Agrega las actividades del año: qué se hará, quién responde, cuándo, y márcala como meta si es una meta del plan." },
        columnas: [
          { t: "Año", num: true, f: function (r) { return r.anio; } }, { t: "Actividad", f: function (r) { return "<strong>" + esc(r.actividad) + "</strong>" + (r.paso ? '<br><span class="sec">Paso ' + r.paso + ": " + esc(nom[r.paso] || "") + "</span>" : ""); } },
          { t: "Responsable", f: function (r) { return esc(r.responsable || "—"); } }, { t: "Programada", f: function (r) { return App.fecha(r.programada_para); } },
          { t: "Estado", f: function (r) { return r.ejecutada_en ? App.chip("c-ok", "Ejecutada " + App.fecha(r.ejecutada_en), "check") : (App.dias(r.programada_para) != null && App.dias(r.programada_para) < 0 ? App.chip("c-crit", "Atrasada", "alert") : App.chip("c-info", "Pendiente", "clock")); } },
          { t: "Meta", f: function (r) { return r.meta ? (r.cumplida ? App.chip("c-ok", "Meta cumplida", "check") : App.chip("c-prox", "Meta sin cumplir", "clock")) : "—"; } }
        ],
        campos: [
          { k: "anio", etq: "Año", tipo: "number", req: true, defecto: new Date().getFullYear(), attrs: 'min="2000" max="2100" step="1"' }, { k: "paso", etq: "Paso del PESV", tipo: "select", opciones: (cat || []).map(function (c) { return [c.numero, c.numero + ". " + c.nombre]; }), vacio: "Ninguno en particular" },
          { k: "actividad", etq: "Actividad", tipo: "textarea", req: true, ancho: true }, { k: "responsable", etq: "Responsable" }, { k: "programada_para", etq: "Programada para", tipo: "date" },
          { k: "ejecutada_en", etq: "Ejecutada el", tipo: "date" }, { k: "meta", etq: "Es una meta del plan", tipo: "checkbox" }, { k: "cumplida", etq: "La meta se cumplió", tipo: "checkbox", ayuda: "Solo aplica si es una meta." }
        ],
        normalizar: function (d) { d.anio = Number(d.anio); if (d.paso != null) d.paso = Number(d.paso); return d; }
      });
    }
  });
})();
