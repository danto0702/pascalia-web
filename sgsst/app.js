// Núcleo: sesión, empresa activa, rol, router por hash, utilidades de datos y errores.
(function () {
  "use strict";
  var CFG = window.SGSST_CONFIG;
  var App = window.App = { vistas: {}, orden: [], st: { user: null, admin: false, empresas: [], miembros: [], empresa: null, rol: null, listo: false } };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  App.$ = $; App.$$ = $$;

  // ---------- utilidades ----------
  var esc = App.esc = function (t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  };
  App.fmtNum = function (n, d) { return n == null || n === "" || isNaN(n) ? "—" : new Intl.NumberFormat("es-CO", { maximumFractionDigits: d == null ? 2 : d }).format(n); };
  App.hoy = function () { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }); };
  App.fecha = function (d) {
    if (!d) return "—";
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d));
    var dt = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(d);
    if (isNaN(dt)) return esc(d);
    return dt.toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
  };
  App.fechaHora = function (d) { return d ? new Date(d).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" }) : "—"; };
  App.dias = function (d) {
    if (!d) return null; var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d); if (!m) return null;
    var h = App.hoy().split("-");
    return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(+h[0], +h[1] - 1, +h[2])) / 864e5);
  };
  App.icono = function (n, cls) { return '<svg class="i ' + (cls || "") + '" aria-hidden="true" focusable="false"><use href="iconos.svg#i-' + n + '"/></svg>'; };
  var NOMBRES_SEM = { vencido: "Vencido", critico: "Crítico", proximo: "Próximo", vigente: "Vigente", sin: "Sin fecha" };
  var CLASE_SEM = { vencido: "c-crit", critico: "c-crit", proximo: "c-prox", vigente: "c-ok", sin: "c-neutro" };
  var ICONO_SEM = { vencido: "x", critico: "alert", proximo: "clock", vigente: "check", sin: "info" };
  App.chipSem = function (s, texto) { s = NOMBRES_SEM[s] ? s : "sin"; return '<span class="chip ' + CLASE_SEM[s] + '">' + App.icono(ICONO_SEM[s]) + esc(texto || NOMBRES_SEM[s]) + "</span>"; };
  // Semáforo de una fecha de vencimiento (umbrales de la interfaz: vencido <0 d, crítico ≤15 d, próximo ≤30 d).
  App.semDe = function (fecha) { var d = App.dias(fecha); if (d == null) return "sin"; return d < 0 ? "vencido" : d <= 15 ? "critico" : d <= 30 ? "proximo" : "vigente"; };
  App.chipFecha = function (fecha) { var s = App.semDe(fecha); return s === "sin" ? '<span class="sec">—</span>' : App.chipSem(s, App.fecha(fecha)); };
  App.chip = function (clase, texto, ic) { return '<span class="chip ' + clase + '">' + (ic ? App.icono(ic) : "") + esc(texto) + "</span>"; };
  App.skeleton = function (n, alto) { var s = '<div class="sk' + (alto ? " alto" : "") + '" role="status" aria-label="Cargando"><span class="solo-lectores">Cargando…</span>'; for (var i = 0; i < (n || 4); i++) s += "<i></i>"; return s + "</div>"; };
  App.vacio = function (titulo, texto, acciones) { return '<div class="vacio"><h3>' + esc(titulo) + "</h3><p>" + esc(texto) + "</p>" + (acciones ? '<div class="acciones">' + acciones + "</div>" : "") + "</div>"; };
  App.alerta = function (tipo, titulo, texto, extra) { return '<div class="alerta ' + tipo + '" role="' + (tipo === "crit" ? "alert" : "status") + '">' + App.icono(tipo === "ok" ? "check" : tipo === "info" ? "info" : "alert") + "<div><strong>" + esc(titulo) + "</strong>" + (texto ? esc(texto) : "") + (extra || "") + "</div></div>"; };
  App.barra = function (v, total, etq) { var p = total ? Math.round(v * 100 / total) : 0; return '<div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '" aria-label="' + esc(etq || "Avance") + '"><span style="width:' + p + '%"></span></div>'; };

  App.toast = function (msg, error) {
    var c = $("#toasts"); if (!c) return;
    var t = document.createElement("div"); t.className = "toast" + (error ? " error" : ""); t.textContent = msg; c.appendChild(t);
    setTimeout(function () { t.remove(); }, error ? 7000 : 3800);
  };

  // ---------- errores ----------
  App.msgError = function (e) {
    var m = String((e && (e.message || e.error_description)) || e || ""), c = e && (e.code || e.status);
    if (/failed to fetch|networkerror|load failed|network request/i.test(m)) return "No hay conexión con el servidor. Revisa tu internet y vuelve a intentar.";
    if (c === "42501" || /row-level security|permission denied/i.test(m)) return "Tu rol no tiene permiso para esta acción. Si crees que es un error, pídele al líder del PESV que revise tu rol.";
    if (c === "PGRST301" || /jwt/i.test(m)) return "Tu sesión venció. Vuelve a ingresar para continuar.";
    if (c === "23505") return "Ya existe un registro con esos datos (por ejemplo, la misma placa).";
    if (c === "23503") return "El registro depende de otro que no existe o está en uso. Revisa los datos relacionados.";
    if (c === "23502") return "Falta un dato obligatorio: " + (/column "([^"]+)"/.exec(m) || [0, "revisa el formulario"])[1] + ".";
    if (c === "23514" || c === "22P02" || c === "22007") return "Un dato no tiene el formato esperado. Revisa fechas y números.";
    if (c === "PGRST205" || c === "42P01" || c === "PGRST202" || /schema cache|does not exist/i.test(m)) return "Esta sección aún no está disponible en la base de datos (" + m + "). Avisa a PascalIA.";
    if (c === "42703" || /column .* does not exist/i.test(m)) return "La base de datos no tiene un campo que esta pantalla espera (" + m + "). Avisa a PascalIA.";
    return m || "Ocurrió un error inesperado.";
  };
  App.q = async function (p) { var r = await p; if (r && r.error) { var e = new Error(App.msgError(r.error)); e.original = r.error; throw e; } return r ? r.data : null; };
  App.errorPanel = function (el, e, reintentar) {
    el.innerHTML = '<div class="alerta crit" role="alert">' + App.icono("alert") + "<div><strong>No pudimos cargar esta sección</strong>" + esc(e && e.message ? e.message : e) +
      '<div><button class="btn btn-peq" type="button" data-reint>' + App.icono("refresh") + " Reintentar</button></div></div></div>";
    var b = $("[data-reint]", el); if (b && reintentar) b.addEventListener("click", reintentar);
  };

  // ---------- diálogo y formularios ----------
  App.modal = function (o) {
    var d = document.createElement("dialog"); var id = "dlg" + Math.random().toString(36).slice(2, 8);
    d.setAttribute("aria-labelledby", id);
    d.innerHTML = '<div class="dlg-cab"><h2 id="' + id + '">' + esc(o.titulo) + '</h2><button class="btn btn-lig btn-peq" type="button" data-cerrar aria-label="Cerrar">' + App.icono("x") + "</button></div>" +
      "<form method=\"dialog\" novalidate><div class=\"dlg-cuerpo\">" + o.cuerpo + '</div><div class="dlg-pie"><button class="btn" type="button" data-cerrar>' + esc(o.cancelar || "Cancelar") + "</button>" +
      (o.guardar === false ? "" : '<button class="btn btn-primario" type="submit">' + esc(o.guardar || "Guardar") + "</button>") + "</div></form>";
    document.body.appendChild(d);
    $$("[data-cerrar]", d).forEach(function (b) { b.addEventListener("click", function () { d.close(); }); });
    d.addEventListener("close", function () { d.remove(); });
    var f = $("form", d);
    f.addEventListener("submit", async function (ev) {
      ev.preventDefault(); if (!o.alGuardar) return d.close();
      var btn = $('[type="submit"]', d); if (btn) btn.disabled = true;
      try { var ok = await o.alGuardar(f, d); if (ok !== false) d.close(); } catch (e) { mostrarErrorForm(f, e.message || String(e)); }
      if (btn) btn.disabled = false;
    });
    d.showModal(); if (o.alAbrir) o.alAbrir(d, f);
    var primero = $("input:not([type=hidden]):not(:disabled), select:not(:disabled), textarea:not(:disabled)", d); if (primero) primero.focus();
    return d;
  };
  function mostrarErrorForm(f, msg) {
    var e = $(".err-form", f); if (!e) { e = document.createElement("div"); e.className = "alerta crit err-form"; e.setAttribute("role", "alert"); (f.querySelector(".dlg-cuerpo") || f).prepend(e); }
    e.innerHTML = App.icono("alert") + "<div>" + esc(msg) + "</div>"; e.scrollIntoView({ block: "nearest" });
  }
  App.errorForm = mostrarErrorForm;
  App.confirmar = function (titulo, texto, boton) {
    return new Promise(function (res) {
      var hecho = false;
      var d = App.modal({ titulo: titulo, cuerpo: "<p>" + esc(texto) + "</p>", guardar: boton || "Confirmar", alGuardar: function () { hecho = true; } });
      d.addEventListener("close", function () { res(hecho); });
    });
  };
  // opts: id, etq, tipo (text|number|date|time|email|tel|select|textarea|checkbox), valor, opciones [[v,l]], req, ayuda, ancho, attrs
  App.campo = function (o) {
    var nm = o.nombre || o.id, id = "c-" + o.id, v = o.valor == null ? "" : o.valor, a = (o.req ? " required" : "") + (o.dis ? " disabled" : "") + (o.attrs ? " " + o.attrs : "") + (o.ayuda ? ' aria-describedby="' + id + '-ay"' : "");
    var cls = "campo" + (o.ancho ? " ancho" : ""), ay = o.ayuda ? '<span class="ayuda" id="' + id + '-ay">' + esc(o.ayuda) + "</span>" : "";
    if (o.tipo === "checkbox") return '<div class="' + cls + '"><label class="check"><input type="checkbox" id="' + id + '" name="' + nm + '"' + (v ? " checked" : "") + a + "> " + esc(o.etq) + "</label>" + ay + "</div>";
    var ctl;
    if (o.tipo === "select") ctl = '<select id="' + id + '" name="' + nm + '"' + a + ">" + (o.sinVacio ? "" : '<option value="">' + esc(o.vacio || "Selecciona…") + "</option>") + (o.opciones || []).map(function (x) { return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(v) ? " selected" : "") + ">" + esc(x[1]) + "</option>"; }).join("") + "</select>";
    else if (o.tipo === "textarea") ctl = '<textarea id="' + id + '" name="' + nm + '" rows="3"' + a + ">" + esc(v) + "</textarea>";
    else ctl = '<input id="' + id + '" name="' + nm + '" type="' + (o.tipo || "text") + '" value="' + esc(v) + '"' + a + (o.tipo === "number" && !/step=/.test(o.attrs || "") ? ' step="any"' : "") + ">";
    return '<div class="' + cls + '"><label for="' + id + '">' + esc(o.etq) + (o.req ? ' <span class="sec" aria-hidden="true">*</span>' : "") + "</label>" + ctl + ay + "</div>";
  };
  App.leer = function (form) {
    var o = {};
    $$("input[name], select[name], textarea[name]", form).forEach(function (el) {
      if (el.disabled) return;
      if (el.type === "checkbox") o[el.name] = el.checked;
      else if (el.type === "radio") { if (el.checked) o[el.name] = el.value; }
      else if (el.type === "number") o[el.name] = el.value === "" ? null : Number(el.value);
      else o[el.name] = el.value.trim() === "" ? null : el.value.trim();
    });
    return o;
  };
  App.validar = function (form) {
    var malo = null;
    $$("input, select, textarea", form).forEach(function (el) { var ok = el.checkValidity(); el.setAttribute("aria-invalid", ok ? "false" : "true"); if (!ok && !malo) malo = el; });
    if (malo) { malo.focus(); mostrarErrorForm(form, "Revisa el campo «" + ((form.querySelector('label[for="' + malo.id + '"]') || {}).textContent || malo.name).replace(/\s*\*$/, "").trim() + "»: " + (malo.validity.valueMissing ? "es obligatorio" : malo.validity.typeMismatch ? "no tiene un formato válido" : malo.validity.rangeUnderflow || malo.validity.rangeOverflow ? "está fuera del rango permitido" : "el valor no es válido") + "."); return false; }
    return true;
  };
  App.descargar = function (nombre, texto, tipo) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([texto], { type: tipo || "text/plain;charset=utf-8" })); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 500); };
  App.parseCSV = function (txt) {
    txt = txt.replace(/^﻿/, ""); var l1 = txt.split(/\r?\n/)[0] || ""; var sep = (l1.match(/;/g) || []).length > (l1.match(/,/g) || []).length ? ";" : ",";
    var filas = [], f = [], c = "", q = false;
    for (var i = 0; i < txt.length; i++) {
      var ch = txt[i];
      if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true; else if (ch === sep) { f.push(c); c = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && txt[i + 1] === "\n") i++; f.push(c); c = ""; if (f.some(function (x) { return x.trim(); })) filas.push(f); f = []; }
      else c += ch;
    }
    f.push(c); if (f.some(function (x) { return x.trim(); })) filas.push(f);
    return filas;
  };
  // JSON canónico (claves ordenadas): jsonb de Postgres no conserva el orden, el hash debe ser estable.
  App.canonico = function canon(v) {
    if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ":" + canon(v[k]); }).join(",") + "}";
    return JSON.stringify(v === undefined ? null : v);
  };
  App.sha256 = async function (txt) { var b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(txt)); return Array.prototype.map.call(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, "0"); }).join(""); };

  // ---------- datos comunes ----------
  var FASES = [["P", "Planear"], ["H", "Hacer"], ["V", "Verificar"], ["A", "Actuar"]];
  App.FASES = FASES;
  App.faseClave = function (f) { var c = String(f || "").trim().charAt(0).toUpperCase(); return "PHVA".indexOf(c) >= 0 ? c : "P"; };
  App.NIVELES = { basico: "Básico", estandar: "Estándar", avanzado: "Avanzado" };
  App.nombreNivel = function (n) { return App.NIVELES[n] || "No obligado"; };
  App.ESTADOS_PASO = [["pendiente", "Pendiente"], ["en_curso", "En curso"], ["cumplido", "Cumplido"], ["no_aplica", "No aplica"]];
  App.chipEstadoPaso = function (e) { return e === "cumplido" ? App.chip("c-ok", "Cumplido", "check") : e === "en_curso" ? App.chip("c-info", "En curso", "clock") : e === "no_aplica" ? App.chip("c-neutro", "No aplica", "ban") : App.chip("c-prox", "Pendiente", "clock"); };
  App.cargarPasos = async function () {
    var e = App.st.empresa, sb = App.sb;
    var r = await Promise.all([App.q(sb.from("sgsst_pasos_catalogo").select("*").order("numero")), App.q(sb.from("sgsst_pasos_empresa").select("*").eq("empresa_id", e.id))]);
    var mapa = {}; (r[1] || []).forEach(function (x) { mapa[x.paso] = x; });
    var items = (r[0] || []).map(function (c) {
      var fila = mapa[c.numero] || null, aplica = !!(e.nivel_pesv && c["aplica_" + e.nivel_pesv]);
      return { numero: c.numero, nombre: c.nombre, fase: App.faseClave(c.fase), desc: c.descripcion, aplica: aplica, fila: fila, estado: !aplica ? "no_aplica" : (fila && fila.estado) || "pendiente" };
    });
    return items;
  };
  App.tieneRol = function (r) { return (App.st.roles || []).indexOf(r) >= 0; };
  var TIPOS_V = { automovil: "Automóvil", camioneta: "Camioneta", campero: "Campero", motocicleta: "Motocicleta", bus: "Bus", buseta: "Buseta", microbus: "Microbús", camion: "Camión", ambulancia: "Ambulancia", bicicleta: "Bicicleta", otro: "Otro" };
  App.tipoVehiculo = function (t) { return TIPOS_V[t] || t || ""; };
  App.puedeEscribir = function () { return App.st.admin || App.tieneRol("lider"); };
  App.esLider = App.puedeEscribir;
  App.puedeFirmar = function () { return App.tieneRol("especialista_sst"); }; // informes del PESV; los psicosociales los firma el psicólogo
  App.empresaId = function () { return App.st.empresa && App.st.empresa.id; };

  // ---------- registro de vistas y router ----------
  App.registrar = function (id, def) { def.id = id; App.vistas[id] = def; if (def.icono) App.orden.push(id); };
  // Dos subsistemas independientes. Cada uno tiene su tablero, su menú, su barra del celular y su configuración;
  // comparten la empresa, las personas con acceso y la seguridad de la cuenta.
  var ITEMS = [
    ["pesv", "Tablero", "home"], ["inspecciones", "Inspecciones", "inspect"], ["vehiculos", "Vehículos", "car"], ["conductores", "Conductores", "id"], ["mantenimiento", "Mantenimiento", "wrench"], ["kilometraje", "Kilometraje mensual", "gauge"],
    ["plan", "Plan PESV · 24 pasos", "plan"], ["imagen", "Imagen corporativa", "building"], ["diagnostico", "Diagnóstico", "diag"], ["riesgos", "Riesgos viales", "risk"], ["plan-anual", "Plan anual", "calendar"], ["capacitacion", "Capacitación", "book"],
    ["siniestros", "Siniestros", "alert"], ["indicadores", "Indicadores", "chart"], ["informes", "Informes del PESV", "file"], ["configuracion", "Nivel y constante K", "settings"],
    ["psico", "Tablero", "home"], ["psicosocial", "Aplicaciones", "inspect"], ["psico-personas", "Trabajadores", "id"], ["psico-asistidas", "Aplicar batería", "book"],
    ["psico-resultados", "Resultados por grupos", "chart"], ["psico-individuales", "Informes individuales", "diag"], ["psico-informes", "Informes de grupo", "file"], ["psico-plan", "Plan de intervención", "calendar"],
    ["convivencia", "Casos", "lock"], ["convivencia-actas", "Actas", "plan"], ["convivencia-comite", "Comité y miembros", "users"], ["psico-config", "Psicólogo y batería", "settings"],
    ["empresa", "Empresa y accesos", "building"], ["seguridad", "Seguridad de la cuenta", "lock"]
  ];
  var ITEM_NAV = {}, NOMBRE_NAV = {}; ITEMS.forEach(function (n) { ITEM_NAV[n[0]] = n; NOMBRE_NAV[n[0]] = n[1]; });
  var COMUNES = ["empresa", "seguridad"];
  // inf: accesos de la barra inferior según lo que cada rol usa a diario. El quinto espacio siempre es "Más".
  var SISTEMAS = App.SISTEMAS = {
    pesv: { nombre: "Seguridad vial", largo: "Plan Estratégico de Seguridad Vial", icono: "car", config: "configuracion", grupos: [
      ["operar", "Operación diaria", ["inspecciones", "vehiculos", "conductores", "mantenimiento", "kilometraje"]],
      ["planear", "Planear", ["plan", "imagen", "diagnostico", "riesgos", "plan-anual", "capacitacion"]],
      ["medir", "Medir y reportar", ["siniestros", "indicadores", "informes"]]],
      inf: { base: ["pesv", "plan", "inspecciones", "vehiculos"], gerente: ["pesv", "plan", "indicadores", "informes"], auditor: ["pesv", "plan", "indicadores", "informes"], especialista_sst: ["pesv", "plan", "indicadores", "informes"] } },
    psico: { nombre: "Riesgo psicosocial", largo: "Valoración del riesgo psicosocial", icono: "users", config: "psico-config", grupos: [
      ["bateria", "Aplicación", ["psicosocial", "psico-personas", "psico-asistidas"]],
      ["analizar", "Analizar e intervenir", ["psico-resultados", "psico-individuales", "psico-informes", "psico-plan"]],
      ["comite", "Comité de Convivencia", ["convivencia", "convivencia-actas", "convivencia-comite"]]],
      inf: { base: ["psico", "psicosocial", "psico-resultados", "psico-plan"], psicologo: ["psico", "psicosocial", "psico-asistidas", "psico-individuales"], gerente: ["psico", "psicosocial", "psico-resultados", "psico-informes"], auditor: ["psico", "psicosocial", "psico-resultados", "psico-informes"] } }
  };
  var SIS_DE = {}; Object.keys(SISTEMAS).forEach(function (k) { var x = SISTEMAS[k]; [k, x.config].concat.apply([k, x.config], x.grupos.map(function (g) { return g[2]; })).forEach(function (id) { SIS_DE[id] = k; }); });
  var CORTO = { plan: "Plan", "psico-resultados": "Resultados", "psico-asistidas": "Aplicar", "psico-individuales": "Informes", "psico-plan": "Plan", "psico-informes": "Informes", informes: "Informes" };
  // El menú marca la sección a la que pertenece cada pestaña de una aplicación.
  var TAB_SECCION = { asistida: "psico-asistidas", resultados: "psico-resultados", individuales: "psico-individuales", informe: "psico-informes" };
  function seccionDe(r) { return r.id === "psicosocial" && TAB_SECCION[r.args[1]] || r.id; }
  var ROLES_PSICO = ["lider", "gerente", "psicologo", "especialista_sst", "auditor"], ROLES_PESV = ["lider", "gerente", "especialista_sst", "auditor"];
  App.puedeVerPsico = function () { return App.st.admin || ROLES_PSICO.some(function (r) { return App.tieneRol(r); }); };
  App.sistemas = function () {
    var l = []; if (App.st.admin || ROLES_PESV.some(function (r) { return App.tieneRol(r); })) l.push("pesv");
    if (App.puedeVerPsico()) l.push("psico"); return l;
  };
  function recordado() { try { return localStorage.getItem("sgsst_sistema"); } catch (_) { return null; } }
  function enlaceNav(id) { var n = ITEM_NAV[id]; return '<a href="#/' + id + '" data-v="' + id + '">' + App.icono(n[2]) + "<span>" + esc(n[1]) + "</span></a>"; }
  // Etiqueta partida en letras para animarlas una por una; el lector de pantalla usa el aria-label del enlace.
  function letras(t) { return '<span class="etq-nav" aria-hidden="true">' + t.split("").map(function (c, i) { return '<b style="--l:' + i + '">' + esc(c) + "</b>"; }).join("") + "</span>"; }
  function listaNav(ids) { return ids.map(function (id) { return '<li data-item="' + id + '">' + enlaceNav(id) + "</li>"; }).join(""); }
  function abiertos() { try { return JSON.parse(localStorage.getItem("sgsst_menu_" + App.st.sis)) || null; } catch (_) { return null; } }
  function abrirGrupo(g, si) { g.classList.toggle("cerrado", !si); $("button", g).setAttribute("aria-expanded", si); }
  // Lleva el indicador amarillo hasta la sección activa (menú lateral y barra inferior).
  function moverMarcas(animar) {
    var sc = $(".lat-scroll"), m = $(".lat-marca"), a = sc && $('a[aria-current="page"]', sc);
    if (m) {
      var ver = !!(a && a.offsetParent), antes = m.classList.contains("ver");
      if (!animar || !antes) m.style.transition = "none";
      m.classList.toggle("ver", ver);
      if (ver) { m.style.height = a.offsetHeight + "px"; m.style.transform = "translateY(" + (a.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop) + "px)"; }
      void m.offsetHeight; m.style.transition = "";
    }
    var inf = $(".nav-inf"); if (inf) { var i = $$("a,button", inf).findIndex(function (x) { return x.hasAttribute("aria-current"); }); i = Math.max(i, 0); inf.style.setProperty("--i", i); }
  }
  function marcarNav(navId) {
    $$(".lateral a, .hoja a[data-v]").forEach(function (a) { if (a.dataset.v === navId) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    var hay = false;
    $$(".nav-inf a").forEach(function (a) { if (a.dataset.v === navId) { hay = true; a.setAttribute("aria-current", "page"); } else a.removeAttribute("aria-current"); });
    // Si la sección vive dentro de "Más", el indicador se posa en "Más".
    var mas = $("#b-mas"); if (mas) { if (hay) mas.removeAttribute("aria-current"); else mas.setAttribute("aria-current", "true"); }
    $$(".lat-grupo").forEach(function (g) { var act = !!$('a[aria-current="page"]', g); g.classList.toggle("activo", act);
      // El grupo de la sección actual se abre solo y, si nadie lo abrió a mano, se cierra al salir.
      if (act && g.classList.contains("cerrado")) { abrirGrupo(g, true); g.dataset.auto = "1"; } else if (!act && g.dataset.auto) { abrirGrupo(g, false); delete g.dataset.auto; } });
    moverMarcas(true);
    var a = $('.lat-scroll a[aria-current="page"]'); if (a && a.offsetParent) a.scrollIntoView({ block: "nearest" });
  }
  // Pinta el menú del subsistema activo. Sin subsistema (portada) no hay menú.
  App.ajustarNav = function () {
    if (!$("#lateral")) return;
    var disp = App.sistemas(), sis = App.st.sis && disp.indexOf(App.st.sis) >= 0 ? App.st.sis : null, S = SISTEMAS[sis];
    document.body.dataset.sis = sis || "";
    var ver = { "psico-individuales": App.st.admin || App.tieneRol("psicologo") };
    ["convivencia", "convivencia-actas", "convivencia-comite"].forEach(function (k) { ver[k] = !!App.st.convivencia; });
    var firma = [sis, disp.join(), App.st.rol, ver["psico-individuales"], ver.convivencia].join("|"), lat = $("#lateral");
    if (lat.dataset.firma !== firma) {
      lat.dataset.firma = firma;
      var cambio = disp.length > 1 ? disp.map(function (k) { return '<a href="#/' + k + '"' + (k === sis ? ' aria-current="true"' : "") + ' aria-label="' + esc(SISTEMAS[k].nombre) + '">' + App.icono(SISTEMAS[k].icono) + "<span>" + esc(SISTEMAS[k].nombre) + "</span></a>"; }).join("") : "";
      $$(".sis-cambio").forEach(function (n) { n.innerHTML = cambio; n.hidden = !cambio; });
      var inf = $(".nav-inf"); $$("a", inf).forEach(function (a) { a.remove(); });
      if (S) {
        var guardados = abiertos(), grupos = S.grupos.map(function (g) { return [g[0], g[1], g[2].filter(function (id) { return ver[id] !== false; })]; }).filter(function (g) { return g[2].length; });
        $(".lat-scroll").innerHTML = '<i class="lat-marca" aria-hidden="true"></i><ul class="lat-solo">' + listaNav([sis]) + "</ul>" + grupos.map(function (g) {
          var ab = guardados ? guardados.indexOf(g[0]) >= 0 : true;
          return '<div class="lat-grupo' + (ab ? "" : " cerrado") + '" data-grupo="' + g[0] + '"><button type="button" aria-expanded="' + ab + '" aria-controls="lg-' + g[0] + '"><span>' + g[1] + "</span>" + App.icono("chevron") + '</button><ul id="lg-' + g[0] + '">' + listaNav(g[2]) + "</ul></div>";
        }).join("");
        $(".lat-pie").innerHTML = listaNav([S.config].concat(COMUNES));
        $("#hoja-t").textContent = S.largo;
        $(".hoja-cuerpo").innerHTML = '<section><ul>' + listaNav([sis, S.config]) + "</ul></section>" + grupos.map(function (g) { return '<section aria-labelledby="hg-' + g[0] + '"><h3 id="hg-' + g[0] + '">' + g[1] + "</h3><ul>" + listaNav(g[2]) + "</ul></section>"; }).join("");
        var ids = S.inf[App.st.rol] || S.inf.base;
        $("#b-mas").insertAdjacentHTML("beforebegin", ids.map(function (id) { var n = ITEM_NAV[id], t = CORTO[id] || n[1]; return '<a href="#/' + id + '" data-v="' + id + '" aria-label="' + esc(n[1]) + '">' + App.icono(n[2]) + letras(t) + "</a>"; }).join(""));
        $$(".lat-grupo > button").forEach(function (b) { b.addEventListener("click", function () {
          var g = b.parentNode; delete g.dataset.auto; abrirGrupo(g, g.classList.contains("cerrado")); moverMarcas(false);
          try { localStorage.setItem("sgsst_menu_" + App.st.sis, JSON.stringify($$(".lat-grupo:not(.cerrado):not([data-auto])").map(function (x) { return x.dataset.grupo; }))); } catch (_) {}
        }); });
      }
    }
    marcarNav(seccionDe(App.ruta()));
  };
  // En el celular cada fila de una tabla se lee como ficha: cada celda lleva el nombre de su columna.
  function etiquetarTablas(raiz) {
    $$(".tabla-wrap > table:not([data-fichas])", raiz).forEach(function (t) {
      t.dataset.fichas = ""; t.setAttribute("role", "table");
      var ths = $$("thead th", t).map(function (th) { return $(".solo-lectores", th) ? "" : th.textContent.trim(); });
      $$("thead, tbody", t).forEach(function (x) { x.setAttribute("role", "rowgroup"); });
      $$("tr", t).forEach(function (tr) { tr.setAttribute("role", "row"); Array.prototype.forEach.call(tr.children, function (c, k) { c.setAttribute("role", c.tagName === "TH" ? "columnheader" : "cell"); if (c.tagName === "TD" && k > 0 && ths[k]) c.dataset.t = c.dataset.rotulo || ths[k]; }); });
    });
  }
  App.ruta = function () { var p = location.hash.replace(/^#\/?/, "").split("?")[0].split("/"); return { id: p[0] || "inicio", args: p.slice(1) }; };
  App.ir = function (h) { location.hash = h; };
  var token = 0;
  async function enrutar(primera) {
    if (!App.st.listo) return;
    var r = App.ruta(), v = App.vistas[r.id], disp = App.sistemas();
    if (!v) { r = { id: "inicio", args: [] }; v = App.vistas.inicio; }
    if (r.id === "inicio" && disp.length === 1) { location.replace("#/" + disp[0]); return; }
    // Las secciones comunes conservan el menú del subsistema de donde vienes.
    var sis = SIS_DE[r.id] || (COMUNES.indexOf(r.id) >= 0 ? App.st.sis || (disp.indexOf(recordado()) >= 0 ? recordado() : disp[0]) : null);
    App.st.sis = sis || null; if (SIS_DE[r.id]) { try { localStorage.setItem("sgsst_sistema", sis); } catch (_) {} }
    App.ajustarNav();
    if (!App.st.empresa && r.id !== "empresa-nueva") { if (App.st.admin) { if (location.hash !== "#/empresa-nueva") return App.ir("#/empresa-nueva"); r = { id: "empresa-nueva", args: [] }; v = App.vistas["empresa-nueva"]; } }
    var rolSolo = !App.st.admin && (App.st.rol === "conductor" || App.st.rol === "trabajador");
    var hj = $("#hoja"); if (hj && hj.open) hj.close();
    var main = $("#contenido"), cont = document.createElement("div"); main.replaceChildren(cont);
    var mi = ++token;
    document.title = (NOMBRE_NAV[seccionDe(r)] || v.titulo || "Inicio") + (sis ? " · " + SISTEMAS[sis].nombre : "") + " · Integral SGSST";
    if (rolSolo) { cont.innerHTML = '<div class="cab"><h1>Esta es la app para líderes</h1></div><div class="panel">' + App.vacio("Tu rol es " + App.st.rol, "Para hacer tu inspección diaria usa la app del conductor: abre el vehículo, responde la lista de chequeo y firma.", '<a class="btn btn-primario" href="conductor/">Abrir app del conductor</a>') + "</div>"; return; }
    if (SIS_DE[r.id] && disp.indexOf(sis) < 0) { cont.innerHTML = '<div class="panel">' + App.vacio("Este sistema no está disponible para tu rol", SISTEMAS[sis].largo + " lo usan otras personas de tu empresa. Si necesitas entrar, pídelo al líder.", '<a class="btn" href="#/inicio">Volver al inicio</a>') + "</div>"; return; }
    cont.innerHTML = App.skeleton(5);
    try { await v.render(cont, r.args); }
    catch (e) { if (mi !== token) return; console.error(e); App.errorPanel(cont, e, function () { enrutar(); }); }
    if (mi === token && primera !== true) main.focus({ preventScroll: true });
  }
  App.recargar = function () { enrutar(true); };
  window.addEventListener("resize", function () { if ($("#lateral")) moverMarcas(false); });
  window.addEventListener("hashchange", function () {
    if (/^#\/demo-nivel/.test(location.hash) !== !!App.demo) return location.reload();
    if (!App.demo) enrutar();
  });

  // ---------- shell y sesión ----------
  function shell() {
    $("#app").innerHTML = '<header class="top"><a class="logo" href="#/inicio" aria-label="Integral SGSST by PascalIA, ir a Inicio"><img src="icono.svg" alt="" width="32" height="32"><span>Integral SGSST <small>by PascalIA</small></span></a><nav class="sis-cambio" aria-label="Sistemas" hidden></nav>' +
      '<div class="sel-empresa"><label for="sel-empresa" class="solo-lectores">Empresa activa</label><select id="sel-empresa"></select></div>' +
      '<div class="usuario"><span id="u-correo"></span><button class="btn btn-lig btn-peq" type="button" id="b-salir">' + App.icono("logout") + '<span class="solo-lectores">Cerrar sesión</span></button></div></header>' +
      '<nav class="lateral" id="lateral" aria-label="Secciones"><div class="lat-scroll"></div><ul class="lat-pie"></ul></nav>' +
      '<main class="principal" id="contenido" tabindex="-1"></main>' +
      '<nav class="nav-inf" aria-label="Accesos rápidos"><div class="inf-fondo" aria-hidden="true"><div class="inf-marca"><div class="joroba"></div></div></div><div class="inf-marca" aria-hidden="true"><div class="inf-disco"></div></div><button type="button" id="b-mas" aria-haspopup="dialog" aria-label="Más secciones">' + App.icono("more") + letras("Más") + "</button></nav>" +
      '<dialog class="hoja" id="hoja" aria-labelledby="hoja-t"><div class="hoja-cab"><h2 id="hoja-t">Secciones</h2><button class="btn btn-lig" type="button" id="hoja-x" aria-label="Cerrar menú">' + App.icono("x") + '</button></div><nav class="sis-cambio" aria-label="Cambiar de sistema" hidden></nav><nav class="hoja-cuerpo" aria-label="Secciones"></nav><div class="hoja-pie"><ul>' + listaNav(COMUNES) + '</ul><button class="btn" type="button" id="hoja-salir">' + App.icono("logout") + ' Cerrar sesión</button><p class="sec peq" id="hoja-correo"></p></div></dialog>';
    $("#u-correo").textContent = $("#hoja-correo").textContent = App.st.user.email || "";
    var hj = $("#hoja");
    $("#b-mas").addEventListener("click", function () { hj.showModal(); });
    $("#hoja-x").addEventListener("click", function () { hj.close(); });
    hj.addEventListener("click", function (ev) { if (ev.target === hj || ev.target.closest("a")) hj.close(); });
    $("#hoja-salir").addEventListener("click", function () { $("#b-salir").click(); });
    new MutationObserver(function () { etiquetarTablas($("#contenido")); }).observe($("#contenido"), { childList: true, subtree: true });
    $("#b-salir").addEventListener("click", async function () { await App.sb.auth.signOut(); location.hash = ""; location.reload(); });
    $("#sel-empresa").addEventListener("change", function (ev) {
      if (ev.target.value === "__nueva") { ev.target.value = App.empresaId() || ""; return App.ir("#/empresa-nueva"); }
      activarEmpresa(ev.target.value); enrutar(true);
    });
  }
  function pintarSelector() {
    var s = $("#sel-empresa"), st = App.st; if (!s) return;
    s.innerHTML = st.empresas.map(function (e) { return '<option value="' + esc(e.id) + '"' + (st.empresa && e.id === st.empresa.id ? " selected" : "") + ">" + esc(e.razon_social) + "</option>"; }).join("") + (st.admin ? '<option value="__nueva">+ Nueva empresa…</option>' : "");
    if (!st.empresas.length) s.innerHTML = '<option value="">Sin empresas</option>' + (st.admin ? '<option value="__nueva">+ Nueva empresa…</option>' : "");
  }
  function activarEmpresa(id) {
    var st = App.st; st.empresa = st.empresas.filter(function (e) { return e.id === id; })[0] || st.empresas[0] || null;
    if (st.empresa) { try { localStorage.setItem("sgsst_empresa", st.empresa.id); } catch (_) {} }
    var roles = st.empresa ? st.miembros.filter(function (x) { return x.empresa_id === st.empresa.id; }).map(function (x) { return x.rol; }) : [];
    st.roles = roles;
    var prio = ["lider", "especialista_sst", "psicologo", "gerente", "auditor", "conductor", "trabajador"];
    st.rol = prio.filter(function (r) { return roles.indexOf(r) >= 0; })[0] || (st.admin ? "lider" : null);
    document.body.dataset.rol = st.rol || "";
    st.convivencia = false; if (App.ajustarNav) App.ajustarNav();
    if (App.verificarConvivencia && st.empresa) App.verificarConvivencia();
  }
  App.refrescarEmpresa = async function () {
    var e = await App.q(App.sb.from("sgsst_empresas").select("*").eq("id", App.empresaId()).single());
    var i = App.st.empresas.findIndex(function (x) { return x.id === e.id; }); if (i >= 0) App.st.empresas[i] = e; else App.st.empresas.push(e);
    App.st.empresa = e; pintarSelector(); return e;
  };
  App.agregarEmpresa = function (e) { App.st.empresas.push(e); activarEmpresa(e.id); pintarSelector(); };

  function pantalla(html) { $("#app").innerHTML = html; }
  function sinVinculo() {
    pantalla('<main class="login-pag" id="contenido"><div class="login-caja panel"><div class="logo">Integral SGSST <small>by PascalIA</small></div><h1>Tu cuenta aún no está vinculada a una empresa</h1><p class="sec">Ingresaste como <strong>' + esc(App.st.user.email) + '</strong>, pero todavía no hay una empresa asociada a este correo. Pídele al líder de tu empresa que te agregue, o escríbenos a <a href="mailto:' + esc(CFG.CONTACTO) + '">' + esc(CFG.CONTACTO) + '</a> y lo resolvemos.</p><div class="acciones"><button class="btn" type="button" id="b-salir2">' + App.icono("logout") + " Cerrar sesión</button></div></div></main>");
    $("#b-salir2").addEventListener("click", async function () { await App.sb.auth.signOut(); location.reload(); });
  }
  function login(msg) {
    pantalla('<main class="login-pag" id="contenido"><form class="login-caja panel" id="f-login" novalidate><div class="logo">Integral SGSST <small>by PascalIA</small></div><h1>Ingresa a tu cuenta</h1><p class="sec">Seguridad vial y riesgo psicosocial de tu empresa, cada uno con sus propias herramientas.</p>' +
      '<div id="l-msg" aria-live="polite">' + (msg ? App.alerta("info", msg) : "") + "</div>" +
      App.campo({ id: "correo", etq: "Correo", tipo: "email", req: true, attrs: 'autocomplete="username"' }) + App.campo({ id: "clave", etq: "Contraseña", tipo: "password", req: true, attrs: 'autocomplete="current-password"' }) +
      '<button class="btn btn-primario" type="submit">Ingresar</button><button class="linkbtn" type="button" id="b-olvide">¿Olvidaste tu contraseña?</button>' +
      '<p class="peq sec" style="margin:0">¿Pruebas el cálculo de nivel sin cuenta? <a href="#/demo-nivel">Abre el asistente de nivel</a>.</p></form></main>');
    var f = $("#f-login"), m = $("#l-msg");
    function aviso(t, tipo) { m.innerHTML = App.alerta(tipo, t); }
    f.addEventListener("submit", async function (ev) {
      ev.preventDefault(); var correo = $("#c-correo").value.trim(), clave = $("#c-clave").value;
      if (!correo || !clave) return aviso("Escribe tu correo y tu contraseña.", "crit");
      var b = $('[type="submit"]', f); b.disabled = true; b.textContent = "Ingresando…";
      try { var r = await App.sb.auth.signInWithPassword({ email: correo, password: clave }); if (r.error) throw r.error; }
      catch (e) { aviso(/invalid login/i.test(e.message) ? "Correo o contraseña incorrectos. Revisa los datos o recupera tu contraseña." : App.msgError(e), "crit"); b.disabled = false; b.textContent = "Ingresar"; }
    });
    $("#b-olvide").addEventListener("click", async function () {
      var correo = $("#c-correo").value.trim(); if (!correo) { $("#c-correo").focus(); return aviso("Escribe tu correo arriba y vuelve a pulsar «¿Olvidaste tu contraseña?».", "info"); }
      var r = await App.sb.auth.resetPasswordForEmail(correo, { redirectTo: location.origin + location.pathname });
      aviso(r.error ? App.msgError(r.error) : "Si el correo está registrado, te enviamos un enlace para crear una contraseña nueva.", r.error ? "crit" : "ok");
    });
  }
  var DP = window.SgsstDosPasos;
  // Segundo paso del ingreso: la sesión ya existe, pero la base no entrega datos hasta escribir el código.
  function pedirCodigo() {
    if ($("#f-codigo")) return; // al volver de la app autenticadora no se borra lo escrito
    pantalla('<main class="login-pag" id="contenido"><form class="login-caja panel" id="f-codigo" novalidate><div class="logo">Integral SGSST <small>by PascalIA</small></div><h1>Verifica que eres tú</h1><p class="sec">Ingresas como <strong>' + esc(App.st.user.email) + '</strong>.</p><div id="l-msg" aria-live="polite"></div>' +
      App.campo({ id: "codigo", etq: "Código de verificación", req: true, ayuda: "Escribe los 6 dígitos que muestra tu app autenticadora.", attrs: 'inputmode="numeric" autocomplete="one-time-code" maxlength="7"' }) +
      '<button class="btn btn-primario" type="submit">Verificar</button><button class="linkbtn" type="button" id="b-otra">Usar otra cuenta</button><p class="peq sec" style="margin:0">¿Perdiste tu app autenticadora? Escríbenos a <a href="mailto:' + esc(CFG.CONTACTO) + '">' + esc(CFG.CONTACTO) + '</a>.</p></form></main>');
    var c = $("#c-codigo"), b = $('#f-codigo [type="submit"]'); c.focus();
    function aviso(t) { $("#l-msg").innerHTML = App.alerta("crit", t); }
    $("#b-otra").addEventListener("click", async function () { await App.sb.auth.signOut({ scope: "local" }); location.reload(); });
    $("#f-codigo").addEventListener("submit", async function (ev) {
      ev.preventDefault(); var cod = c.value.replace(/\D/g, "");
      if (cod.length !== 6) { aviso("Escribe los 6 dígitos de tu app autenticadora."); c.focus(); return; }
      b.disabled = true; b.textContent = "Verificando…";
      try { await DP.verificar(App.sb, cod); var s = await App.sb.auth.getSession(); if (!s.data.session) return login("Tu sesión venció. Ingresa de nuevo."); return entrar(s.data.session, true); }
      catch (e) { if (DP.esCodigoMalo(e)) { aviso(DP.CODIGO_MALO); c.value = ""; } else aviso(App.msgError(e)); b.disabled = false; b.textContent = "Verificar"; c.focus(); }
    });
  }
  function exigirDosPasos() {
    pantalla('<main class="login-pag" id="contenido"><div class="login-caja panel" id="exige" style="max-width:32rem"><div class="logo">Integral SGSST <small>by PascalIA</small></div><h1>Activa los dos pasos para continuar</h1><p>Como psicólogo puedes ver respuestas y resultados individuales de los trabajadores. Para proteger esos datos, tu ingreso necesita un código además de la contraseña.</p>' +
      '<div class="seg"><p>Necesitas una app autenticadora en tu celular, como Google Authenticator o Microsoft Authenticator.</p><div><button class="btn btn-primario" type="button" id="s-activar">Activar dos pasos</button></div><p class="peq sec">Tu cuenta es la misma en CuentaFácil: allá también te pediremos el código.</p></div>' +
      '<button class="linkbtn" type="button" id="b-otra">Usar otra cuenta</button></div></main>');
    $("#b-otra").addEventListener("click", async function () { await App.sb.auth.signOut({ scope: "local" }); location.reload(); });
    $("#s-activar").addEventListener("click", function () { App.activarDosPasos($("#exige"), this, { listo: function () { location.reload(); }, cancelar: exigirDosPasos }); });
  }
  function nuevaClave() {
    if ($("#f-clave")) return; // el evento y el arranque pueden pedir esta pantalla a la vez
    pantalla('<main class="login-pag" id="contenido"><form class="login-caja panel" id="f-clave" novalidate><div class="logo">Integral SGSST <small>by PascalIA</small></div><h1>Crea tu contraseña nueva</h1><div id="l-msg" aria-live="polite"></div><div id="caja-codigo" hidden>' +
      App.campo({ id: "codigo", etq: "Código de verificación", req: true, ayuda: "Tu cuenta tiene verificación en dos pasos. Escribe los 6 dígitos que muestra tu app autenticadora.", attrs: 'inputmode="numeric" autocomplete="one-time-code" maxlength="7"' }) + "</div>" +
      App.campo({ id: "nueva", etq: "Contraseña nueva", tipo: "password", req: true, ayuda: "Mínimo 8 caracteres.", attrs: 'minlength="8" autocomplete="new-password"' }) + '<button class="btn btn-primario" type="submit">Guardar contraseña</button></form></main>');
    var caja = $("#caja-codigo"), b = $('#f-clave [type="submit"]');
    function aviso(t) { $("#l-msg").innerHTML = App.alerta("crit", t); }
    // Fuera del evento de sesión: consultar Supabase dentro de él lo bloquea.
    setTimeout(function () { DP.falta(App.sb).then(function (si) { if (si) caja.hidden = false; }).catch(function () {}); }, 0);
    $("#f-clave").addEventListener("submit", async function (ev) {
      ev.preventDefault(); var v = $("#c-nueva").value, cod = $("#c-codigo").value.replace(/\D/g, "");
      if (!caja.hidden && cod.length !== 6) { aviso("Escribe los 6 dígitos de tu app autenticadora."); $("#c-codigo").focus(); return; }
      if (v.length < 8) { aviso("La contraseña debe tener al menos 8 caracteres."); $("#c-nueva").focus(); return; }
      b.disabled = true; b.textContent = "Guardando…";
      try {
        if (await DP.falta(App.sb)) {
          if (caja.hidden) { caja.hidden = false; $("#c-codigo").focus(); throw new Error("Escribe también el código de tu app autenticadora."); }
          await DP.verificar(App.sb, cod);
        }
        var r = await App.sb.auth.updateUser({ password: v }); if (r.error) throw r.error;
        history.replaceState(null, "", location.pathname + "#/inicio"); location.reload();
      } catch (e) {
        if (DP.esCodigoMalo(e)) { aviso(DP.CODIGO_MALO); $("#c-codigo").value = ""; $("#c-codigo").focus(); }
        else if (e.code === "same_password") aviso("La contraseña nueva debe ser distinta de la anterior.");
        else aviso(App.msgError(e));
        b.disabled = false; b.textContent = "Guardar contraseña";
      }
    });
  }

  async function entrar(sesion, verificada) {
    if (App.st.entrando || (!verificada && ($("#f-codigo") || $("#exige")))) return; App.st.entrando = true;
    App.st.user = sesion.user; App.st.listo = false;
    pantalla('<div class="login-pag" id="contenido">' + App.skeleton(4) + "</div>");
    if (!verificada && await DP.falta(App.sb).catch(function () { return false; })) { App.st.entrando = false; return pedirCodigo(); }
    try {
      var admin = await App.sb.rpc("sgsst_es_admin"); App.st.admin = admin.data === true;
      App.st.miembros = await App.q(App.sb.from("sgsst_miembros").select("empresa_id,user_id,rol,nombre,activo").eq("user_id", sesion.user.id).eq("activo", true)) || [];
      var emps;
      if (App.st.admin) emps = await App.q(App.sb.from("sgsst_empresas").select("*").order("razon_social"));
      else { var ids = App.st.miembros.map(function (m) { return m.empresa_id; }); emps = ids.length ? await App.q(App.sb.from("sgsst_empresas").select("*").in("id", ids).order("razon_social")) : []; }
      App.st.empresas = emps || [];
    } catch (e) { console.error(e); pantalla('<main class="login-pag"><div class="login-caja panel"><h1>No pudimos cargar tu cuenta</h1>' + App.alerta("crit", "Error al consultar tus datos", e.message) + '<button class="btn" id="b-r">Reintentar</button></div></main>'); App.st.entrando = false; $("#b-r").addEventListener("click", function () { entrar(sesion); }); return; }
    // El rol de psicólogo exige los dos pasos: sin ellos la base no entrega nada de ese rol.
    if (App.st.miembros.some(function (m) { return m.rol === "psicologo"; }) && await DP.sinSegundoPaso(App.sb)) { App.st.entrando = false; return exigirDosPasos(); }
    if (!App.st.admin && !App.st.empresas.length) { App.st.entrando = false; return sinVinculo(); }
    shell();
    var guardada = null; try { guardada = localStorage.getItem("sgsst_empresa"); } catch (_) {}
    activarEmpresa(guardada); pintarSelector(); App.st.listo = true; App.st.entrando = false; enrutar(true);
  }

  App.iniciar = async function () {
    if (/^#\/demo-nivel/.test(location.hash)) { App.demo = true; var v = App.vistas["empresa-nueva"]; document.body.setAttribute("data-demo", ""); pantalla('<header class="top"><a class="logo" href="#/">Integral SGSST <small>by PascalIA</small></a></header><main class="principal" id="contenido" tabindex="-1" style="margin:0 auto"></main>'); $("#app").style.display = "block"; document.title = "Asistente de nivel (demostración) · Integral SGSST"; return v.render($("#contenido"), [], { demo: true }); }
    var recuperando = /type=recovery/.test(location.hash);
    App.sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY);
    App.sb.auth.onAuthStateChange(function (ev, ses) {
      if (ev === "PASSWORD_RECOVERY") return nuevaClave();
      if (ev === "SIGNED_OUT") { App.st.listo = false; App.st.entrando = false; login(); }
      else if (ev === "SIGNED_IN" && !recuperando && (!App.st.user || App.st.user.id !== ses.user.id || !App.st.listo)) setTimeout(function () { entrar(ses); }, 0);
    });
    var s = await App.sb.auth.getSession();
    if (recuperando) return nuevaClave();
    if (s.data.session) entrar(s.data.session); else login();
  };
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a.saltar"); if (!a) return;
    ev.preventDefault(); var m = $("#contenido"); if (m) { m.setAttribute("tabindex", "-1"); m.focus(); }
  });
  document.addEventListener("DOMContentLoaded", function () { setTimeout(function () { App.iniciar().catch(function (e) { console.error(e); }); }, 0); });
  // Las vistas se cargan con "defer" antes de DOMContentLoaded.
})();
