(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  App.registrar("plan", {
    titulo: "Plan PESV",
    async render(el) {
      var e = App.st.empresa, escribe = App.puedeEscribir(), items = await App.cargarPasos(), filtro = "todos";
      if (!e.nivel_pesv) { el.innerHTML = '<div class="cab"><h1>Plan PESV · 24 pasos</h1></div><div class="panel">' + App.vacio("Tu empresa aún no tiene nivel definido", "El nivel depende de la misionalidad, los vehículos y los conductores. Complétalos en Nivel y constante K y el plan se arma solo.", '<a class="btn btn-primario" href="#/configuracion">Definir el nivel</a>') + "</div>"; return; }
      if (!items.length) { el.innerHTML = '<div class="cab"><h1>Plan PESV · 24 pasos</h1></div><div class="panel">' + App.vacio("El catálogo de pasos está vacío", "No encontramos los 24 pasos en la base de datos. Avisa a PascalIA para cargarlos.") + "</div>"; return; }
      var aplic = items.filter(function (i) { return i.aplica; });
      function pintar() {
        var cuenta = { todos: items.length }; App.ESTADOS_PASO.forEach(function (x) { cuenta[x[0]] = items.filter(function (i) { return i.estado === x[0]; }).length; });
        var cumpl = aplic.filter(function (i) { return i.estado === "cumplido"; }).length;
        var h = '<div class="cab"><div><h1>Plan PESV · 24 pasos</h1><p>Nivel ' + esc(App.nombreNivel(e.nivel_pesv)) + ": aplican <span class=\"tab\">" + aplic.length + "</span> de 24 pasos (Res. 40595 de 2022, Tabla 1). Llevas <span class=\"tab\">" + cumpl + "</span> cumplidos.</p></div></div>" +
          '<div class="filtros" role="group" aria-label="Filtrar por estado">' + [["todos", "Todos"]].concat(App.ESTADOS_PASO).map(function (x) { return '<button type="button" data-f="' + x[0] + '" aria-pressed="' + (filtro === x[0]) + '">' + esc(x[1]) + ' <span class="tab">' + cuenta[x[0]] + "</span></button>"; }).join("") + "</div>";
        App.FASES.forEach(function (f) {
          var l = items.filter(function (i) { return i.fase === f[0] && (filtro === "todos" || i.estado === filtro); }), tot = items.filter(function (i) { return i.fase === f[0] && i.aplica; });
          if (!l.length) return;
          h += '<section class="fase" aria-labelledby="fase-' + f[0] + '"><h2 id="fase-' + f[0] + '">' + f[1] + " <small class=\"tab\">" + tot.filter(function (i) { return i.estado === "cumplido"; }).length + " de " + tot.length + " cumplidos</small></h2><div class=\"panel sin-pad\">" + l.map(fila).join("") + "</div></section>";
        });
        if (!/section/.test(h)) h += '<div class="panel">' + App.vacio("Ningún paso con ese estado", "Cambia el filtro para ver los demás pasos.") + "</div>";
        el.innerHTML = h;
        App.$$("[data-f]", el).forEach(function (b) { b.addEventListener("click", function () { filtro = b.dataset.f; abiertos = {}; pintar(); App.$('[data-f="' + filtro + '"]', el).focus(); }); });
        App.$$("details.paso", el).forEach(function (d) { if (abiertos[d.dataset.n]) d.open = true; d.addEventListener("toggle", function () { abiertos[d.dataset.n] = d.open; }); });
        App.$$("form[data-paso]", el).forEach(function (f) { f.addEventListener("submit", guardar); var s = App.$("[name=estado]", f), j = App.$(".just", f); if (s) s.addEventListener("change", function () { j.hidden = s.value !== "no_aplica"; }); });
      }
      var abiertos = {};
      function fila(i) {
        var r = i.fila || {}, bloq = !i.aplica, dis = (bloq || !escribe) ? " disabled" : "";
        var just = bloq ? (r.justificacion_no_aplica || "No aplica para el nivel " + App.nombreNivel(e.nivel_pesv) + " según la Res. 40595 de 2022, Tabla 1.") : r.justificacion_no_aplica;
        return '<details class="paso' + (bloq ? " bloq" : "") + '" data-n="' + i.numero + '"><summary><span class="n">' + i.numero + '</span><span class="nombre">' + esc(i.nombre) + "</span>" + App.chipEstadoPaso(i.estado) + App.icono("chevron", "i-der") + "</summary>" +
          '<form class="paso-cuerpo" data-paso="' + i.numero + '" novalidate>' + (i.desc ? '<p class="desc">' + esc(i.desc) + "</p>" : "") +
          (bloq ? App.alerta("info", "Este paso no aplica a tu nivel", just) : "") +
          '<div class="form-rej">' + App.campo({ id: "estado-" + i.numero, etq: "Estado", tipo: "select", opciones: App.ESTADOS_PASO, valor: i.estado, sinVacio: true, nombre: 'estado', attrs: dis }) +
          App.campo({ id: "resp-" + i.numero, etq: "Responsable", valor: r.responsable, nombre: 'responsable', attrs: dis }) + App.campo({ id: "fecha-" + i.numero, etq: "Fecha compromiso", tipo: "date", valor: r.fecha_compromiso, nombre: 'fecha_compromiso', attrs: dis }) +
          '<div class="ancho">' + App.campo({ id: "notas-" + i.numero, etq: "Notas", tipo: "textarea", valor: r.notas, nombre: 'notas', attrs: dis }) + "</div>" +
          '<div class="ancho just"' + (i.estado === "no_aplica" && !bloq ? "" : " hidden") + ">" + App.campo({ id: "just-" + i.numero, etq: "Justificación de por qué no aplica", tipo: "textarea", valor: r.justificacion_no_aplica, ayuda: "Obligatoria si marcas el paso como «No aplica».", nombre: 'justificacion_no_aplica', attrs: dis }) + "</div></div>" +
          (bloq || !escribe ? "" : '<div><button class="btn btn-primario" type="submit">Guardar paso ' + i.numero + "</button></div>") + "</form></details>";
      }
      async function guardar(ev) {
        ev.preventDefault(); var f = ev.target, n = Number(f.dataset.paso), d = {}, b = App.$('[type="submit"]', f);
        var raw = {}; App.$$("[name]", f).forEach(function (x) { raw[x.name] = x.value.trim() || null; });
        if (raw.estado === "no_aplica" && !raw.justificacion_no_aplica) { var j = App.$('[name="justificacion_no_aplica"]', f); j.setAttribute("aria-invalid", "true"); j.focus(); return App.toast("Escribe la justificación para marcar el paso " + n + " como «No aplica».", true); }
        d = { empresa_id: e.id, paso: n, estado: raw.estado, responsable: raw.responsable, fecha_compromiso: raw.fecha_compromiso, notas: raw.notas, justificacion_no_aplica: raw.estado === "no_aplica" ? raw.justificacion_no_aplica : null };
        b.disabled = true;
        try {
          var fila = await App.q(App.sb.from("sgsst_pasos_empresa").upsert(d, { onConflict: "empresa_id,paso" }).select().single());
          var it = items.filter(function (x) { return x.numero === n; })[0]; it.fila = fila; it.estado = fila.estado; App.toast("Paso " + n + " guardado."); abiertos[n] = true; pintar();
        } catch (er) { App.toast(er.message, true); b.disabled = false; }
      }
      pintar();
    }
  });
})();
