// Plan de intervención psicosocial: acciones con responsable y fecha, nacidas de los resultados por grupos,
// y su historial de seguimiento. No lleva datos de personas evaluadas.
(function () {
  "use strict";
  var App = window.App, esc = App.esc, U = App.psicoUtil;
  var ACCIONES = ["Revisar y redistribuir las cargas de trabajo", "Ajustar la programación de turnos y descansos", "Definir por escrito funciones, metas y a quién reporta cada cargo", "Capacitar a jefes en liderazgo y trato respetuoso", "Establecer reuniones periódicas de retroalimentación", "Crear espacios para que el equipo proponga mejoras", "Reconocer públicamente los logros del equipo", "Acordar horarios sin mensajes de trabajo fuera de la jornada", "Capacitar en manejo del estrés y pausas activas", "Divulgar los canales de apoyo psicológico de la EPS y la ARL", "Fortalecer la inducción y la formación para el cargo"];
  var DIRIGIDA = ["Toda la empresa", "Jefes y coordinadores", "Personal asistencial", "Personal administrativo", "Personal de apoyo"];
  function escribe() { return U.gestiona(); }
  function hoy() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }); }
  function atrasada(a) { return !a.cerrada_en && a.programada_para < hoy(); }
  App.psicoAcciones = async function () { return await App.q(App.sb.from("sgsst_psico_acciones").select("*").eq("empresa_id", App.empresaId()).order("programada_para").limit(2000)) || []; };
  App.psicoPlanResumen = function (l) { var c = l.filter(function (a) { return a.cerrada_en; }).length, v = l.filter(atrasada).length; return { total: l.length, cumplidas: c, atrasadas: v, abiertas: l.length - c }; };
  function estado(a) {
    if (a.cerrada_en) return App.chip("c-ok", "Cumplida", "check");
    if (atrasada(a)) return App.chip("c-crit", "Atrasada", "alert");
    return a.ultimo_seguimiento ? App.chip("c-info", "En marcha", "clock") : App.chip("c-prox", "Sin empezar", "clock");
  }
  // Dimensiones con mayor proporción de personas en riesgo alto o muy alto en la última aplicación cerrada.
  function prioritarios(rows) {
    return rows.filter(function (r) { return !r.suprimido && r.n && (r.tipo === "dimension" || r.cuestionario === "estres" && r.tipo === "total"); })
      .map(function (r) { return { nombre: r.cuestionario === "estres" ? "Síntomas de estrés" : r.nombre, malo: (r.alto || 0) + (r.muy_alto || 0), n: r.n }; })
      .filter(function (r) { return r.malo > 0; }).sort(function (x, y) { return y.malo / y.n - x.malo / x.n || y.malo - x.malo; }).slice(0, 5);
  }
  function lista(id, xs) { return '<datalist id="' + id + '">' + xs.map(function (x) { return '<option value="' + esc(x) + '"></option>'; }).join("") + "</datalist>"; }

  App.registrar("psico-plan", { titulo: "Plan de intervención", async render(el) {
    if (!App.puedeVerPsico()) { el.innerHTML = '<div class="panel">' + App.vacio("Esta sección no está disponible para tu rol", "La ven el líder, el gerente, el psicólogo y el auditor de la empresa.") + "</div>"; return; }
    var apps = await App.psicoAplicaciones(), cerrada = apps.filter(function (a) { return a.estado === "cerrada"; })[0];
    var r = await Promise.all([cerrada ? U.rpc("sgsst_psico_resultados_agregados", { p_aplicacion: cerrada.id, p_agrupar: "ninguno" }).catch(function () { return []; }) : [], App.q(App.sb.from("sgsst_psico_dimensiones").select("nombre,cuestionario,tipo")), App.q(App.sb.from("sgsst_colaboradores").select("nombre").eq("empresa_id", App.empresaId()).eq("activo", true).order("nombre").limit(2000))]);
    var prio = prioritarios(r[0] || []), vistos = {}, factores = (r[1] || []).filter(function (d) { return d.tipo === "dimension"; }).map(function (d) { return d.nombre; }).concat("Síntomas de estrés").filter(function (n) { return vistos[n] ? false : vistos[n] = true; });
    el.innerHTML = '<div id="pi-crud"></div>' + lista("dl-fac", factores) + lista("dl-acc", ACCIONES) + lista("dl-dir", DIRIGIDA) + lista("dl-res", (r[2] || []).map(function (x) { return x.nombre; }));
    var campos = [
      { k: "factor", etq: "Factor que se interviene", req: true, attrs: 'list="dl-fac" maxlength="200" autocomplete="off"', ayuda: "Elige uno de la batería o escribe otro." },
      { k: "dirigida_a", etq: "Dirigida a", req: true, defecto: "Toda la empresa", attrs: 'list="dl-dir" maxlength="200" autocomplete="off"', ayuda: "Un área o un grupo, nunca el nombre de una persona evaluada." },
      { k: "accion", etq: "Qué se va a hacer", req: true, ancho: true, attrs: 'list="dl-acc" minlength="5" maxlength="1000" autocomplete="off"', ayuda: "Elige una sugerencia o escribe la tuya." },
      { k: "responsable", etq: "Responsable", req: true, attrs: 'list="dl-res" minlength="3" maxlength="160" autocomplete="off"' },
      { k: "programada_para", etq: "Fecha límite", tipo: "date", req: true },
      { k: "indicador", etq: "Cómo se sabrá que funcionó", ancho: true, attrs: 'maxlength="300"', ayuda: "Por ejemplo: ningún turno con más de 12 horas en el mes." },
      { k: "aplicacion_id", etq: "Aplicación de la que sale", ayuda: "El informe de grupo de esa aplicación incluirá esta acción.", tipo: "select", opciones: apps.map(function (a) { return [a.id, a.nombre]; }), vacio: "Ninguna en particular", defecto: cerrada ? cerrada.id : "" }
    ];
    await App.crud(App.$("#pi-crud", el), {
      tabla: "sgsst_psico_acciones", titulo: "Plan de intervención", singular: "acción", botonNuevo: "Agregar acción", escribe: escribe(), orden: ["programada_para", true], borrar: true, campos: campos,
      descripcion: "Qué se hará con los resultados, quién responde y cómo va. Cada avance queda en el historial.", buscar: ["factor", "accion", "responsable", "dirigida_a"], etqFila: function (x) { return x.accion; },
      vacio: { titulo: "Aún no hay acciones", texto: "Agrega la primera: qué se hará, quién responde y para cuándo." },
      antes: function (rows) {
        var s = App.psicoPlanResumen(rows), h = "";
        if (rows.length) h += '<div class="stat-grid"><div class="stat"><b>' + s.total + '</b><span>Acciones</span></div><div class="stat"><b>' + (s.abiertas - s.atrasadas) + '</b><span>Al día</span></div><div class="stat"><b>' + s.atrasadas + '</b><span>Atrasadas</span></div><div class="stat"><b>' + s.cumplidas + "</b><span>Cumplidas</span></div></div>";
        if (prio.length) h += '<section class="panel" style="margin-bottom:1rem" aria-labelledby="h-pri"><h2 id="h-pri">Factores para atender primero</h2><p class="sec peq">Los de mayor proporción en riesgo alto o muy alto en «' + esc(cerrada.nombre) + '».</p><ul class="lista">' + prio.map(function (p, i) {
          var n = rows.filter(function (a) { return a.factor === p.nombre && a.aplicacion_id === cerrada.id; }).length;
          return "<li><div><strong>" + esc(p.nombre) + '</strong><span class="sub">' + p.malo + " de " + p.n + " personas en riesgo alto o muy alto" + (n ? " · " + n + (n === 1 ? " acción" : " acciones") : "") + "</span></div>" + (escribe() ? '<button class="btn btn-peq" type="button" data-pri="' + i + '" aria-label="' + (n ? "Agregar otra acción para " : "Crear acción para ") + esc(p.nombre) + '">' + (n ? "Agregar otra" : "Crear acción") + "</button>" : n ? "" : App.chip("c-prox", "Sin acción", "alert")) + "</li>"; }).join("") + "</ul></section>";
        else if (!cerrada) h += App.alerta("info", "Los factores prioritarios aparecen al cerrar una aplicación", "Mientras tanto puedes agregar acciones por tu cuenta.");
        return h;
      },
      columnas: [
        { t: "Acción", f: function (x) { return "<strong>" + esc(x.accion) + '</strong><div class="sec peq">' + esc(x.factor) + " · " + esc(x.dirigida_a) + "</div>"; } },
        { t: "Responsable", f: function (x) { return esc(x.responsable); } }, { t: "Fecha límite", f: function (x) { return App.fecha(x.programada_para); } },
        { t: "Estado", f: estado }, { t: "Avance", f: function (x) { return '<span class="tab">' + x.avance + "%</span>"; } },
        { t: "Seguimiento", f: function (x) { return '<button class="btn btn-peq" type="button" data-seg="' + esc(x.id) + '" aria-label="Seguimiento de ' + esc(x.accion) + '">' + (escribe() ? "Registrar" : "Ver") + "</button>"; } }
      ],
      normalizar: function (d) { if (!d.aplicacion_id) d.aplicacion_id = null; return d; },
      despues: function (raiz, rows, ctx, api) {
        App.$$("[data-pri]", raiz).forEach(function (b) { b.addEventListener("click", async function () { campos[0].defecto = prio[+b.dataset.pri].nombre; try { await api.abrir(null); } finally { campos[0].defecto = ""; } }); });
        App.$$("[data-seg]", raiz).forEach(function (b) { b.addEventListener("click", function () { seguimiento(rows.filter(function (x) { return x.id === b.dataset.seg; })[0], api).catch(function (e) { App.toast(e.message, true); }); }); });
      }
    });
  } });

  async function seguimiento(a, api) {
    var l = await App.q(App.sb.from("sgsst_psico_seguimientos").select("*").eq("accion_id", a.id).order("fecha", { ascending: false }).order("creado_en", { ascending: false })) || [];
    var h = '<p style="margin-top:0"><strong>' + esc(a.accion) + '</strong><br><span class="sec peq">' + esc(a.responsable) + " · hasta el " + App.fecha(a.programada_para) + (a.indicador ? " · " + esc(a.indicador) : "") + "</span></p>";
    if (escribe()) h += '<div class="form-rej">' + App.campo({ id: "fecha", etq: "Fecha", tipo: "date", req: true, valor: hoy(), attrs: 'max="' + hoy() + '"' }) +
      App.campo({ id: "avance", etq: "Avance", tipo: "select", req: true, sinVacio: true, valor: a.avance, opciones: [[0, "Sin avance"], [25, "25%: se empezó"], [50, "50%: va por la mitad"], [75, "75%: falta poco"], [100, "100%: cumplida"]] }) +
      App.campo({ id: "nota", etq: "Qué se hizo o qué falta", tipo: "textarea", req: true, ancho: true, attrs: 'minlength="5" maxlength="2000" rows="3"', ayuda: "No escribas nombres ni resultados de personas evaluadas." }) + "</div>";
    h += '<h3 style="margin:1rem 0 .4rem">Historial</h3>' + (l.length ? '<ul class="lista">' + l.map(function (s) { return "<li><div><strong>" + App.fecha(s.fecha) + " · " + s.avance + '%</strong><span class="sub">' + esc(s.nota) + (s.autor ? "<br>" + esc(s.autor) : "") + "</span></div></li>"; }).join("") + "</ul>" : '<p class="sec">Todavía no hay seguimientos.</p>');
    App.modal({ titulo: "Seguimiento", cuerpo: h, guardar: escribe() ? "Guardar seguimiento" : false, cancelar: escribe() ? "Cancelar" : "Cerrar", alGuardar: async function (f) {
      var old = App.$(".err-form", f); if (old) old.remove(); if (!App.validar(f)) return false; var d = App.leer(f);
      await App.q(App.sb.from("sgsst_psico_seguimientos").insert({ empresa_id: a.empresa_id, accion_id: a.id, fecha: d.fecha, avance: Number(d.avance), nota: d.nota }));
      App.toast(Number(d.avance) === 100 ? "Acción cumplida." : "Seguimiento guardado."); await api.recargar();
    } });
  }
})();
