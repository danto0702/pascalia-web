// PWA del conductor: inspección preoperacional con cola sin conexión (IndexedDB).
(function () {
  "use strict";
  var CFG = window.SGSST_CONFIG, $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function ic(n) { return '<svg class="i" aria-hidden="true" focusable="false"><use href="../iconos.svg#i-' + n + '"/></svg>'; }
  function hoy() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }); }
  function hora() { return new Date().toISOString(); }
  function uuid() { if (crypto.randomUUID) return crypto.randomUUID(); var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; var h = Array.prototype.map.call(b, function (x) { return x.toString(16).padStart(2, "0"); }).join(""); return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20); }
  function esRed(e) { return /failed to fetch|network|load failed|fetch/i.test(String((e && e.message) || e || "")); }
  var DP = window.SgsstDosPasos, raiz = $("#cd-app"), sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY);
  var S = { user: null, empresa: null, colab: null, vehiculos: [], plantillas: [], paso: "veh", veh: null, km: "", resp: {}, grupo: 0, alc: "", obs: "", firma: null, pendientes: 0, errores: [], resultado: null, sync: false };
  var TIPOS_V = { automovil: "Automóvil", camioneta: "Camioneta", campero: "Campero", motocicleta: "Motocicleta", bus: "Bus", buseta: "Buseta", microbus: "Microbús", camion: "Camión", ambulancia: "Ambulancia", bicicleta: "Bicicleta", otro: "Otro" };
  var PASOS = ["veh", "km", "lista", "alc", "obs", "firma"], ETQ = { veh: "Vehículo", km: "Kilometraje", lista: "Lista de chequeo", alc: "Alcoholemia", obs: "Observaciones", firma: "Firma" };

  // ---------- cola en IndexedDB ----------
  var dbp = null;
  function db() {
    if (!dbp) dbp = new Promise(function (ok, no) { var r = indexedDB.open("sgsst-conductor", 1); r.onupgradeneeded = function () { r.result.createObjectStore("cola", { keyPath: "origen_offline_id" }); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; });
    return dbp;
  }
  function tx(modo, fn) { return db().then(function (d) { return new Promise(function (ok, no) { var t = d.transaction("cola", modo), st = t.objectStore("cola"), rq = fn(st); t.oncomplete = function () { ok(rq && rq.result); }; t.onerror = t.onabort = function () { no(t.error); }; }); }); }
  var cola = { poner: function (x) { return tx("readwrite", function (s) { return s.put(x); }); }, todos: function () { return tx("readonly", function (s) { return s.getAll(); }); }, borrar: function (id) { return tx("readwrite", function (s) { return s.delete(id); }); } };
  async function contar() { try { var t = await cola.todos(); S.pendientes = t.length; S.errores = t.filter(function (x) { return x._error; }).map(function (x) { return x._error; }); } catch (_) { S.pendientes = 0; } pintarCola(); }
  function pintarCola() { var b = $("#cd-cola"); if (!b) return; b.hidden = S.pendientes === 0; b.innerHTML = ic("clock") + "Pendiente de sincronizar (" + S.pendientes + ")"; b.title = S.errores.length ? "Con error: " + S.errores[0] : ""; }
  async function sincronizar() {
    if (S.sync || !S.user) return; S.sync = true; var enviados = 0;
    try {
      var t = await cola.todos();
      // Si falta el código de dos pasos la base rechazaría los envíos: se dejan en la cola y se pide el código sin interrumpir una inspección.
      if (t.length && await DP.falta(sb)) { S.sync = false; if (S.paso === "veh" && navigator.onLine !== false) pantallaCodigo(); return; }
      for (var i = 0; i < t.length; i++) {
        var x = Object.assign({}, t[i]); delete x._error;
        var r = await sb.from("sgsst_inspecciones").insert(x);
        if (!r.error || r.error.code === "23505") { await cola.borrar(x.origen_offline_id); enviados++; }
        else if (esRed(r.error)) break;
        else { t[i]._error = r.error.message; await cola.poner(t[i]); }
      }
    } catch (_) {} S.sync = false; await contar(); if (enviados && S.resultado) { S.resultado.enviada = S.pendientes === 0; if (S.paso === "fin") pintar(); }
  }

  // ---------- caché de datos para trabajar sin conexión ----------
  function claveCache(uid) { return "sgsst_cd_" + uid; }
  async function cargarDatos() {
    var uid = S.user.id, m = await sb.from("sgsst_miembros").select("empresa_id,rol,nombre").eq("user_id", uid).eq("activo", true);
    if (m.error) throw m.error;
    if (!m.data.length) return false;
    var mem = m.data[0], eid = mem.empresa_id;
    var r = await Promise.all([sb.from("sgsst_empresas").select("id,razon_social").eq("id", eid).single(), sb.from("sgsst_vehiculos").select("id,placa,tipo,marca,linea,kilometraje,estado").eq("empresa_id", eid).eq("activo", true).order("placa"), sb.from("sgsst_inspeccion_plantillas").select("empresa_id,tipo_vehiculo,items").or("empresa_id.eq." + eid + ",empresa_id.is.null"), sb.from("sgsst_colaboradores").select("id,nombre").eq("empresa_id", eid).eq("user_id", uid).limit(1)]);
    for (var i = 0; i < r.length; i++) if (r[i].error) throw r[i].error;
    S.empresa = r[0].data; S.vehiculos = r[1].data || []; S.plantillas = r[2].data || []; S.colab = (r[3].data || [])[0] || null; S.rol = mem.rol;
    try { localStorage.setItem(claveCache(uid), JSON.stringify({ empresa: S.empresa, vehiculos: S.vehiculos, plantillas: S.plantillas, colab: S.colab, rol: S.rol })); } catch (_) {}
    return true;
  }
  function desdeCache(uid) { try { var c = JSON.parse(localStorage.getItem(claveCache(uid))); if (!c) return false; Object.assign(S, c); S.sinConexion = true; return true; } catch (_) { return false; } }

  // ---------- pantallas ----------
  function marco(cuerpo, pie) {
    raiz.innerHTML = '<header class="cd-top"><div><div class="logo">Integral SGSST <small>Conductor</small></div>' + (S.empresa ? '<div class="peq">' + esc(S.empresa.razon_social) + "</div>" : "") + '</div>' + (S.user ? '<button class="cd-salir" type="button" id="cd-salir">Salir</button>' : "") + '<button id="cd-cola" class="cd-cola" type="button" hidden></button></header><main id="cd-main" class="cd-main" tabindex="-1">' + cuerpo + "</main>" + (pie ? '<div class="cd-pie">' + pie + "</div>" : "");
    var b = $("#cd-cola"); if (b) b.addEventListener("click", function () { sincronizar(); });
    var s = $("#cd-salir"); if (s) s.addEventListener("click", async function () { if (S.pendientes && !confirm("Tienes " + S.pendientes + " inspecciones sin enviar. Si sales, siguen guardadas en este teléfono, pero tendrás que ingresar de nuevo para enviarlas. ¿Salir?")) return; await sb.auth.signOut(); location.reload(); });
    pintarCola();
  }
  function aviso(t, tipo) { return '<div class="alerta ' + tipo + '" role="' + (tipo === "crit" ? "alert" : "status") + '"><div><strong>' + esc(t) + "</strong></div></div>"; }
  function pantallaLogin(msg, tipo) {
    S.user = null;
    raiz.innerHTML = '<main id="cd-main" class="cd-main" tabindex="-1"><div class="logo" style="font-size:1.25rem">Integral SGSST <small>Conductor</small></div><h1>Ingresa para inspeccionar tu vehículo</h1><form id="f-l" novalidate style="display:grid;gap:1rem"><div id="l-msg" aria-live="polite">' + (msg ? aviso(msg, tipo || "info") : "") + '</div><div class="campo"><label for="l-c">Correo</label><input id="l-c" type="email" autocomplete="username" required></div><div class="campo"><label for="l-p">Contraseña</label><input id="l-p" type="password" autocomplete="current-password" required></div><button class="btn btn-primario btn-grande" type="submit">Ingresar</button><button class="linkbtn" type="button" id="b-ol" style="min-height:3rem">¿Olvidaste tu contraseña?</button></form></main>';
    var m = $("#l-msg");
    $("#f-l").addEventListener("submit", async function (ev) {
      ev.preventDefault(); var c = $("#l-c").value.trim(), p = $("#l-p").value; if (!c || !p) { m.innerHTML = aviso("Escribe tu correo y tu contraseña.", "crit"); return; }
      var b = $('[type="submit"]'); b.disabled = true; b.textContent = "Ingresando…";
      var r = await sb.auth.signInWithPassword({ email: c, password: p });
      if (r.error) { m.innerHTML = aviso(/invalid login/i.test(r.error.message) ? "Correo o contraseña incorrectos." : esRed(r.error) ? "Sin conexión. Conéctate para ingresar." : r.error.message, "crit"); b.disabled = false; b.textContent = "Ingresar"; }
    });
    $("#b-ol").addEventListener("click", async function () { var c = $("#l-c").value.trim(); if (!c) { $("#l-c").focus(); m.innerHTML = aviso("Escribe tu correo y vuelve a pulsar «¿Olvidaste tu contraseña?».", "info"); return; } var r = await sb.auth.resetPasswordForEmail(c, { redirectTo: new URL("../", location.href).href.split("#")[0] }); m.innerHTML = r.error ? aviso(r.error.message, "crit") : aviso("Si el correo está registrado, te enviamos un enlace para crear una contraseña nueva.", "ok"); });
  }
  // Segundo paso del ingreso para cuentas con verificación en dos pasos.
  function pantallaCodigo() {
    if ($("#f-cod")) return;
    raiz.innerHTML = '<main id="cd-main" class="cd-main" tabindex="-1"><div class="logo" style="font-size:1.25rem">Integral SGSST <small>Conductor</small></div><h1>Verifica que eres tú</h1><form id="f-cod" novalidate style="display:grid;gap:1rem"><div id="l-msg" aria-live="polite"></div><div class="campo"><label for="l-cod">Código de verificación</label><input id="l-cod" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required aria-describedby="l-cod-ay"><span class="ayuda" id="l-cod-ay">Escribe los 6 dígitos que muestra tu app autenticadora.</span></div><button class="btn btn-primario btn-grande" type="submit">Verificar</button><button class="linkbtn" type="button" id="b-otra" style="min-height:3rem">Usar otra cuenta</button></form></main>';
    var m = $("#l-msg"), c = $("#l-cod"), b = $('#f-cod [type="submit"]'); c.focus();
    $("#b-otra").onclick = async function () { await sb.auth.signOut({ scope: "local" }); location.reload(); };
    $("#f-cod").addEventListener("submit", async function (ev) {
      ev.preventDefault(); var cod = c.value.replace(/\D/g, "");
      if (cod.length !== 6) { m.innerHTML = aviso("Escribe los 6 dígitos de tu app autenticadora.", "crit"); c.focus(); return; }
      b.disabled = true; b.textContent = "Verificando…";
      try { await DP.verificar(sb, cod); return entrar(S.user, true); }
      catch (e) { m.innerHTML = aviso(DP.esCodigoMalo(e) ? DP.CODIGO_MALO : esRed(e) ? "Sin conexión. Conéctate para verificar el código." : e.message, "crit"); if (DP.esCodigoMalo(e)) c.value = ""; b.disabled = false; b.textContent = "Verificar"; c.focus(); }
    });
  }
  function sinEmpresa() { marco('<h1>Tu cuenta aún no está vinculada a una empresa</h1><p>Pídele al líder del PESV que te agregue, o escribe a <a href="mailto:' + esc(CFG.CONTACTO) + '">' + esc(CFG.CONTACTO) + "</a>.</p>"); }
  function progreso() { var i = PASOS.indexOf(S.paso); return '<div class="cd-prog"><span>Paso ' + (i + 1) + " de " + PASOS.length + ": " + ETQ[S.paso] + '</span><div class="barra" role="progressbar" aria-valuemin="1" aria-valuemax="' + PASOS.length + '" aria-valuenow="' + (i + 1) + '" aria-label="Progreso de la inspección"><span style="width:' + Math.round((i + 1) * 100 / PASOS.length) + '%"></span></div></div>'; }
  function tipoPlantilla() { return S.veh.tipo === "motocicleta" ? "motocicleta" : "general"; }
  function items() { var p = S.plantillas.filter(function (x) { return x.tipo_vehiculo === tipoPlantilla(); }).sort(function (a, b) { return (a.empresa_id ? 0 : 1) - (b.empresa_id ? 0 : 1); })[0]; return (p && p.items) || []; }
  function grupos() { var g = [], idx = {}; items().forEach(function (it) { var k = it.grupo || "General"; if (!(k in idx)) { idx[k] = g.length; g.push({ nombre: k, items: [] }); } g[idx[k]].items.push(it); }); return g; }

  function pintar() {
    if (S.paso === "veh") return pVeh(); if (S.paso === "km") return pKm(); if (S.paso === "lista") return pLista(); if (S.paso === "alc") return pAlc();
    if (S.paso === "obs") return pObs(); if (S.paso === "firma") return pFirma(); return pFin();
  }
  function ir(p) { S.paso = p; pintar(); var m = $("#cd-main"); if (m) { m.focus({ preventScroll: true }); window.scrollTo(0, 0); } }

  function pVeh() {
    var h = progreso() + "<h1>¿Qué vehículo vas a usar?</h1>" + (S.sinConexion ? '<p class="cd-offline">Sin conexión: usando la lista guardada en este teléfono.</p>' : "");
    if (!S.colab) h += aviso("Tu usuario no está registrado como colaborador. Puedes inspeccionar, pero pídele al líder que te registre.", "prox");
    h += S.vehiculos.length ? '<div class="cd-veh">' + S.vehiculos.map(function (v, i) { var ok = v.estado === "operativo"; return '<button type="button" data-i="' + i + '"' + (ok ? "" : ' aria-disabled="true"') + "><span><strong>" + esc(v.placa) + '</strong><br><span class="cd-aviso">' + esc([TIPOS_V[v.tipo] || v.tipo, v.marca, v.linea].filter(Boolean).join(" · ")) + "</span></span>" + (ok ? '<span class="chip c-ok">' + ic("check") + "Operativo</span>" : '<span class="chip c-crit">' + ic("lock") + esc(v.estado === "bloqueado" ? "Bloqueado" : v.estado === "mantenimiento" ? "En taller" : "Inactivo") + "</span>") + "</button>"; }).join("") + "</div>" : '<div class="panel"><h2>Tu empresa aún no tiene vehículos</h2><p>Pídele al líder del PESV que registre la flota.</p></div>';
    marco(h);
    $$(".cd-veh button").forEach(function (b) { b.addEventListener("click", function () { if (b.getAttribute("aria-disabled")) return alert("Este vehículo no está operativo. Elige otro o avisa al líder del PESV."); S.veh = S.vehiculos[Number(b.dataset.i)]; S.km = S.veh.kilometraje || ""; S.resp = {}; S.grupo = 0; ir("km"); }); });
  }
  function pKm() {
    marco(progreso() + "<h1>Kilometraje de " + esc(S.veh.placa) + '</h1><div class="campo"><label for="km">Lee el tablero y escribe el kilometraje</label><input id="km" type="number" inputmode="numeric" min="0" step="1" value="' + esc(S.km) + '" required aria-describedby="km-ay"><span class="ayuda" id="km-ay">' + (S.veh.kilometraje ? "Último registrado: " + new Intl.NumberFormat("es-CO").format(S.veh.kilometraje) + " km." : "") + '</span></div><div id="km-err" aria-live="polite"></div>',
      '<button class="btn" type="button" id="atras">Atrás</button><button class="btn btn-primario" type="button" id="sig">Siguiente</button>');
    $("#atras").onclick = function () { ir("veh"); };
    $("#sig").onclick = function () { var v = $("#km").value; if (v === "" || Number(v) < 0) { $("#km-err").innerHTML = aviso("Escribe el kilometraje del tablero.", "crit"); $("#km").focus(); return; } S.km = v; if (!items().length) { $("#km-err").innerHTML = aviso("Tu empresa aún no tiene lista de chequeo para este tipo de vehículo (" + tipoPlantilla() + "). Avisa al líder del PESV.", "crit"); return; } S.grupo = 0; ir("lista"); };
  }
  function pLista() {
    var G = grupos(), g = G[S.grupo], falta = g.items.filter(function (it) { return !S.resp[it.codigo]; }).length, ult = S.grupo === G.length - 1;
    var h = progreso() + '<div class="cd-prog"><span>Grupo ' + (S.grupo + 1) + " de " + G.length + "</span></div><h1>" + esc(g.nombre) + "</h1>" + g.items.map(function (it) {
      var r = S.resp[it.codigo], nm = "r-" + it.codigo;
      return '<div class="cd-item' + (it.critico ? " critico" : "") + '" role="group" aria-labelledby="' + nm + '"><p id="' + nm + '">' + esc(it.texto) + (it.critico ? ' <span class="chip c-crit">' + ic("alert") + "Crítico: si falla, no sales</span>" : "") + '</p><div class="cd-resp">' +
        [["ok", "Bien", "check"], ["falla", "Falla", "x"], ["na", "No aplica", "ban"]].map(function (o) { return '<button type="button" data-c="' + esc(it.codigo) + '" data-r="' + o[0] + '" aria-pressed="' + (r === o[0]) + '">' + ic(o[2]) + "<span>" + o[1] + "</span></button>"; }).join("") + "</div></div>";
    }).join("") + '<p class="cd-aviso" aria-live="polite" id="falta">' + (falta ? "Faltan " + falta + " por responder en este grupo." : "Grupo completo.") + "</p>";
    var y = window.scrollY; marco(h, '<button class="btn" type="button" id="atras">Atrás</button><button class="btn btn-primario" type="button" id="sig"' + (falta ? ' aria-disabled="true"' : "") + ">" + (ult ? "Seguir" : "Siguiente grupo") + "</button>"); window.scrollTo(0, y);
    $$(".cd-resp button").forEach(function (b) { b.addEventListener("click", function () { S.resp[b.dataset.c] = b.dataset.r; var f = b; pintar(); var n = $('[data-c="' + CSS.escape(b.dataset.c) + '"][data-r="' + b.dataset.r + '"]'); if (n) n.focus({ preventScroll: true }); }); });
    $("#atras").onclick = function () { if (S.grupo > 0) { S.grupo--; pintar(); window.scrollTo(0, 0); } else ir("km"); };
    $("#sig").onclick = function () { if (falta) { $("#falta").style.color = "var(--crit)"; $("#falta").style.fontWeight = "700"; var p = g.items.filter(function (it) { return !S.resp[it.codigo]; })[0]; var b = $('[data-c="' + CSS.escape(p.codigo) + '"]'); if (b) b.focus(); return; } if (ult) ir("alc"); else { S.grupo++; pintar(); window.scrollTo(0, 0); } };
  }
  function pAlc() {
    marco(progreso() + '<h1>Prueba de alcoholemia</h1><fieldset class="opciones-radio"><legend class="solo-lectores">Resultado de la prueba</legend>' + [["negativa", "Negativa", "La prueba salió en cero."], ["positiva", "Positiva", "Hay alcohol en la prueba. No debes conducir."], ["no_realizada", "No se realizó", "No hubo prueba hoy."]].map(function (o) { return '<label class="opcion" style="min-height:3.5rem;border-width:2px"><input type="radio" name="alc" value="' + o[0] + '"' + (S.alc === o[0] ? " checked" : "") + '><div><strong style="font-size:1.125rem">' + o[1] + "</strong><span>" + o[2] + "</span></div></label>"; }).join("") + '</fieldset><div id="a-err" aria-live="polite"></div>',
      '<button class="btn" type="button" id="atras">Atrás</button><button class="btn btn-primario" type="button" id="sig">Siguiente</button>');
    $("#atras").onclick = function () { S.grupo = grupos().length - 1; ir("lista"); };
    $("#sig").onclick = function () { var c = $('input[name="alc"]:checked'); if (!c) { $("#a-err").innerHTML = aviso("Elige el resultado de la prueba.", "crit"); return; } S.alc = c.value; ir("obs"); };
  }
  function pObs() {
    marco(progreso() + '<h1>Observaciones</h1><div class="campo"><label for="obs">Algo más que debamos saber (opcional)</label><textarea id="obs" rows="5">' + esc(S.obs) + "</textarea></div>", '<button class="btn" type="button" id="atras">Atrás</button><button class="btn btn-primario" type="button" id="sig">Siguiente</button>');
    $("#atras").onclick = function () { S.obs = $("#obs").value; ir("alc"); }; $("#sig").onclick = function () { S.obs = $("#obs").value.trim(); ir("firma"); };
  }
  function pFirma() {
    marco(progreso() + '<h1>Firma</h1><p>Firma con el dedo para confirmar que las respuestas son verdaderas.</p><canvas id="fm" class="cd-firma" aria-label="Espacio para firmar con el dedo"></canvas><div class="acciones"><button class="btn" type="button" id="borra">' + ic("refresh") + ' Borrar y firmar de nuevo</button></div><div id="f-err" aria-live="polite"></div>', '<button class="btn" type="button" id="atras">Atrás</button><button class="btn btn-primario" type="button" id="sig">Enviar inspección</button>');
    var cv = $("#fm"), dpr = window.devicePixelRatio || 1, r = cv.getBoundingClientRect(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    var cx = cv.getContext("2d"); cx.scale(dpr, dpr); cx.lineWidth = 3; cx.lineCap = "round"; cx.lineJoin = "round"; cx.strokeStyle = "#1F1F1F"; var dib = false, ult = null;
    function pt(e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
    cv.addEventListener("pointerdown", function (e) { e.preventDefault(); cv.setPointerCapture(e.pointerId); ult = pt(e); cx.beginPath(); cx.moveTo(ult[0], ult[1]); cx.lineTo(ult[0] + .1, ult[1] + .1); cx.stroke(); dib = true; S.firmaTrazo = true; });
    cv.addEventListener("pointermove", function (e) { if (!ult) return; var p = pt(e); cx.beginPath(); cx.moveTo(ult[0], ult[1]); cx.lineTo(p[0], p[1]); cx.stroke(); ult = p; });
    ["pointerup", "pointercancel"].forEach(function (n) { cv.addEventListener(n, function () { ult = null; }); });
    S.firmaTrazo = false;
    $("#borra").onclick = function () { cx.clearRect(0, 0, r.width, r.height); S.firmaTrazo = false; };
    $("#atras").onclick = function () { ir("obs"); };
    $("#sig").onclick = function () {
      if (!S.firmaTrazo) { $("#f-err").innerHTML = aviso("Falta tu firma. Dibújala en el recuadro.", "crit"); return; }
      var o = document.createElement("canvas"); o.width = 600; o.height = Math.round(600 * cv.height / cv.width); var c2 = o.getContext("2d"); c2.fillStyle = "#fff"; c2.fillRect(0, 0, o.width, o.height); c2.drawImage(cv, 0, 0, o.width, o.height); S.firma = o.toDataURL("image/png"); enviar();
    };
  }
  async function enviar() {
    var b = $("#sig"); if (b) { b.disabled = true; b.textContent = "Guardando…"; }
    var its = items(), criticas = its.filter(function (it) { return it.critico && S.resp[it.codigo] === "falla"; }), fallas = its.filter(function (it) { return S.resp[it.codigo] === "falla"; });
    var reg = { empresa_id: S.empresa.id, vehiculo_id: S.veh.id, conductor_id: S.colab ? S.colab.id : null, fecha: hoy(), hora: hora(), kilometraje: Number(S.km), respuestas: S.resp, observaciones: S.obs || null, alcoholemia: S.alc, firma: S.firma, creado_por: S.user.id, origen_offline_id: uuid() };
    S.resultado = { noApto: criticas.length > 0 || S.alc === "positiva", criticas: criticas, fallas: fallas, alc: S.alc, enviada: false };
    try { await cola.poner(reg); } catch (e) { S.resultado.sinCola = true; }
    S.paso = "fin"; await contar(); await sincronizar();
    if (S.resultado.sinCola) { var r = await sb.from("sgsst_inspecciones").insert(reg); S.resultado.enviada = !r.error; S.resultado.errorEnvio = r.error && r.error.message; }
    else S.resultado.enviada = !(await cola.todos().catch(function () { return []; })).some(function (x) { return x.origen_offline_id === reg.origen_offline_id; });
    pintar(); var m = $("#cd-main"); if (m) m.focus(); window.scrollTo(0, 0);
  }
  function pFin() {
    var r = S.resultado, h;
    var estado = r.enviada ? '<p class="cd-aviso">' + ic("check") + " Inspección enviada.</p>" : '<p class="cd-aviso" style="color:var(--prox);font-weight:700">' + ic("clock") + " Guardada en este teléfono. Se enviará sola cuando vuelva la conexión." + (r.errorEnvio ? " " + esc(r.errorEnvio) : "") + "</p>";
    if (r.noApto) {
      var causas = r.criticas.map(function (it) { return it.texto; }).concat(r.alc === "positiva" ? ["Alcoholemia positiva"] : []);
      h = '<div class="cd-resultado no-apto" role="alert"><h1>Vehículo NO apto</h1><p>No inicies el recorrido. ' + (r.enviada ? "Se notificó al líder del PESV." : "Se notificará al líder del PESV apenas se envíe la inspección.") + '</p><ul style="margin:.25rem 0 0;padding-left:1.2rem">' + causas.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul></div>";
    } else h = '<div class="cd-resultado apto" role="status"><h1>Vehículo apto</h1><p>' + (r.fallas.length ? "Tiene " + r.fallas.length + " falla" + (r.fallas.length > 1 ? "s" : "") + " no crítica" + (r.fallas.length > 1 ? "s" : "") + ": avisa para repararlas pronto." : "No hay fallas. Buen recorrido.") + "</p></div>";
    marco(h + estado, '<button class="btn btn-primario" type="button" id="otra">Inspeccionar otro vehículo</button>');
    $("#otra").onclick = function () { S.veh = null; S.resp = {}; S.alc = ""; S.obs = ""; S.firma = null; S.resultado = null; ir("veh"); sincronizar(); };
  }

  // ---------- arranque ----------
  async function entrar(user, verificada) {
    S.user = user;
    // Sin internet se sigue con lo guardado en el teléfono; el código se pide al volver la conexión.
    if (!verificada && navigator.onLine !== false && await DP.falta(sb).catch(function () { return false; })) return pantallaCodigo();
    marco(App_sk()); await contar();
    var ok = false;
    try { ok = await cargarDatos(); S.sinConexion = false; }
    catch (e) { if (esRed(e) && desdeCache(user.id)) ok = true; else { marco(aviso("No pudimos cargar tus datos: " + e.message, "crit") + '<button class="btn" id="r">Reintentar</button>'); $("#r").onclick = function () { entrar(user); }; return; } }
    if (!ok) { marco(""); return sinEmpresa(); }
    ir("veh"); sincronizar();
  }
  function App_sk() { return '<div class="sk alto" role="status" aria-label="Cargando"><i></i><i></i><i></i></div>'; }
  async function iniciar() {
    sb.auth.onAuthStateChange(function (ev, ses) { if (ev === "SIGNED_IN" && ses && (!S.user || S.user.id !== ses.user.id)) setTimeout(function () { entrar(ses.user); }, 0); if (ev === "SIGNED_OUT") pantallaLogin(); });
    var s = await sb.auth.getSession();
    if (s.data.session) entrar(s.data.session.user); else pantallaLogin();
  }
  window.addEventListener("online", sincronizar);
  document.addEventListener("click", function (ev) { var a = ev.target.closest && ev.target.closest("a.saltar"); if (a) { ev.preventDefault(); var m = $("#cd-main"); if (m) m.focus(); } });
  if ("serviceWorker" in navigator) window.addEventListener("load", function () { navigator.serviceWorker.register("../sw.js").catch(function () {}); });
  iniciar();
})();
