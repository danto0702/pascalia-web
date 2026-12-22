(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var ACTORES = ["Conductor", "Pasajero", "Peatón", "Ciclista", "Motociclista", "Todos los actores viales"];
  var MODALIDADES = [["presencial", "Presencial"], ["virtual", "Virtual"], ["mixta", "Mixta"]];

  function asistencia(cap, api) {
    var emp = App.empresaId(), sb = App.sb;
    Promise.all([App.q(sb.from("sgsst_colaboradores").select("id,nombre,cargo").eq("empresa_id", emp).eq("activo", true).order("nombre")), App.q(sb.from("sgsst_capacitacion_asistentes").select("*").eq("capacitacion_id", cap.id))]).then(function (r) {
      var cols = r[0] || [], ya = {}; (r[1] || []).forEach(function (a) { ya[a.colaborador_id] = a.asistio; });
      if (!cols.length) return App.toast("Primero registra colaboradores en Conductores.", true);
      var cuerpo = '<p class="sec">Marca quienes asistieron. Cuenta para el indicador de cobertura solo si la capacitación tiene fecha de ejecución.</p>' + (cap.ejecutada_en ? "" : App.alerta("prox", "Esta capacitación aún no tiene fecha de ejecución", "Edítala y pon la fecha en que se dictó para que cuente en la cobertura.")) +
        '<div class="acciones" style="margin-bottom:.5rem"><button class="btn btn-peq" type="button" id="b-todos">Marcar todos</button><button class="btn btn-peq" type="button" id="b-ninguno">Quitar todos</button></div><ul class="lista">' +
        cols.map(function (c) { return '<li><label class="check" style="flex:1"><input type="checkbox" name="a-' + esc(c.id) + '"' + (ya[c.id] ? " checked" : "") + "> <span>" + esc(c.nombre) + (c.cargo ? '<span class="sub">' + esc(c.cargo) + "</span>" : "") + "</span></label></li>"; }).join("") + "</ul>";
      App.modal({ titulo: "Asistencia: " + cap.tema, cuerpo: cuerpo, guardar: "Guardar asistencia",
        alAbrir: function (d) { App.$("#b-todos", d).onclick = function () { App.$$("input[type=checkbox]", d).forEach(function (x) { x.checked = true; }); }; App.$("#b-ninguno", d).onclick = function () { App.$$("input[type=checkbox]", d).forEach(function (x) { x.checked = false; }); }; },
        alGuardar: async function (f) {
          var filas = cols.map(function (c) { return { empresa_id: emp, capacitacion_id: cap.id, colaborador_id: c.id, asistio: App.$('[name="a-' + c.id + '"]', f).checked }; });
          await App.q(sb.from("sgsst_capacitacion_asistentes").upsert(filas, { onConflict: "capacitacion_id,colaborador_id" }));
          App.toast("Asistencia guardada."); api.recargar();
        } });
    }).catch(function (e) { App.toast(e.message, true); });
  }

  App.registrar("capacitacion", {
    titulo: "Capacitación",
    async render(el) {
      await App.crud(el, {
        tabla: "sgsst_capacitaciones", titulo: "Capacitación", singular: "capacitación", botonNuevo: "Registrar capacitación", orden: ["programada_para", false], borrar: true,
        descripcion: "Formación en seguridad vial: lo programado, lo ejecutado y quiénes asistieron.", etqFila: function (r) { return r.tema; }, buscar: ["tema", "responsable", "actor_vial"],
        cargarCtx: async function () { var a = await App.q(App.sb.from("sgsst_capacitacion_asistentes").select("capacitacion_id,asistio").eq("empresa_id", App.empresaId()).limit(10000)); var m = {}; (a || []).forEach(function (x) { m[x.capacitacion_id] = m[x.capacitacion_id] || [0, 0]; m[x.capacitacion_id][1]++; if (x.asistio) m[x.capacitacion_id][0]++; }); return { asist: m }; },
        vacio: { titulo: "Aún no hay capacitaciones", texto: "Registra la primera: tema, fecha programada y responsable. Luego marca la asistencia con el botón de la fila." },
        acciones: [{ id: "asis", etq: "Asistencia de", icono: "check", fn: asistencia }],
        columnas: [
          { t: "Programada", f: function (r) { return App.fecha(r.programada_para); } }, { t: "Tema", f: function (r) { return "<strong>" + esc(r.tema) + "</strong>" + (r.actor_vial ? '<br><span class="sec">' + esc(r.actor_vial) + "</span>" : ""); } },
          { t: "Estado", f: function (r) { return r.ejecutada_en ? App.chip("c-ok", "Ejecutada " + App.fecha(r.ejecutada_en), "check") : App.chip("c-info", "Programada", "clock"); } },
          { t: "Responsable", f: function (r) { return esc(r.responsable || "—"); } }, { t: "Horas", num: true, f: function (r) { return App.fmtNum(r.intensidad_horas); } },
          { t: "Asistieron", num: true, f: function (r, c) { var a = c.asist[r.id]; return a ? a[0] + " de " + a[1] : "—"; } }
        ],
        campos: [
          { k: "tema", etq: "Tema", req: true, ancho: true }, { k: "actor_vial", etq: "Dirigida a", tipo: "select", opciones: ACTORES.map(function (a) { return [a, a]; }) }, { k: "modalidad", etq: "Modalidad", tipo: "select", opciones: MODALIDADES },
          { k: "programada_para", etq: "Programada para", tipo: "date" }, { k: "ejecutada_en", etq: "Ejecutada el", tipo: "date", ayuda: "Déjala vacía si aún no se dicta." },
          { k: "intensidad_horas", etq: "Intensidad (horas)", tipo: "number", attrs: 'min="0" step="0.5"' }, { k: "responsable", etq: "Responsable o entidad" }
        ],
        validar: function (d) { return !d.programada_para && !d.ejecutada_en ? "Indica la fecha programada o la fecha de ejecución." : null; }
      });
    }
  });
})();
