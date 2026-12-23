// Asistente de nivel del PESV y alta/edición de empresa. También sirve la demo sin sesión (#/demo-nivel).
(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var CAMPOS_TXT = [["razon_social", "Razón social", true], ["nit", "NIT", true], ["ciiu", "Actividad económica (CIIU)", false], ["direccion", "Dirección", false], ["telefono", "Teléfono", false], ["municipio", "Municipio", false], ["representante_legal", "Representante legal", false]];

  // Pinta el formulario y el resultado en vivo. opts: {demo, alGuardar(fila)}
  App.formEmpresa = function (el, e, opts) {
    opts = opts || {}; e = e || {}; // opts.parte: "datos" (lo común) o "pesv" (lo que define el nivel); sin parte, todo
    var conDatos = opts.parte !== "pesv", conNivel = opts.parte !== "datos";
    var ro = !opts.demo && !App.puedeEscribir();
    var h = '<form id="f-emp" novalidate><div class="' + (conNivel ? "dos-col" : "") + '"><div class="panel"><div class="form-rej">' +
      (conDatos ? CAMPOS_TXT : []).map(function (c) { return App.campo({ id: c[0], etq: c[1], valor: e[c[0]], req: c[2] && !opts.demo, dis: ro, ancho: c[0] === "razon_social" || c[0] === "direccion" || c[0] === "representante_legal" }); }).join("") +
      (!conNivel ? "" : '<fieldset class="ancho"><legend>Misionalidad</legend><div class="opciones-radio">' +
      [["1", "Misionalidad 1: el transporte es tu actividad principal", "Por ejemplo, una empresa de transporte de carga, de pasajeros o de mensajería."], ["2", "Misionalidad 2: tu actividad es otra", "Por ejemplo, una clínica, una constructora o un comercio que usa vehículos para operar."]].map(function (o) {
        return '<label class="opcion"><input type="radio" name="misionalidad" value="' + o[0] + '"' + (String(e.misionalidad) === o[0] ? " checked" : "") + (ro ? " disabled" : "") + "><div><strong>" + esc(o[1]) + "</strong><span>" + esc(o[2]) + "</span></div></label>";
      }).join("") + "</div></fieldset>" +
      App.campo({ id: "num_vehiculos", etq: "Número de vehículos", tipo: "number", valor: e.num_vehiculos == null ? "" : e.num_vehiculos, req: true, dis: ro, attrs: 'min="0" step="1" inputmode="numeric"', ayuda: "Cuenta todos: propios, arrendados, en leasing, en renting, de contratistas y de tus colaboradores que se usan para el trabajo." }) +
      App.campo({ id: "num_conductores", etq: "Número de conductores", tipo: "number", valor: e.num_conductores == null ? "" : e.num_conductores, req: true, dis: ro, attrs: 'min="0" step="1" inputmode="numeric"', ayuda: "Quienes conducen vehículos para la empresa, sean empleados, contratistas o colaboradores." })) +
      "</div></div>" +
      '<div class="sticky">' + (conNivel ? '<div class="nivel-res" id="nivel-res" aria-live="polite"></div>' : "") +
      '<div class="acciones" style="margin-top:1rem">' + (opts.demo ? '<p class="peq sec">Demostración: aquí no se guarda nada. <a href="#/">Volver al ingreso</a>.</p>' : ro ? '<p class="peq sec">Solo el líder puede editar estos datos.</p>' : '<button class="btn btn-primario" type="submit">' + (e.id ? "Guardar cambios" : "Crear empresa") + "</button>") + "</div></div></div></form>";
    el.innerHTML = h;
    var f = App.$("#f-emp", el);
    function pintar() {
      var d = App.leer(f), r = window.SGSSTNivel.detalle(d.misionalidad, d.num_vehiculos, d.num_conductores), box = App.$("#nivel-res", el);
      box.classList.toggle("no", !r.nivel);
      if (r.motivo === "datos") box.innerHTML = "<h3>Tu nivel aparecerá aquí</h3><p>Elige la misionalidad e indica cuántos vehículos y conductores tienes. Se calcula mientras escribes.</p>";
      else if (!r.nivel) box.innerHTML = "<h3>No obligado</h3><p>Con 10 vehículos o menos y menos de 2 conductores, la norma no te exige PESV. Puedes llevar el plan de forma voluntaria.</p><p>Res. 40595 de 2022, Tabla 1.</p>";
      else box.innerHTML = "<h3>Nivel " + esc(App.nombreNivel(r.nivel)) + "</h3><p><strong class=\"tab\">" + r.pasos + " de 24 pasos</strong> aplican para tu empresa.</p><p>Por vehículos: " + esc(App.nombreNivel(r.porVehiculos) === "No obligado" ? "no alcanza el mínimo" : App.nombreNivel(r.porVehiculos)) + ". Por conductores: " + esc(App.nombreNivel(r.porConductores) === "No obligado" ? "no alcanza el mínimo" : App.nombreNivel(r.porConductores)) + ". Se toma el más alto.</p><p>Res. 40595 de 2022, Tabla 1.</p>";
    }
    if (conNivel) { f.addEventListener("input", pintar); f.addEventListener("change", pintar); pintar(); }
    f.addEventListener("submit", async function (ev) {
      ev.preventDefault(); if (opts.demo || ro) return;
      var old = App.$(".err-form", f); if (old) old.remove();
      var d = App.leer(f);
      if (conNivel && !d.misionalidad) { var r1 = App.$('[name="misionalidad"]', f); r1.focus(); return App.errorForm(f, "Elige la misionalidad: 1 si el transporte es tu actividad principal, 2 si es otra."); }
      if (!App.validar(f)) return;
      if (conNivel) d.misionalidad = Number(d.misionalidad); var b = App.$('[type="submit"]', f); b.disabled = true;
      try {
        var q = e.id ? App.sb.from("sgsst_empresas").update(d).eq("id", e.id) : App.sb.from("sgsst_empresas").insert(d);
        var fila = await App.q(q.select().single());
        App.toast(e.id ? "Datos guardados." : "Empresa creada."); if (opts.alGuardar) opts.alGuardar(fila);
      } catch (er) { App.errorForm(f, er.message); }
      b.disabled = false;
    });
  };

  App.registrar("empresa-nueva", {
    titulo: "Empresa nueva",
    async render(el, args, o) {
      o = o || {}; var demo = !!o.demo;
      if (!demo && !App.st.admin) { el.innerHTML = '<div class="cab"><h1>Empresa nueva</h1></div><div class="panel">' + App.vacio("Solo administradores crean empresas", "Si necesitas registrar una empresa, escríbenos y la creamos contigo. Para editar los datos de tu empresa ve a Empresa y accesos.", '<a class="btn" href="#/empresa">Ir a Empresa y accesos</a>') + "</div>"; return; }
      el.innerHTML = '<div class="cab"><div><h1>' + (demo ? "Asistente de nivel del PESV" : "Empresa nueva") + "</h1><p>Cuéntanos cómo es tu operación y te decimos el nivel del PESV y cuántos de los 24 pasos te aplican" + (demo ? ". Es una demostración: no necesitas cuenta y no se guarda nada." : ".") + '</p></div></div><div id="asist"></div>';
      App.formEmpresa(App.$("#asist", el), null, { demo: demo, alGuardar: function (fila) { App.agregarEmpresa(fila); App.ir("#/inicio"); } });
    }
  });
})();
