// Motor de los documentos del PESV: reúne los datos, dice qué falta, arma el documento por bloques y lo pinta con la imagen de la empresa.
// El documento se guarda como bloques de texto (no como HTML), así que al pintarlo todo se escapa.
(function () {
  "use strict";
  var App = window.App, esc = App.esc, INI = "\u0001", FIN = "\u0002";
  function hueco(e) { return INI + e + FIN; }
  function vacio(v) { return v == null || v === "" || (Array.isArray(v) && !v.length); }
  App.opcionesPaso = function (f, x) { return typeof f.op === "function" ? f.op(x) : f.t === "sino" ? [["si", "Sí"], ["no", "No"]] : f.op || []; };
  function texto(f, v, x) {
    if (f.t === "date") return App.fecha(v);
    if (f.t === "number") return App.fmtNum(v, 2);
    if (f.t === "multi") return v.join(", ");
    if (f.t === "select" || f.t === "sino") { var o = App.opcionesPaso(f, x).filter(function (y) { return y[0] === v; })[0]; return o ? o[1] : String(v); }
    return String(v).trim().replace(/\.+$/, "");
  }
  // Los años no llevan separador de miles.
  function valorTexto(f, v, x) { return f.t === "number" && /^(anio|vigencia|anio_rep)$/.test(f.k) ? String(v) : texto(f, v, x); }
  // Mensaje si el valor escrito no sirve; null si está bien.
  function mal(f, v) {
    if (vacio(v)) return null;
    if (f.t === "number") { var n = Number(v); if (isNaN(n)) return "debe ser un número"; if (f.min != null && n < f.min) return "el mínimo es " + f.min; if (f.max != null && n > f.max) return "el máximo es " + f.max; }
    if (f.t === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "no es un correo válido";
    if (f.t === "sino" && f.debe && v !== f.debe) return "la norma exige «" + (f.debe === "si" ? "Sí" : "No") + "»";
    if (f.t === "multi" && f.debe) { var q = f.debe.filter(function (o) { return v.indexOf(o) < 0; }); if (q.length) return "falta marcar " + q.join(", "); }
    return null;
  }
  App.errorCampoPaso = mal;
  App.visiblePaso = function (f, d, x) { return !f.si || f.si(d, x); };
  function filaVacia(r, c) { return !r || c.every(function (y) { return vacio(r[y.k]); }); }
  App.filasPaso = function (f, v) { return (v || []).filter(function (r) { return !filaVacia(r, f.c); }); };
  App.camposPaso = function (n) { var l = []; App.PASOS_DEF[n].s.forEach(function (s) { l = l.concat(s[2]); }); return l; };
  // Lista de lo que falta: { k, i, c, e: texto } para campos o { ir, e } para datos de otros módulos.
  App.faltantesPaso = function (n, d, x) {
    var def = App.PASOS_DEF[n], l = [], tot = 0;
    App.camposPaso(n).forEach(function (f) {
      if (!App.visiblePaso(f, d, x)) return; var v = d[f.k], m;
      if (f.t === "tabla" && f.fijas) { f.fijas(x).forEach(function (r) { f.c.forEach(function (c) { tot++; var y = (v || {})[r] || {}; if (vacio(y[c.k])) l.push({ k: f.k, i: r, c: c.k, e: r + ": " + c.e.toLowerCase() }); else if ((m = mal(c, y[c.k]))) l.push({ k: f.k, i: r, c: c.k, e: r + ", " + c.e.toLowerCase() + ": " + m }); }); }); return; }
      if (f.t === "tabla") {
        var hay = App.filasPaso(f, v).length, min = f.r === false ? 0 : f.min || 1; if (min) tot++;
        if (hay < min) l.push({ k: f.k, e: f.e + (min > 1 ? ": hay " + hay + " de mínimo " + min : "") });
        (v || []).forEach(function (r, i) { if (filaVacia(r, f.c)) return; f.c.forEach(function (c) { if (c.r === false) return; tot++; if (vacio(r[c.k])) l.push({ k: f.k, i: i, c: c.k, e: f.e + ", fila " + (i + 1) + ": " + c.e.toLowerCase() }); else if ((m = mal(c, r[c.k]))) l.push({ k: f.k, i: i, c: c.k, e: f.e + ", fila " + (i + 1) + ", " + c.e.toLowerCase() + ": " + m }); }); });
        return;
      }
      if (f.r !== false) { tot++; if (vacio(v)) { l.push({ k: f.k, e: f.e }); return; } }
      if ((m = mal(f, v))) l.push({ k: f.k, e: f.e + ": " + m });
    });
    (def.mod || []).forEach(function (m) { tot++; var t = m.falta(x); if (t) l.push({ ir: m.ir, e: m.e + ": " + t }); });
    if (def.val) (def.val(d, x) || []).forEach(function (t) { tot++; l.push({ e: t }); });
    l.total = tot; return l;
  };
  // Valores que ya están en el sistema y se proponen al abrir un paso. Quedan guardados solo si la persona guarda.
  App.sugerirPaso = function (n, d, x) {
    var puso = [];
    App.camposPaso(n).forEach(function (f) { if (!f.pre || f.k in d) return; var v = f.pre(x); if (!vacio(v)) { d[f.k] = v; puso.push(f.k); } });
    return puso;
  };

  App.cargarContextoPesv = async function () {
    var e = App.st.empresa, sb = App.sb, anio = Number(App.hoy().slice(0, 4));
    function t(n, o) { var q = sb.from(n).select("*").eq("empresa_id", e.id).limit(1000); return App.q(o ? q.order(o) : q); }
    var r = await Promise.all([App.cargarPasos(), t("sgsst_pasos_datos"), t("sgsst_vehiculos", "placa"), t("sgsst_colaboradores", "nombre"), t("sgsst_riesgos_viales"), t("sgsst_capacitaciones", "programada_para"), t("sgsst_plan_actividades", "programada_para"), t("sgsst_mantenimientos", "programado_para"), t("sgsst_siniestros", "fecha"), t("sgsst_kilometraje_mensual"),
      sb.from("sgsst_inspecciones").select("id", { count: "exact", head: true }).eq("empresa_id", e.id).gte("fecha", anio + "-01-01"), App.q(sb.from("sgsst_imagen").select("*").eq("empresa_id", e.id).maybeSingle()),
      App.q(sb.from("sgsst_pasos_documentos").select("id,paso,version,codigo,titulo,hash_sha256,emitido_en").eq("empresa_id", e.id).order("version", { ascending: false }).limit(1000))]);
    var x = { e: e, anio: anio, pasos: r[0], D: {}, filas: {}, veh: r[2] || [], cols: (r[3] || []).filter(function (c) { return c.activo !== false; }), riesgos: r[4] || [], capsTodas: r[5] || [], actTodas: r[6] || [], mant: r[7] || [], sin: r[8] || [], nInsp: r[10] && r[10].count, imagenFila: r[11] || null, docs: {} };
    x.imagen = (x.imagenFila && x.imagenFila.contenido) || {};
    x.km = (r[9] || []).filter(function (k) { return String(k.periodo).slice(0, 4) === String(anio); });
    (r[1] || []).forEach(function (f) { x.filas[f.paso] = f; x.D[f.paso] = f.contenido || {}; });
    (r[12] || []).forEach(function (d) { (x.docs[d.paso] = x.docs[d.paso] || []).push(d); });
    return x;
  };
  // Las actividades y capacitaciones del documento son las del año que dice el paso.
  App.vigenciaPasos = function (x) {
    var a9 = String((x.D[9] || {}).vigencia || x.anio), a10 = String((x.D[10] || {}).vigencia || x.anio);
    x.act = x.actTodas.filter(function (a) { return String(a.anio) === a9; });
    x.caps = x.capsTodas.filter(function (c) { return String(c.programada_para || c.ejecutada_en || "").slice(0, 4) === a10; });
    return x;
  };

  // Ayudas de escritura que usan los documentos de cada paso.
  App.bloquesPaso = function (n, d, ctx) {
    App.vigenciaPasos(ctx);
    var campos = {}, x = Object.create(ctx); App.camposPaso(n).forEach(function (f) { campos[f.k] = f; });
    x.hueco = hueco; x.falta = function (k) { return hueco(campos[k].e); };
    x.v = function (k) { var f = campos[k], v = d[k]; return vacio(v) ? hueco(f.e) : valorTexto(f, v, x); };
    x.min = function (k) { var t = x.v(k); return t.charAt(0) === INI ? t : t.charAt(0).toLowerCase() + t.slice(1); };
    x.pt = function (k) { return ["p", vacio(d[k]) ? hueco(campos[k].e) : String(d[k]).trim()]; };
    x.ul = function (k) { return ["ul", vacio(d[k]) ? [hueco(campos[k].e)] : d[k]]; };
    x.dl = function (l) { return ["dl", l.filter(function (y) { var f = campos[y[1]]; return App.visiblePaso(f, d, x) && (f.r !== false || !vacio(d[y[1]])); }).map(function (y) { return [y[0], vacio(d[y[1]]) ? hueco(y[0]) : valorTexto(campos[y[1]], d[y[1]], x) + (y[2] || "")]; })]; };
    x.tabla = function (k) {
      var f = campos[k], v = d[k];
      function celda(r, c) { return vacio(r[c.k]) ? (c.r === false ? "—" : hueco(c.e)) : valorTexto(c, r[c.k], x); }
      if (f.fijas) return ["t", [f.fija].concat(f.c.map(function (c) { return c.e; })), f.fijas(x).map(function (r) { return [r].concat(f.c.map(function (c) { return celda((v || {})[r] || {}, c); })); })];
      var l = App.filasPaso(f, v), t = l.map(function (r) { return f.c.map(function (c) { return celda(r, c); }); });
      if (!l.length) return ["p", hueco(f.e)];
      if (f.suma) t.push(f.c.map(function (c, i) { return c.k === f.suma ? App.fmtNum(l.reduce(function (s, r) { return s + (Number(r[f.suma]) || 0); }, 0), 0) : i === 0 ? "Total" : ""; }));
      return ["t", f.c.map(function (c) { return c.e; }), t];
    };
    x.comite = function () { return ctx.e.nivel_pesv !== "basico"; };
    x.e_municipio = function () { return ctx.e.municipio || hueco("Municipio de la empresa"); };
    x.empresa = function () { var e = ctx.e; return ["dl", [["Razón social", e.razon_social], ["NIT", e.nit], ["Actividad (CIIU)", e.ciiu || "—"], ["Dirección", [e.direccion, e.municipio].filter(Boolean).join(", ") || hueco("Dirección")], ["Representante legal", e.representante_legal || hueco("Representante legal")], ["Nivel del PESV", App.nombreNivel(e.nivel_pesv)]]]; };
    return App.PASOS_DEF[n].d(d, x);
  };
  App.huecosEn = function (b) { return (JSON.stringify(b).match(/\\u0001/g) || []).length; };

  App.codigoPaso = function (n, d, im) { return (d && d._codigo) || ((im.prefijo || "PESV") + "-" + String(n).padStart(2, "0")); };
  // Si el contenido ya empieza con su propio título, sobra el que lo presenta.
  function cuerpo(m, b) { return (b[0] && b[0][0] === "h" ? m.slice(0, -1) : m).concat(b); }
  // Lo que se pinta y, al emitir, lo que se guarda tal cual.
  App.armarDocumento = function (n, x) {
    var im = x.imagen, d = x.D[n] || {};
    return { v: 1, paso: n, titulo: App.PASOS_DEF[n].doc, codigo: App.codigoPaso(n, d, im), bloques: cuerpo(App.marcoPaso(n, d, hueco), App.bloquesPaso(n, d, x)), imagen: im, empresa: { razon_social: x.e.razon_social, nit: x.e.nit } };
  };
  App.armarPlanCompleto = function (x) {
    var e = x.e, b = [["portada", "Plan Estratégico de Seguridad Vial", e.razon_social, "NIT " + e.nit, "Nivel " + App.nombreNivel(e.nivel_pesv)], ["h1", "Presentación"],
      ["p", "Este documento reúne el Plan Estratégico de Seguridad Vial de " + e.razon_social + ", elaborado con la metodología de la Resolución 40595 de 2022 del Ministerio de Transporte."], ["dl", [["Razón social", e.razon_social], ["NIT", e.nit], ["Dirección", [e.direccion, e.municipio].filter(Boolean).join(", ") || hueco("Dirección de la empresa")], ["Representante legal", e.representante_legal || hueco("Representante legal")], ["Vehículos", String(e.num_vehiculos)], ["Conductores", String(e.num_conductores)], ["Nivel", App.nombreNivel(e.nivel_pesv)]]],
      ["h1", "Contenido"], ["t", ["Paso", "Documento", "Aplica"], x.pasos.map(function (p) { return [p.numero + ". " + p.nombre, App.PASOS_DEF[p.numero].doc, p.estado === "no_aplica" ? "No" : "Sí"]; })]];
    b.push.apply(b, App.marcoPlan(x.pasos.filter(function (p) { return p.estado !== "no_aplica"; }).map(function (p) { return p.numero; }), x.D, hueco));
    x.pasos.forEach(function (p) {
      b.push(["h1", "Paso " + p.numero + ". " + p.nombre, p.estado === "no_aplica" ? "" : "hoja"]);
      if (p.estado === "no_aplica") b.push(["p", (p.fila && p.fila.justificacion_no_aplica) || "No aplica al nivel " + App.nombreNivel(e.nivel_pesv) + " (Res. 40595 de 2022, Tabla 19)."]);
      else b.push(["s", App.PASOS_DEF[p.numero].doc]), b.push.apply(b, App.definicionPaso(p.numero)), b.push.apply(b, App.bloquesPaso(p.numero, x.D[p.numero] || {}, x));
    });
    return { v: 1, paso: 0, titulo: "Plan Estratégico de Seguridad Vial", codigo: (x.imagen.prefijo || "PESV") + "-00", bloques: b, imagen: x.imagen, empresa: { razon_social: e.razon_social, nit: e.nit } };
  };

  // ---------- pintar ----------
  function t(s) { return esc(s == null ? "" : String(s)).replace(/\u0001([^\u0002]*)\u0002/g, '<mark class="hueco">Falta: $1</mark>'); }
  function punto(s) { s = String(s).trim(); return (/[.:;?!»]$/.test(s) ? s : s + ".").replace(/\.\.+/g, "."); }
  function bloque(b) {
    switch (b[0]) {
      case "portada": return '<div class="d-portada"><h1>' + t(b[1]) + "</h1><p><strong>" + t(b[2]) + "</strong></p><p>" + t(b[3]) + "</p><p>" + t(b[4]) + "</p></div>";
      case "h1": return '<h2 class="d-h1' + (b[2] === "hoja" ? " d-nueva" : "") + '">' + t(b[1]) + "</h2>"; case "h": return "<h3>" + t(b[1]) + "</h3>"; case "s": return "<h4>" + t(b[1]) + "</h4>";
      case "p": return "<p>" + t(punto(b[1])) + "</p>"; case "ul": return "<ul>" + b[1].map(function (y) { return "<li>" + t(punto(y)) + "</li>"; }).join("") + "</ul>";
      case "dl": return '<table class="d-ficha"><tbody>' + b[1].map(function (y) { return '<tr><th scope="row">' + t(y[0]) + "</th><td>" + t(y[1]) + "</td></tr>"; }).join("") + "</tbody></table>";
      case "t": return '<div class="tabla-wrap"><table class="d-tabla' + (b[1].length > 6 ? " densa" : "") + '"><thead><tr>' + b[1].map(function (y) { return '<th scope="col">' + t(y) + "</th>"; }).join("") + "</tr></thead><tbody>" + (b[2].length ? b[2].map(function (r) { return "<tr>" + r.map(function (y) { return "<td>" + t(y) + "</td>"; }).join("") + "</tr>"; }).join("") : '<tr><td colspan="' + b[1].length + '">Sin registros.</td></tr>') + "</tbody></table></div>";
      case "firmas": return '<div class="d-firmas">' + b[1].map(function (y) { return "<div><span>" + t(y[0]) + "</span>" + (y[1] ? "<br>" + t(y[1]) : "") + "<br><small>" + t(y[2]) + "</small></div>"; }).join("") + "</div>";
    }
    return "";
  }
  // La firma nunca queda sola: va en la misma hoja que el cierre de lo que se firma.
  function largo(b) { return b[0] === "t" ? b[2].length : b[0] === "ul" || b[0] === "dl" ? b[1].length : 0; }
  function conFirmas(l, control) { // el control del documento va en la hoja del último cierre
    var o = [];
    l.forEach(function (b) {
      if (b[0] !== "firmas") { o.push({ b: b }); return; }
      var g = [b], y, n = 0;
      while (o.length && n < 3 && (y = o[o.length - 1].b) && /^(p|ul|dl|t)$/.test(y[0])) {
        if (largo(y) > (y[0] === "t" ? 3 : 8)) { if (y[0] !== "t" && n < 2) { o[o.length - 1].b = [y[0], y[1].slice(0, -4)]; g.unshift([y[0], y[1].slice(-4)]); } break; }
        o.pop(); g.unshift(y); n++; if (y[0] !== "p") break;
      }
      while (o.length && (y = o[o.length - 1].b) && /^[hs]$/.test(y[0])) { o.pop(); g.unshift(y); }
      o.push({ g: g });
    });
    if (o.length && o[o.length - 1].g) o[o.length - 1].g = o[o.length - 1].g.concat(control); else o.push({ g: control });
    return o.map(function (y) { return y.g ? '<div class="d-junto">' + y.g.map(bloque).join("") + "</div>" : bloque(y.b); }).join("");
  }
  App.imagenSegura = function (u) { return typeof u === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u) ? u : ""; };
  function luz(c) { return [1, 3, 5].map(function (i) { var v = parseInt(c.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  App.colorSeguro = function (c) { return /^#[0-9a-f]{6}$/i.test(c || "") ? c : "#1f1f1f"; };
  // o: { version, fecha, hash, versiones }
  App.pintarDocumento = function (doc, o) {
    o = o || {}; var im = doc.imagen || {}, c = App.colorSeguro(im.color), ct = 1.05 / (luz(c) + 0.05) >= 4.5 ? c : "#1f1f1f", l1 = App.imagenSegura(im.logo), l2 = App.imagenSegura(im.logo2), ei = App.imagenSegura(im.enc_img), pi = App.imagenSegura(im.pie_img);
    var nombre = im.nombre || doc.empresa.razon_social, meta = [["Código", doc.codigo], ["Versión", o.version || "Borrador"], ["Fecha", o.fecha || "Sin emitir"]];
    var cab = (ei ? '<img class="d-membrete" src="' + ei + '" alt="">' : "") + '<div class="d-cab"><div class="d-logo">' + (l1 ? '<img src="' + l1 + '" alt="Logotipo de ' + esc(nombre) + '">' : '<span>' + esc(nombre) + "</span>") + '</div><div class="d-tit"><small>' + esc(nombre) + (im.sistema ? " · " + esc(im.sistema) : "") + "</small><strong>" + esc(doc.titulo) + '</strong></div><div class="d-meta">' + meta.map(function (m) { return "<span>" + m[0] + ": <b>" + esc(m[1]) + "</b></span>"; }).join("") + (l2 ? '<img src="' + l2 + '" alt="Segundo logotipo">' : "") + "</div></div>";
    var pie = '<div class="d-pie">' + (im.pie ? "<span>" + esc(im.pie) + "</span>" : "") + "<span>" + [im.direccion, im.telefono, im.correo, im.web].filter(Boolean).map(esc).join(" · ") + "</span>" + (im.lema ? "<em>" + esc(im.lema) + "</em>" : "") + "</div>" + (pi ? '<img class="d-membrete" src="' + pi + '" alt="">' : "");
    var ctl = [["Elaboró", im.elabora, im.elabora_cargo], ["Revisó", im.revisa, im.revisa_cargo], ["Aprobó", im.aprueba, im.aprueba_cargo]];
    // Las versiones emitidas antes de pedir este dato se muestran como se emitieron.
    if (im.sst || !o.version) ctl.push(["Avaló, profesional en SST", im.sst, [im.sst_titulo, im.sst_lic ? "Licencia en SST n.º " + im.sst_lic : "", im.sst_exp].filter(Boolean).join(" · ") || (o.version ? "" : hueco("Licencia en SST"))]);
    var control = [["h", "Control del documento y firmas"], ["firmas", ctl.map(function (y) { return [y[1] || hueco(y[0]), y[2] || "", y[0]]; })]], fin = "";
    if (doc.cambios && doc.cambios.length) fin += '<table class="d-tabla"><thead><tr><th scope="col">Versión</th><th scope="col">Fecha</th><th scope="col">Cambio</th></tr></thead><tbody>' + doc.cambios.map(function (y) { return "<tr><td>" + esc(y[0]) + "</td><td>" + esc(y[1]) + "</td><td>" + esc(y[2]) + "</td></tr>"; }).join("") + "</tbody></table>";
    if (o.hash) fin += '<p class="d-hash">Huella del documento (SHA-256): ' + esc(o.hash) + "</p>";
    return '<div class="hoja-doc' + (o.version ? "" : " borrador") + '" style="--corp:' + c + ";--corp-t:" + ct + '"><table class="d-marco" role="presentation"><thead><tr><td>' + cab + "</td></tr></thead><tfoot><tr><td>" + pie + "</td></tr></tfoot><tbody><tr><td>" + (o.version ? "" : '<p class="d-aviso">Borrador sin emitir</p>') + conFirmas(doc.bloques, control) + fin + "</td></tr></tbody></table></div>";
  };
  var REQ_IM = [["logo", "Logotipo principal"], ["nombre", "Nombre en el encabezado"], ["sistema", "Sistema o proceso"], ["prefijo", "Prefijo de los códigos"], ["direccion", "Dirección en el pie"], ["telefono", "Teléfono en el pie"], ["correo", "Correo en el pie"], ["elabora", "Quién elabora"], ["revisa", "Quién revisa"], ["aprueba", "Quién aprueba"], ["sst", "Profesional en SST"], ["sst_lic", "Licencia en SST del profesional"]];
  App.faltantesImagen = function (im) { return REQ_IM.filter(function (r) { return !im[r[0]]; }).map(function (r) { return r[1]; }); };
  App.personasPesv = function (x) {
    var m = {}, D = x.D; function p(n, c, d) { n = String(n || "").trim(); if (n && !m[n]) m[n] = { cargo: c || "", documento: d || "" }; }
    x.cols.forEach(function (c) { p(c.nombre, c.cargo, c.documento); }); if (D[1]) p(D[1].nombre, D[1].cargo, D[1].documento); p(x.e.representante_legal, "Representante legal"); ((D[2] || {}).miembros || []).forEach(function (y) { p(y.nombre, y.cargo); });
    return m;
  };
})();
