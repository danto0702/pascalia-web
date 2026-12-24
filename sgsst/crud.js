// Tabla + formulario genéricos para las vistas de registros simples de la empresa activa.
(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  App.crud = async function (el, cfg) {
    var sb = App.sb, emp = App.empresaId(), escribe = cfg.escribe != null ? cfg.escribe : App.puedeEscribir();
    var fem = /(a|ción|dad)$/.test(cfg.singular.split(" ")[0]), rows = [], ctx = {}, filtro = "", extra = null;
    el.innerHTML = '<div class="cab"><div><h1>' + esc(cfg.titulo) + "</h1>" + (cfg.descripcion ? "<p>" + esc(cfg.descripcion) + "</p>" : "") + '</div><div class="acciones" id="acc-cab"></div></div><div id="cuerpo">' + App.skeleton(6) + "</div>";
    var cuerpo = App.$("#cuerpo", el), acc = App.$("#acc-cab", el);
    async function cargar() {
      var q = sb.from(cfg.tabla).select("*").eq("empresa_id", emp).limit(2000);
      if (cfg.orden) q = q.order(cfg.orden[0], { ascending: cfg.orden[1] !== false });
      var r = await Promise.all([App.q(q), cfg.cargarCtx ? cfg.cargarCtx() : {}]);
      rows = r[0] || []; ctx = r[1] || {};
    }
    function visibles() {
      var t = filtro.toLowerCase();
      return rows.filter(function (x) {
        if (extra && !extra(x)) return false;
        if (!t) return true;
        return (cfg.buscar || []).some(function (k) { return String(x[k] == null ? "" : x[k]).toLowerCase().indexOf(t) >= 0; });
      });
    }
    function pintar() {
      var v = visibles(), api = pintar.api;
      acc.innerHTML = (escribe ? (cfg.accionesCab || "") + '<button class="btn btn-primario" type="button" id="b-nuevo">' + App.icono("plus") + " " + esc(cfg.botonNuevo || "Agregar " + cfg.singular) + "</button>" : "");
      var h = (cfg.antes ? cfg.antes(rows, ctx, api) : "");
      if (!rows.length) {
        var vz = cfg.vacio || {}; h += '<div class="panel">' + App.vacio(vz.titulo || "Aún no hay registros", vz.texto || "Agrega el primero con el botón de arriba.", escribe ? '<button class="btn btn-primario" type="button" data-nuevo>' + App.icono("plus") + " " + esc(cfg.botonNuevo || "Agregar " + cfg.singular) + "</button>" + (cfg.vacioExtra || "") : "") + "</div>";
      } else {
        h += '<div class="panel sin-pad"><div class="herr">' + (cfg.buscar ? '<div class="buscar">' + App.icono("search") + '<label class="solo-lectores" for="busca">Buscar</label><input id="busca" type="search" placeholder="Buscar" value="' + esc(filtro) + '"></div>' : "") + (cfg.herramientas ? cfg.herramientas(ctx) : "") + '</div><div class="tabla-wrap"><table><thead><tr>' +
          cfg.columnas.map(function (c) { return "<th" + (c.num ? ' class="num"' : "") + ' scope="col">' + esc(c.t) + "</th>"; }).join("") + (escribe ? '<th scope="col"><span class="solo-lectores">Acciones</span></th>' : "") + "</tr></thead><tbody>" +
          (v.length ? v.map(function (r) { return "<tr>" + cfg.columnas.map(function (c) { return "<td" + (c.num ? ' class="num"' : "") + ">" + c.f(r, ctx) + "</td>"; }).join("") + (escribe ? '<td><div class="acciones" style="flex-wrap:nowrap"><button class="btn btn-lig btn-peq" type="button" data-ed="' + esc(r.id) + '" aria-label="Editar ' + esc(cfg.etqFila ? cfg.etqFila(r, ctx) : cfg.singular) + '">' + App.icono("pencil") + "</button>" + (cfg.acciones || []).map(function (a) { return '<button class="btn btn-lig btn-peq" type="button" data-ac="' + a.id + '" data-id="' + esc(r.id) + '" aria-label="' + esc(a.etq) + " " + esc(cfg.etqFila ? cfg.etqFila(r, ctx) : cfg.singular) + '" title="' + esc(a.etq) + '">' + App.icono(a.icono || "check") + "</button>"; }).join("") + (cfg.borrar && App.st.admin ? '<button class="btn btn-lig btn-peq btn-peligro" type="button" data-el="' + esc(r.id) + '" aria-label="Eliminar ' + esc(cfg.etqFila ? cfg.etqFila(r, ctx) : cfg.singular) + '">' + App.icono("trash") + "</button>" : "") + "</div></td>" : "") + "</tr>"; }).join("") : '<tr><td colspan="' + (cfg.columnas.length + 1) + '" class="sec">Ningún resultado con esos filtros. Cambia la búsqueda para ver más.</td></tr>') +
          '</tbody></table></div><div class="pie-tabla tab">' + v.length + " de " + rows.length + " registros</div></div>";
      }
      cuerpo.innerHTML = h;
      var b = App.$("#busca", cuerpo); if (b) { b.addEventListener("input", function () { filtro = b.value; var pos = b.selectionStart; pintar(); var nb = App.$("#busca", cuerpo); nb.focus(); nb.setSelectionRange(pos, pos); }); }
      App.$$("[data-ed]", cuerpo).forEach(function (x) { x.addEventListener("click", function () { abrir(rows.filter(function (r) { return String(r.id) === x.dataset.ed; })[0]); }); });
      App.$$("[data-el]", cuerpo).forEach(function (x) { x.addEventListener("click", function () { borrar(rows.filter(function (r) { return String(r.id) === x.dataset.el; })[0]); }); });
      App.$$("[data-ac]", cuerpo).forEach(function (x) { x.addEventListener("click", function () { var a = cfg.acciones.filter(function (z) { return z.id === x.dataset.ac; })[0]; a.fn(rows.filter(function (r) { return String(r.id) === x.dataset.id; })[0], pintar.api); }); });
      var n = App.$$("[data-nuevo]", cuerpo)[0]; if (n) n.addEventListener("click", function () { abrir(null); });
      var nb2 = App.$("#b-nuevo", acc); if (nb2) nb2.addEventListener("click", function () { abrir(null); });
      if (cfg.despues) cfg.despues(el, rows, ctx, pintar.api);
    }
    async function abrir(r) {
      var campos = [];
      for (var i = 0; i < cfg.campos.length; i++) { var c = Object.assign({}, cfg.campos[i]); if (c.opcionesFn) c.opciones = await c.opcionesFn(ctx); campos.push(c); }
      var cuerpoH = '<div class="form-rej">' + campos.map(function (c) { return App.campo({ id: c.k, etq: c.etq, tipo: c.tipo, valor: r ? (c.entrada ? c.entrada(r[c.k], r) : r[c.k]) : (c.defecto == null ? "" : c.defecto), opciones: c.opciones, req: c.req, ayuda: c.ayuda, ancho: c.ancho, attrs: c.attrs, vacio: c.vacio, sinVacio: c.sinVacio }); }).join("") + "</div>";
      App.modal({ titulo: (r ? "Editar " : fem ? "Nueva " : "Nuevo ") + cfg.singular, cuerpo: cuerpoH, alGuardar: async function (f) {
        var old = App.$(".err-form", f); if (old) old.remove(); if (!App.validar(f)) return false;
        var d = App.leer(f); if (cfg.normalizar) d = cfg.normalizar(d, r);
        if (cfg.validar) { var m = cfg.validar(d); if (m) { App.errorForm(f, m); return false; } }
        if (r) await App.q(sb.from(cfg.tabla).update(d).eq("id", r.id)); else { d.empresa_id = emp; await App.q(sb.from(cfg.tabla).insert(d)); }
        App.toast(r ? "Cambios guardados." : cfg.singular.charAt(0).toUpperCase() + cfg.singular.slice(1) + (fem ? " agregada." : " agregado.")); await recargar();
      } });
    }
    async function borrar(r) {
      if (!await App.confirmar("¿Eliminar " + cfg.singular + "?", "Esta acción no se puede deshacer.", "Eliminar")) return;
      try { await App.q(sb.from(cfg.tabla).delete().eq("id", r.id)); App.toast("Eliminado."); await recargar(); } catch (e) { App.toast(e.message, true); }
    }
    async function recargar() { try { await cargar(); pintar(); } catch (e) { App.errorPanel(cuerpo, e, recargar); } }
    pintar.api = { recargar: recargar, pintar: pintar, abrir: abrir, filas: function () { return rows; }, ctx: function () { return ctx; }, setFiltro: function (fn) { extra = fn; pintar(); } };
    try { await cargar(); pintar(); } catch (e) { App.errorPanel(cuerpo, e, function () { App.recargar(); }); }
    return pintar.api;
  };
  App.opcionesVehiculos = async function () {
    var v = await App.q(App.sb.from("sgsst_vehiculos").select("id,placa").eq("empresa_id", App.empresaId()).order("placa")); return (v || []).map(function (x) { return [x.id, x.placa]; });
  };
  App.opcionesColaboradores = async function () {
    var v = await App.q(App.sb.from("sgsst_colaboradores").select("id,nombre").eq("empresa_id", App.empresaId()).eq("activo", true).order("nombre")); return (v || []).map(function (x) { return [x.id, x.nombre]; });
  };
  App.opcionesConductores = async function () {
    var v = await App.q(App.sb.from("sgsst_colaboradores").select("id,nombre").eq("empresa_id", App.empresaId()).eq("es_conductor", true).order("nombre")); return (v || []).map(function (x) { return [x.id, x.nombre]; });
  };
  App.mapaVehiculos = async function () {
    var v = await App.q(App.sb.from("sgsst_vehiculos").select("id,placa").eq("empresa_id", App.empresaId())); var m = {}; (v || []).forEach(function (x) { m[x.id] = x.placa; }); return m;
  };
  App.mapaColaboradores = async function () {
    var v = await App.q(App.sb.from("sgsst_colaboradores").select("id,nombre").eq("empresa_id", App.empresaId())); var m = {}; (v || []).forEach(function (x) { m[x.id] = x.nombre; }); return m;
  };
})();
