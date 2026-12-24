(function () {
  "use strict";
  var App = window.App, esc = App.esc, $ = App.$, $$ = App.$$;
  function volver() { return '<a class="volver" href="#/plan">' + App.icono("chevron", "i-izq") + " Los 24 pasos</a>"; }
  function estadoDoc(p, x) {
    if (p.estado === "no_aplica") return "";
    var v = x.docs[p.numero], f = x.filas[p.numero];
    if (v) return "Documento v" + v[0].version; if (!f) return "Sin empezar";
    var n = p.falta.length; return n ? "Falta" + (n === 1 ? " 1 dato" : "n " + n + " datos") : "Listo para emitir";
  }

  // ---------- lista ----------
  async function lista(el) {
    var e = App.st.empresa, x = await App.cargarContextoPesv(), items = x.pasos, filtro = "todos"; App.vigenciaPasos(x);
    var aplic = items.filter(function (i) { return i.aplica; }); items.forEach(function (p) { p.falta = App.faltantesPaso(p.numero, x.D[p.numero] || {}, x); });
    var fi = App.faltantesImagen(x.imagen), conDoc = aplic.filter(function (p) { return x.docs[p.numero]; }).length;
    function pintar() {
      var cuenta = { todos: items.length }; App.ESTADOS_PASO.forEach(function (s) { cuenta[s[0]] = items.filter(function (i) { return i.estado === s[0]; }).length; });
      var h = '<div class="cab"><div><h1>Plan PESV · 24 pasos</h1><p>Nivel ' + esc(App.nombreNivel(e.nivel_pesv)) + ': aplican <span class="tab">' + aplic.length + '</span> pasos. Responde lo que pide cada uno y el sistema arma su documento. Llevas <span class="tab">' + conDoc + "</span> documentos emitidos.</p></div><div class=\"acciones\"><a class=\"btn\" href=\"#/imagen\">" + App.icono("settings") + ' Imagen corporativa</a><a class="btn btn-primario" href="#/plan/completo">' + App.icono("file") + " Plan completo</a></div></div>" +
        (fi.length ? App.alerta("prox", "Completa la imagen corporativa", "Los documentos salen con tu logotipo, encabezado y pie de página. Falta: " + fi.join(", ").toLowerCase() + ".", '<a class="btn btn-peq" href="#/imagen">Completar</a>') : "") +
        '<div class="filtros" role="group" aria-label="Filtrar por estado">' + [["todos", "Todos"]].concat(App.ESTADOS_PASO).map(function (s) { return '<button type="button" data-f="' + s[0] + '" aria-pressed="' + (filtro === s[0]) + '">' + esc(s[1]) + ' <span class="tab">' + cuenta[s[0]] + "</span></button>"; }).join("") + "</div>", hubo = false;
      App.FASES.forEach(function (f) {
        var l = items.filter(function (i) { return i.fase === f[0] && (filtro === "todos" || i.estado === filtro); }), tot = items.filter(function (i) { return i.fase === f[0] && i.aplica; }); if (!l.length) return; hubo = true;
        h += '<section class="fase" aria-labelledby="fase-' + f[0] + '"><h2 id="fase-' + f[0] + '">' + f[1] + ' <small class="tab">' + tot.filter(function (i) { return i.estado === "cumplido"; }).length + " de " + tot.length + ' cumplidos</small></h2><div class="panel sin-pad">' +
          l.map(function (i) { return '<a class="paso-fila" href="#/plan/' + i.numero + '"><span class="n">' + i.numero + '</span><span class="nombre">' + esc(i.nombre) + "<small>" + esc(i.aplica ? App.PASOS_DEF[i.numero].doc : "No aplica a tu nivel") + '</small></span><span class="doc-est">' + esc(estadoDoc(i, x)) + "</span>" + App.chipEstadoPaso(i.estado) + App.icono("chevron", "i-der") + "</a>"; }).join("") + "</div></section>";
      });
      if (!hubo) h += '<div class="panel">' + App.vacio("Ningún paso con ese estado", "Cambia el filtro para ver los demás pasos.") + "</div>";
      el.innerHTML = h; $$("[data-f]", el).forEach(function (b) { b.addEventListener("click", function () { filtro = b.dataset.f; pintar(); $('[data-f="' + filtro + '"]', el).focus(); }); });
    }
    pintar();
  }

  // ---------- cabecera de un paso ----------
  function cabPaso(p, tab) {
    var n = p.numero, ant = n > 1, sig = n < 24;
    return '<div class="cab"><div>' + volver() + "<h1>Paso " + n + ". " + esc(p.nombre) + "</h1><p>" + esc(App.PASOS_DEF[n].pide) + '</p></div><nav class="acciones" aria-label="Otros pasos">' + (ant ? '<a class="btn btn-peq" href="#/plan/' + (n - 1) + '">Paso ' + (n - 1) + "</a>" : "") + (sig ? '<a class="btn btn-peq" href="#/plan/' + (n + 1) + '">Paso ' + (n + 1) + "</a>" : "") + "</nav></div>" +
      '<nav class="tabs" aria-label="Partes del paso"><a href="#/plan/' + n + '"' + (tab === "datos" ? ' aria-current="page"' : "") + '>Datos que pide</a><a href="#/plan/' + n + '/documento"' + (tab === "doc" ? ' aria-current="page"' : "") + ">Documento</a></nav>";
  }

  App.panelNormas = function (n) {
    return '<details class="panel normas"><summary>Normas que rigen este paso</summary><p class="sec">Van en el documento, en la sección Marco normativo. Revisadas el ' + App.fecha(App.NORMAS_REVISADO) + '.</p><ul class="lista">' + App.normasPaso(n).map(function (y) { return "<li><span>" + esc(y[1]) + '<span class="sub">' + esc(y[2] + ". " + y[3]) + "</span></span></li>"; }).join("") + "</ul></details>";
  };

  // ---------- formulario ----------
  var SEG = 0, OTRA = "__otra";
  // Las opciones de la lista más las que escribió la empresa.
  function conPropias(f, v, x) { var l = App.opcionesPaso(f, x); return l.concat((v || []).filter(function (y) { return !l.some(function (o) { return o[0] === y; }); }).map(function (y) { return [y, y]; })); }
  function cajaOtra(f, id, oculta) { return '<div class="otra"' + (oculta ? " hidden" : "") + '><input type="text" maxlength="200" autocomplete="off" id="' + id + '-otra" data-otra="' + id + '" placeholder="' + (oculta ? "Escribe la respuesta" : "Escribe otra opción") + '" aria-label="' + esc((oculta ? "Otra respuesta: " : "Agregar otra opción: ") + f.e) + '"><button class="btn btn-peq" type="button" data-agrega="' + id + '">' + App.icono("plus") + (oculta ? " Usar" : " Agregar") + "</button></div>"; }
  function casilla(tipo, id, at, o, on) { return '<label class="check"><input type="' + tipo + '" name="' + id + '" value="' + esc(o[0]) + '" ' + at + (on ? " checked" : "") + "> <span>" + esc(o[1]) + "</span></label>"; }
  function control(f, v, at, x, dis, id) {
    var a = at + ' id="' + id + '"' + (dis ? " disabled" : "") + (f.a ? ' aria-describedby="' + id + '-a"' : "");
    if (f.t === "select") return "<select " + a + '><option value="">Selecciona…</option>' + conPropias(f, v ? [v] : [], x).map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === v ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + (f.cerrada ? "" : '<option value="' + OTRA + '">Otra respuesta…</option>') + "</select>" + (f.cerrada || dis ? "" : cajaOtra(f, id, true));
    if (f.t === "textarea") return '<textarea rows="3" ' + a + ">" + esc(v == null ? "" : v) + "</textarea>";
    var ti = f.t === "persona" || f.t === "text" ? "text" : f.t;
    return '<input type="' + ti + '" ' + a + (f.t === "persona" ? ' list="lista-personas" autocomplete="off"' : "") + (f.t === "number" ? ' step="any" inputmode="decimal"' + (f.min != null ? ' min="' + f.min + '"' : "") + (f.max != null ? ' max="' + f.max + '"' : "") : "") + ' value="' + esc(v == null ? "" : v) + '">';
  }
  function grupo(f, v, at, x, dis, id) { // sí/no y selección múltiple
    var multi = f.t === "multi";
    return '<fieldset class="opc' + (multi ? "" : " opc-sn") + '" id="' + id + '" tabindex="-1"' + (dis ? " disabled" : "") + "><legend>" + esc(f.e) + (f.r === false ? ' <span class="sec">(opcional)</span>' : "") + "</legend>" + (f.a ? '<span class="ayuda">' + esc(f.a) + "</span>" : "") + '<div class="opc-l">' + (multi ? conPropias(f, v, x) : App.opcionesPaso(f, x)).map(function (o) { return casilla(multi ? "checkbox" : "radio", id, at, o, multi ? (v || []).indexOf(o[0]) >= 0 : v === o[0]); }).join("") + "</div>" + (multi && !f.cerrada && !dis ? cajaOtra(f, id) : "") + '<span class="err-c"></span></fieldset>';
  }
  function campo(f, v, at, x, dis, id, nota) {
    if (f.t === "sino" || f.t === "multi") return grupo(f, v, at, x, dis, id);
    return '<div class="campo' + (f.t === "textarea" ? " ancho" : "") + '"><label for="' + id + '">' + esc(f.e) + (f.r === false ? ' <span class="sec">(opcional)</span>' : "") + "</label>" + control(f, v, at, x, dis, id) + (f.a ? '<span class="ayuda" id="' + id + '-a">' + esc(f.a) + "</span>" : "") + (nota ? '<span class="ayuda tomado">' + esc(nota) + "</span>" : "") + '<span class="err-c"></span></div>';
  }
  function tabla(f, d, x, dis) {
    var v = d[f.k], h = '<fieldset class="filas" id="p-' + f.k + '" tabindex="-1"><legend>' + esc(f.e) + (f.min > 1 ? ' <span class="sec">(mínimo ' + f.min + ")</span>" : f.r === false ? ' <span class="sec">(opcional)</span>' : "") + "</legend>" + (f.a ? '<span class="ayuda">' + esc(f.a) + "</span>" : "");
    function fila(titulo, i, r, quitar) { return '<div class="fila-t" role="group" aria-label="' + esc(titulo) + '"><div class="fila-c"><strong>' + esc(titulo) + "</strong>" + (quitar ? '<button class="btn btn-lig btn-peq" type="button" data-quitar="' + f.k + '" data-i="' + i + '" aria-label="Quitar ' + esc(titulo) + '">' + App.icono("x") + "</button>" : "") + '</div><div class="fila-g">' + f.c.map(function (c) { return campo(c, r[c.k], 'data-k="' + f.k + '" data-i="' + esc(i) + '" data-c="' + c.k + '"', x, dis, "p-" + f.k + "-" + String(i).replace(/\W/g, "_") + "-" + c.k); }).join("") + "</div></div>"; }
    if (f.fijas) return h + f.fijas(x).map(function (r) { var n = f.nota ? f.nota(x, r) : ""; return fila(r + (n ? " · " + n : ""), r, (v || {})[r] || {}, false); }).join("") + "</fieldset>";
    if (!v || !v.length) v = d[f.k] = dis ? [] : [{}]; // siempre hay un renglón listo para llenar
    return h + v.map(function (r, i) { return fila("Fila " + (i + 1), i, r || {}, !dis && v.length > 1); }).join("") + (dis ? "" : '<button class="btn btn-peq" type="button" data-mas="' + f.k + '"' + (f.max && v.length >= f.max ? " disabled" : "") + ">" + App.icono("plus") + " Agregar fila</button>") + "</fieldset>";
  }
  function limpio(n, d) { // sin renglones vacíos
    var o = Object.assign({}, d); App.camposPaso(n).forEach(function (f) { if (f.t === "tabla" && !f.fijas && Array.isArray(o[f.k])) { o[f.k] = App.filasPaso(f, o[f.k]); if (!o[f.k].length) delete o[f.k]; } }); return o;
  }

  async function datos(el, n) {
    var x = await App.cargarContextoPesv(), p = x.pasos.filter(function (i) { return i.numero === n; })[0], def = App.PASOS_DEF[n], e = App.st.empresa, escribe = App.puedeEscribir();
    if (!p.aplica) { el.innerHTML = cabPaso(p, "datos") + App.alerta("info", "Este paso no aplica a tu nivel", (p.fila && p.fila.justificacion_no_aplica) || "No aplica al nivel " + App.nombreNivel(e.nivel_pesv) + "."); return; }
    var fila = x.filas[n], d = JSON.parse(JSON.stringify(x.D[n] || {})), puso = escribe ? App.sugerirPaso(n, d, x) : [], sucio = false, propuso = false, guardando = null, dis = !escribe, ser = ++SEG;
    x.D[n] = d; var gente = App.personasPesv(x), r = p.fila || {}, doc = x.docs[n];
    el.innerHTML = cabPaso(p, "datos") + '<datalist id="lista-personas">' + Object.keys(gente).map(function (g) { return '<option value="' + esc(g) + '">' + esc(gente[g].cargo) + "</option>"; }).join("") + "</datalist>" +
      '<div class="paso-pag"><form id="f-paso" novalidate>' + App.panelNormas(n) + (def.mod ? '<section class="panel" id="mods"></section>' : "") + def.s.map(function (s, i) { return '<section class="panel" data-s="' + i + '"></section>'; }).join("") +
      '<section class="panel" aria-labelledby="t-seg"><h2 id="t-seg">Seguimiento del paso</h2><div class="form-rej">' + App.campo({ id: "s-estado", etq: "Estado", tipo: "select", opciones: App.ESTADOS_PASO.filter(function (s) { return s[0] !== "cumplido" || doc || r.estado === "cumplido"; }), valor: p.estado, sinVacio: true, dis: dis, ayuda: doc ? "" : "Podrás marcarlo como cumplido cuando emitas el documento." }) + App.campo({ id: "s-codigo", etq: "Código del documento", valor: App.codigoPaso(n, d, x.imagen), dis: dis, attrs: 'maxlength="40"' }) + App.campo({ id: "s-responsable", etq: "Responsable del paso", valor: r.responsable, dis: dis, attrs: 'list="lista-personas" autocomplete="off"' }) + App.campo({ id: "s-fecha", etq: "Fecha compromiso", tipo: "date", valor: r.fecha_compromiso, dis: dis }) + App.campo({ id: "s-notas", etq: "Notas internas (no salen en el documento)", tipo: "textarea", valor: r.notas, ancho: true, dis: dis }) + '<div class="ancho" id="s-just"' + (p.estado === "no_aplica" ? "" : " hidden") + ">" + App.campo({ id: "s-justifica", etq: "Por qué no aplica", tipo: "textarea", valor: r.justificacion_no_aplica, dis: dis }) + "</div></div></section>" + (escribe ? '<div><button class="btn btn-primario" type="submit">Guardar paso ' + n + "</button></div>" : "") + "</form>" +
      '<aside class="paso-lado" aria-label="Avance del paso"><div class="panel"><div id="lado"></div>' + (escribe ? '<div class="lado-b"><button class="btn btn-primario" type="submit" form="f-paso" id="b-guardar">Guardar</button><a class="btn" href="#/plan/' + n + '/documento">Ver documento</a></div><p class="sec peq" id="est-g" role="status"></p>' : '<a class="btn" href="#/plan/' + n + '/documento">Ver documento</a>') + "</div></aside></div>";
    var f = $("#f-paso", el);
    function seccion(i) {
      var s = def.s[i], caja = $('[data-s="' + i + '"]', el), vis = s[2].filter(function (c) { return App.visiblePaso(c, d, x); });
      caja.hidden = !vis.length;
      caja.innerHTML = "<h2>" + esc(s[0]) + "</h2>" + (s[1] ? '<p class="sec">' + esc(s[1]) + "</p>" : "") + '<div class="form-rej">' + vis.map(function (c) { return c.t === "tabla" ? tabla(c, d, x, dis) : campo(c, d[c.k], 'data-k="' + c.k + '"', x, dis, "p-" + c.k, puso.indexOf(c.k) >= 0 ? "Tomado de lo que ya registraste. Revísalo." : ""); }).join("") + "</div>";
    }
    function lado() {
      App.vigenciaPasos(x); var l = App.faltantesPaso(n, d, x), ok = Math.max(0, l.total - l.length), im = App.faltantesImagen(x.imagen);
      $("#lado", el).innerHTML = "<h2>" + (l.length ? '<span class="tab">' + ok + "</span> de <span class=\"tab\">" + l.total + "</span> datos" : "Datos completos") + '</h2><div class="barra" role="progressbar" aria-label="Datos completos" aria-valuemin="0" aria-valuemax="' + l.total + '" aria-valuenow="' + ok + '"><span style="width:' + (l.total ? Math.round(ok / l.total * 100) : 100) + '%"></span></div>' +
        (l.length ? '<details class="faltan"' + (matchMedia("(min-width: 1100px)").matches ? " open" : "") + '><summary>Qué falta</summary><ul>' + l.slice(0, 60).map(function (y, i) { return "<li>" + (y.ir ? '<a href="#/' + y.ir + '">' + esc(y.e) + "</a>" : y.k ? '<button type="button" data-ir="' + i + '">' + esc(y.e) + "</button>" : esc(y.e)) + "</li>"; }).join("") + (l.length > 60 ? "<li>y " + (l.length - 60) + " más</li>" : "") + "</ul></details>" : '<p class="sec">Ya puedes revisar y emitir el documento.</p>') + (im.length ? '<p class="peq sec">Para emitir también falta la <a href="#/imagen">imagen corporativa</a>.</p>' : "");
      $$("[data-ir]", el).forEach(function (b) { b.addEventListener("click", function () { var y = l[b.dataset.ir], t = $("#" + CSS.escape("p-" + y.k + (y.i != null ? "-" + String(y.i).replace(/\W/g, "_") + "-" + y.c : "")), el); if (t) { t.scrollIntoView({ block: "center" }); t.focus({ preventScroll: true }); } }); });
      if (def.mod) $("#mods", el).innerHTML = '<h2>Datos que vienen de otros módulos</h2><p class="sec">No se piden dos veces: se toman de donde ya los registras.</p><ul class="lista">' + def.mod.map(function (m) { var q = m.falta(x); return '<li><span>' + esc(m.e) + (q ? '<span class="sub">' + esc(q) + "</span>" : "") + "</span>" + (q ? '<a class="btn btn-peq" href="#/' + m.ir + '">Completar</a>' : App.chip("c-ok", "Completo", "check")) + "</li>"; }).join("") + "</ul>";
    }
    function marcar(t) { // error del campo que se acaba de tocar
      var def1 = App.camposPaso(n).filter(function (c) { return c.k === t.dataset.k; })[0]; if (!def1) return; var c = t.dataset.c ? def1.c.filter(function (y) { return y.k === t.dataset.c; })[0] : def1;
      var v = t.dataset.c ? ((d[t.dataset.k] || {})[t.dataset.i] || {})[t.dataset.c] : d[t.dataset.k], m = App.errorCampoPaso(c, v), caja = t.closest(".opc, .campo"), s = caja && $(".err-c", caja); if (!s) return;
      s.textContent = m ? m.charAt(0).toUpperCase() + m.slice(1) + "." : ""; t.setAttribute("aria-invalid", m ? "true" : "false");
    }
    function poner(k, i, c, v) { if (c) { var cont = d[k] || (d[k] = isNaN(i) ? {} : []); (cont[i] || (cont[i] = {}))[c] = v; } else d[k] = v; }
    // Agrega lo escrito como una opción más, ya elegida. Si coincide con una de la lista, elige esa.
    function agregar(o) {
      var id = o.dataset.otra, txt = o.value.replace(/\s+/g, " ").trim(), igual = function (y) { return y.value.toLowerCase() === txt.toLowerCase(); }, c = $("#" + CSS.escape(id), el), t; o.value = ""; if (!txt || !c) return false;
      if (c.tagName === "SELECT") { t = $$("option", c).filter(igual)[0]; if (!t) { t = new Option(txt, txt); c.insertBefore(t, c.lastElementChild); } c.value = t.value; t = c; }
      else {
        t = $$('.opc-l input', c).filter(igual)[0];
        if (!t) { $(".opc-l", c).insertAdjacentHTML("beforeend", casilla("checkbox", id, 'data-k="' + esc(id.slice(2)) + '"', [txt, txt], true)); t = $(".opc-l", c).lastElementChild.firstElementChild; }
        t.checked = true;
      }
      t.dispatchEvent(new Event("change", { bubbles: true })); return true;
    }
    function cambio(ev) {
      var t = ev.target; if (t.dataset.otra) { if (ev.type === "change") agregar(t); return; } if (/^c-s-/.test(t.id || "")) { sucio = true; aviso(); if (t.id === "c-s-estado") $("#s-just", el).hidden = t.value !== "no_aplica"; return; }
      if (!t.dataset.k) return; var k = t.dataset.k, i = t.dataset.i, c = t.dataset.c, v;
      if (t.type === "checkbox") v = $$('input[name="' + t.name + '"]:checked', el).map(function (y) { return y.value; }); else if (t.type === "number") v = t.value === "" ? null : Number(t.value); else v = t.value === "" || t.value === OTRA ? null : t.value;
      if (t.tagName === "SELECT") { var ot = $("#" + CSS.escape(t.id + "-otra"), el); if (ot) { ot.parentNode.hidden = t.value !== OTRA; if (ev.type === "change" && t.value === OTRA) ot.focus(); } }
      poner(k, i, c, v); sucio = true; aviso(); if (ev.type === "change" || $(".err-c", t.closest(".opc, .campo") || t) && t.getAttribute("aria-invalid") === "true") marcar(t);
      if (ev.type === "change") {
        var cd = App.camposPaso(n).filter(function (y) { return y.k === k; })[0]; if (c) cd = cd.c.filter(function (y) { return y.k === c; })[0];
        if (cd.t === "persona" && gente[v]) [["cargo", "cargo"], ["doc", "documento"]].forEach(function (y) { var q = cd[y[0]], g = gente[v][y[1]]; if (!q || !g) return; var act = c ? (d[k][i] || {})[q] : d[q]; if (act) return; poner(c ? k : q, i, c ? q : null, g); var o = $("#" + CSS.escape(c ? "p-" + k + "-" + String(i).replace(/\W/g, "_") + "-" + q : "p-" + q), el); if (o) o.value = g; });
        if (!c && cd.t === "sino") { var dep = def.s.some(function (s) { return s[2].some(function (y) { return y.si; }); }); if (dep) { def.s.forEach(function (_, j) { seccion(j); }); var q2 = $('input[name="' + t.name + '"]:checked', el); if (q2) q2.focus({ preventScroll: true }); } }
      }
      lado();
    }
    function aviso(m) { var s = $("#est-g", el); if (s) s.textContent = m || (sucio ? "Hay cambios sin guardar." : ""); }
    async function guardar() {
      if (guardando) await guardando; if (!sucio) return true;
      var est = $("#c-s-estado", el).value, just = $("#c-s-justifica", el).value.trim(); if (est === "no_aplica" && !just) { App.toast("Escribe por qué no aplica el paso.", true); $("#c-s-justifica", el).focus(); return false; }
      d._codigo = $("#c-s-codigo", el).value.trim() || undefined; if (d._codigo === App.codigoPaso(n, {}, x.imagen)) delete d._codigo;
      var cont = limpio(n, d), otros = { empresa_id: e.id, paso: n, estado: est === "pendiente" ? "en_curso" : est, responsable: $("#c-s-responsable", el).value.trim() || null, fecha_compromiso: $("#c-s-fecha", el).value || null, notas: $("#c-s-notas", el).value.trim() || null, justificacion_no_aplica: est === "no_aplica" ? just : null };
      sucio = false; aviso("Guardando…"); var b = $("#b-guardar", el); if (b) b.disabled = true;
      guardando = (async function () {
        try {
          var g = fila ? await App.q(App.sb.from("sgsst_pasos_datos").update({ contenido: cont }).eq("id", fila.id).eq("revision", fila.revision).select()) : await App.q(App.sb.from("sgsst_pasos_datos").insert({ empresa_id: e.id, paso: n, contenido: cont }).select());
          if (!g || !g.length) throw new Error("Otra persona guardó cambios en este paso mientras lo editabas. Copia lo que escribiste y recarga la página.");
          fila = g[0]; await App.q(App.sb.from("sgsst_pasos_empresa").upsert(otros, { onConflict: "empresa_id,paso" }));
          if (otros.estado !== est && $("#c-s-estado", el)) $("#c-s-estado", el).value = otros.estado;
          aviso(sucio ? "" : "Guardado a las " + new Date().toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" }) + "."); return true;
        } catch (er) { sucio = true; aviso(); App.toast(er.message, true); return false; } finally { if (b) b.disabled = false; guardando = null; }
      })();
      return guardando;
    }
    def.s.forEach(function (_, i) { seccion(i); }); lado();
    if (!escribe) return;
    if (puso.length) { propuso = true; aviso("Propusimos algunos datos que ya tenías. Revisa y guarda."); }
    f.addEventListener("input", cambio); f.addEventListener("change", cambio);
    f.addEventListener("submit", async function (ev) { ev.preventDefault(); if (propuso) { sucio = true; propuso = false; } if (!sucio) return App.toast("No hay cambios por guardar."); if (await guardar()) App.toast("Paso " + n + " guardado."); });
    // El campo conserva el foco al tocar «Agregar»: si no, la opción nueva movería el botón antes del clic.
    f.addEventListener("mousedown", function (ev) { if (ev.target.closest("[data-agrega]")) ev.preventDefault(); });
    f.addEventListener("keydown", function (ev) { var o = ev.target; if (ev.key !== "Enter" || !o.dataset.otra) return; ev.preventDefault(); var c = $("#" + CSS.escape(o.dataset.otra), el); if (agregar(o)) (c.tagName === "SELECT" ? c : o).focus(); });
    f.addEventListener("click", function (ev) {
      var g = ev.target.closest("[data-agrega]"); if (g) { var o = $("#" + CSS.escape(g.dataset.agrega + "-otra"), el); agregar(o); if (!o.parentNode.hidden) o.focus(); return; }
      var m = ev.target.closest("[data-mas]"), q = ev.target.closest("[data-quitar]"); if (!m && !q) return;
      var k = (m || q).dataset.mas || (m || q).dataset.quitar, s = (m || q).closest("[data-s]").dataset.s, i;
      if (m) { d[k].push({}); i = d[k].length - 1; } else { d[k].splice(Number(q.dataset.i), 1); i = Math.max(0, Number(q.dataset.i) - 1); }
      sucio = true; aviso(); seccion(Number(s)); lado(); var pri = $('[data-k="' + k + '"][data-i="' + i + '"]', el); if (pri) pri.focus();
    });
    // Los enlaces de esta página esperan a que termine de guardar: nada de lo escrito se pierde al cambiar de pestaña.
    el.addEventListener("click", async function (ev) { var a = ev.target.closest('a[href^="#/"]'); if (!a || !sucio || ev.ctrlKey || ev.metaKey) return; ev.preventDefault(); if (await guardar()) App.ir(a.getAttribute("href")); });
    function salir(ev) { if (ser !== SEG || !document.contains(f)) { quitar(); return; } if (sucio) { ev.preventDefault(); ev.returnValue = ""; } }
    function fuera() { quitar(); if (sucio) guardar().then(function (ok) { if (ok) App.toast("Paso " + n + " guardado."); }); }
    function quitar() { window.removeEventListener("beforeunload", salir); window.removeEventListener("hashchange", fuera, true); }
    window.addEventListener("beforeunload", salir); window.addEventListener("hashchange", fuera, true);
  }

  // ---------- documento ----------
  function fechaDe(d) { return App.fecha(new Date(d.emitido_en).toLocaleDateString("en-CA", { timeZone: "America/Bogota" })); }
  async function documento(el, n, ver) {
    var x = await App.cargarContextoPesv(), completo = n === 0, p = x.pasos.filter(function (i) { return i.numero === n; })[0], escribe = App.puedeEscribir(), vs = x.docs[n] || [], sel = ver && vs.filter(function (v) { return String(v.version) === ver; })[0];
    App.vigenciaPasos(x);
    var cab = completo ? '<div class="cab"><div>' + volver() + "<h1>Plan completo</h1><p>Los 24 pasos en un solo documento, con la imagen de tu empresa. Para guardarlo en PDF, imprime y elige «Guardar como PDF».</p></div></div>" : cabPaso(p, "doc");
    if (!completo && !p.aplica) { el.innerHTML = cab + App.alerta("info", "Este paso no aplica a tu nivel", (p.fila && p.fila.justificacion_no_aplica) || ""); return; }
    var fal = [], dc, op = {};
    if (completo) x.pasos.forEach(function (q) { if (q.estado === "no_aplica") return; var l = App.faltantesPaso(q.numero, x.D[q.numero] || {}, x).length; if (l) fal.push({ ir: "plan/" + q.numero, e: "Paso " + q.numero + ". " + q.nombre + ": " + l + (l === 1 ? " dato" : " datos") }); });
    else fal = App.faltantesPaso(n, x.D[n] || {}, x).map(function (y) { return { ir: y.ir || "plan/" + n, e: y.e }; });
    var im = App.faltantesImagen(x.imagen); if (im.length) fal.unshift({ ir: "imagen", e: "Imagen corporativa: " + im.join(", ").toLowerCase() });
    if (sel) { var c = await App.q(App.sb.from("sgsst_pasos_documentos").select("*").eq("id", sel.id).maybeSingle()); dc = c.contenido; op = { version: String(c.version), fecha: fechaDe(c), hash: c.hash_sha256 }; }
    else dc = completo ? App.armarPlanCompleto(x) : App.armarDocumento(n, x);
    var base = "#/plan/" + (completo ? "completo" : n + "/documento");
    el.innerHTML = '<div class="no-imprimir">' + cab +
      '<div class="doc-barra"><div class="acciones">' + (escribe && !sel ? '<button class="btn btn-primario" type="button" id="b-emitir"' + (fal.length ? " disabled" : "") + ">" + App.icono("check") + " Emitir versión " + ((vs[0] ? vs[0].version : 0) + 1) + "</button>" : "") + '<button class="btn" type="button" id="b-imp">' + App.icono("file") + (sel ? " Imprimir o guardar en PDF" : " Imprimir borrador") + "</button></div>" +
      (vs.length ? '<div class="versiones" role="group" aria-label="Versiones"><a href="' + base + '"' + (sel ? "" : ' aria-current="page"') + ">Borrador actual</a>" + vs.map(function (v) { return '<a href="' + base + "/" + v.version + '"' + (sel === v ? ' aria-current="page"' : "") + ">Versión " + v.version + " · " + fechaDe(v) + "</a>"; }).join("") + "</div>" : "") + "</div>" +
      (!sel && fal.length ? '<div class="alerta prox">' + App.icono("clock") + "<div><strong>Para emitirlo falta completar:</strong><ul class=\"faltan-l\">" + fal.slice(0, 24).map(function (y) { return '<li><a href="#/' + y.ir + '">' + esc(y.e) + "</a></li>"; }).join("") + (fal.length > 24 ? "<li>y " + (fal.length - 24) + " más</li>" : "") + "</ul></div></div>" : !sel && escribe ? App.alerta("ok", "Datos completos", "Revisa el texto y emite la versión. Una versión emitida no se modifica: si algo cambia, se emite otra. Las firmas a mano van sobre el impreso.") : "") + "</div>" + App.pintarDocumento(dc, op);
    $("#b-imp", el).addEventListener("click", function () { var t = document.title; document.title = dc.codigo + " " + dc.titulo; window.print(); document.title = t; });
    var b = $("#b-emitir", el); if (!b || b.disabled) return;
    b.addEventListener("click", function () {
      var v = (vs[0] ? vs[0].version : 0) + 1;
      App.modal({ titulo: "Emitir la versión " + v, guardar: "Emitir", cuerpo: "<p>Se guarda una copia fija de «" + esc(dc.titulo) + "» con la fecha de hoy.</p>" + App.campo({ id: "cambio", etq: "Qué cambió", valor: v === 1 ? "Elaboración inicial" : "", req: true, attrs: 'maxlength="300"' }), alGuardar: async function (f) {
        if (!App.validar(f)) return false; var cam = App.leer(f).cambio, prev = [];
        if (vs[0]) { var u = await App.q(App.sb.from("sgsst_pasos_documentos").select("*").eq("id", vs[0].id).maybeSingle()); prev = (u && u.contenido.cambios) || []; }
        dc.cambios = prev.concat([[String(v), App.fecha(App.hoy()), cam]]);
        if (App.huecosEn(dc.bloques)) throw new Error("El documento todavía tiene datos faltantes. Revisa los textos marcados.");
        var g = await App.q(App.sb.from("sgsst_pasos_documentos").insert({ empresa_id: App.empresaId(), paso: n, version: v, codigo: dc.codigo, titulo: dc.titulo, contenido: dc, hash_sha256: "" }).select("id,version").single());
        App.toast("Versión " + g.version + " emitida."); App.ir(base + "/" + g.version);
      } });
    });
  }

  App.registrar("plan", {
    titulo: "Plan PESV",
    async render(el, args) {
      args = args || []; if (!App.st.empresa.nivel_pesv) { el.innerHTML = '<div class="cab"><h1>Plan PESV · 24 pasos</h1></div><div class="panel">' + App.vacio("Tu empresa aún no tiene nivel definido", "El nivel depende de la misionalidad, los vehículos y los conductores. Complétalos en Nivel y constante K y el plan se arma solo.", '<a class="btn btn-primario" href="#/configuracion">Definir el nivel</a>') + "</div>"; return; }
      if (args[0] === "completo") return documento(el, 0, args[1]);
      var n = Number(args[0]); if (!(n >= 1 && n <= 24)) return lista(el);
      return args[1] === "documento" ? documento(el, n, args[2]) : datos(el, n);
    }
  });
})();
