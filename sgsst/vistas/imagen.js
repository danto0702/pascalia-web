// Imagen corporativa: logotipos, encabezado, pie de página y control de los documentos del PESV.
(function () {
  "use strict";
  var App = window.App, esc = App.esc, $ = App.$, $$ = App.$$;
  var IMG = [["logo", "Logotipo principal", "Sale a la izquierda del encabezado. Mejor en PNG con fondo transparente.", 600, 300], ["logo2", "Segundo logotipo (opcional)", "Un sello de calidad, la entidad que te vigila o un aliado.", 600, 300], ["enc_img", "Membrete superior (opcional)", "Una franja ancha, si tu empresa ya tiene papelería. Sale encima del encabezado.", 1600, 320], ["pie_img", "Membrete inferior (opcional)", "La franja que cierra la hoja.", 1600, 320]];
  // Todo pasa por un lienzo: queda del tamaño justo y sin código ni metadatos (también los SVG).
  function reducir(file, w, h) {
    return new Promise(function (ok, no) {
      if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) return no(new Error("Usa una imagen PNG, JPG, WebP o SVG."));
      if (file.size > 8e6) return no(new Error("La imagen pesa más de 8 MB. Usa una más liviana."));
      var u = URL.createObjectURL(file), im = new Image();
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error("No pudimos leer esa imagen. Prueba con un PNG.")); };
      im.onload = function () {
        var iw = im.naturalWidth || w, ih = im.naturalHeight || h, e = Math.min(w / iw, h / ih); if (file.type !== "image/svg+xml") e = Math.min(1, e);
        var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(iw * e)); c.height = Math.max(1, Math.round(ih * e)); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        var d = c.toDataURL("image/png"); [0.9, 0.75, 0.6].forEach(function (q) { if (d.length > 330000) d = c.toDataURL("image/webp", q); });
        if (d.length > 330000) return no(new Error("La imagen sigue siendo muy pesada. Usa una con menos detalle.")); ok(d);
      };
      im.src = u;
    });
  }
  App.registrar("imagen", {
    titulo: "Imagen corporativa",
    async render(el) {
      var e = App.st.empresa, r = await Promise.all([App.q(App.sb.from("sgsst_imagen").select("*").eq("empresa_id", e.id).maybeSingle()), App.q(App.sb.from("sgsst_colaboradores").select("nombre,cargo").eq("empresa_id", e.id).eq("activo", true).limit(1000)), App.q(App.sb.from("sgsst_pasos_datos").select("paso,contenido").eq("empresa_id", e.id).eq("paso", 1).maybeSingle())]);
      var fila = r[0], im = Object.assign({}, fila ? fila.contenido : { nombre: e.razon_social, direccion: [e.direccion, e.municipio].filter(Boolean).join(", "), telefono: e.telefono || "", aprueba: e.representante_legal || "", aprueba_cargo: e.representante_legal ? "Representante legal" : "" }), l = (r[2] && r[2].contenido) || {}, dis = !App.puedeEscribir();
      if (!fila && l.nombre) { im.elabora = l.nombre; im.elabora_cargo = l.cargo || ""; }
      function c(k, etq, o) { return App.campo(Object.assign({ id: "i-" + k, nombre: k, etq: etq, valor: im[k], dis: dis }, o || {})); }
      el.innerHTML = '<div class="cab"><div><h1>Imagen corporativa</h1><p>Con esto salen todos los documentos del plan: logotipos, encabezado, pie de página y códigos.</p></div></div><div class="imagen-pag"><form id="f-im" novalidate><section class="panel"><h2>Logotipos y membrete</h2><div class="logos">' +
        IMG.map(function (g) { return '<div class="logo-c"><strong id="lt-' + g[0] + '">' + g[1] + '</strong><div class="logo-v" id="v-' + g[0] + '"></div><span class="ayuda">' + g[2] + "</span>" + (dis ? "" : '<div class="acciones"><label class="btn btn-peq"><input type="file" class="solo-lectores" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-img="' + g[0] + '" aria-labelledby="lt-' + g[0] + '">Elegir imagen</label><button class="btn btn-lig btn-peq" type="button" data-sin="' + g[0] + '">Quitar</button></div>') + "</div>"; }).join("") + "</div></section>" +
        '<section class="panel"><h2>Encabezado</h2><div class="form-rej">' + c("nombre", "Nombre de la empresa en los documentos", { req: true, ancho: true }) + c("sistema", "Sistema o proceso", { req: true, ayuda: "Ejemplo: Gestión de Seguridad y Salud en el Trabajo." }) + c("prefijo", "Prefijo de los códigos", { req: true, attrs: 'maxlength="20"', ayuda: "Ejemplo: SST-PESV. El paso 3 sale como SST-PESV-03." }) + c("color", "Color de tu marca", { tipo: "color", valor: im.color || "#1f1f1f", ayuda: "Se usa en líneas y títulos." }) + "</div></section>" +
        '<section class="panel"><h2>Pie de página</h2><div class="form-rej">' + c("direccion", "Dirección", { req: true }) + c("telefono", "Teléfono", { req: true, tipo: "tel" }) + c("correo", "Correo", { req: true, tipo: "email" }) + c("web", "Página web") + c("lema", "Lema") + c("pie", "Texto legal o institucional", { ayuda: "Ejemplo: Vigilado Supersalud. Documento controlado." }) + "</div></section>" +
        '<section class="panel"><h2>Control de documentos</h2><p class="sec">Aparece al final de cada documento.</p><div class="form-rej">' + [["elabora", "Elabora"], ["revisa", "Revisa"], ["aprueba", "Aprueba"]].map(function (y) { return c(y[0], y[1], { req: true, attrs: 'list="lista-im" autocomplete="off"' }) + c(y[0] + "_cargo", "Cargo de quien " + y[1].toLowerCase()); }).join("") + "</div>" + '<h3>Profesional en SST que avala</h3><p class="sec">Firma al final de cada documento. Debe tener licencia vigente en Seguridad y Salud en el Trabajo.</p><div class="form-rej">' + c("sst", "Nombre del profesional", { req: true, attrs: 'list="lista-im" autocomplete="off"' }) + c("sst_titulo", "Título", { ayuda: "Ejemplo: Profesional en SST, especialista en SST." }) + c("sst_lic", "Número de licencia en SST", { req: true, attrs: 'maxlength="60"' }) + c("sst_exp", "Quién la expidió y cuándo", { ayuda: "Ejemplo: Secretaría de Salud, 10 de marzo de 2024." }) + '</div><datalist id="lista-im">' + (r[1] || []).map(function (p) { return '<option value="' + esc(p.nombre) + '">' + esc(p.cargo || "") + "</option>"; }).join("") + "</datalist></section>" + (dis ? "" : '<div class="acciones"><button class="btn btn-primario" type="submit">Guardar imagen corporativa</button></div>') + '</form><aside aria-label="Vista previa"><h2>Así se ve</h2><div id="vista"></div></aside></div>';
      var f = $("#f-im", el), sucio = false;
      function leer() { return Object.assign({}, im, App.leer(f)); }
      function ver() {
        IMG.forEach(function (g) { var u = App.imagenSegura(im[g[0]]); $("#v-" + g[0], el).innerHTML = u ? '<img src="' + u + '" alt="Vista de: ' + esc(g[1]) + '">' : '<span class="sec">Sin imagen</span>'; var q = $('[data-sin="' + g[0] + '"]', el); if (q) q.hidden = !u; });
        var z = dis ? im : leer(); $("#vista", el).innerHTML = App.pintarDocumento({ titulo: "Política de Seguridad Vial", codigo: (z.prefijo || "PESV") + "-03", imagen: z, empresa: { razon_social: e.razon_social, nit: e.nit }, bloques: [["h", "Título de ejemplo"], ["p", "Este párrafo muestra cómo se ve el texto de un documento con la imagen de tu empresa."]] }, { version: "1", fecha: App.fecha(App.hoy()) });
      }
      ver(); if (dis) return;
      f.addEventListener("input", function (ev) { if (ev.target.type !== "file") { sucio = true; ver(); } });
      f.addEventListener("change", async function (ev) {
        var t = ev.target; if (t.type === "file") { if (!t.files[0]) return; var g = IMG.filter(function (y) { return y[0] === t.dataset.img; })[0]; try { im[g[0]] = await reducir(t.files[0], g[3], g[4]); sucio = true; ver(); } catch (er) { App.toast(er.message, true); } t.value = ""; return; }
        if (/^(elabora|revisa|aprueba)$/.test(t.name)) { var p = (r[1] || []).filter(function (y) { return y.nombre === t.value; })[0], q = $('[name="' + t.name + '_cargo"]', f); if (p && p.cargo && !q.value) { q.value = p.cargo; ver(); } }
      });
      f.addEventListener("click", function (ev) { var b = ev.target.closest("[data-sin]"); if (b) { delete im[b.dataset.sin]; sucio = true; ver(); } });
      f.addEventListener("submit", async function (ev) {
        ev.preventDefault(); var old = $(".err-form", f); if (old) old.remove(); if (!App.validar(f)) return; var b = $('[type="submit"]', f), z = leer(); b.disabled = true; Object.keys(z).forEach(function (k) { if (z[k] == null || z[k] === "") delete z[k]; });
        try {
          var g = fila ? await App.q(App.sb.from("sgsst_imagen").update({ contenido: z }).eq("id", fila.id).eq("revision", fila.revision).select()) : await App.q(App.sb.from("sgsst_imagen").insert({ empresa_id: e.id, contenido: z }).select());
          if (!g || !g.length) throw new Error("Otra persona cambió la imagen mientras la editabas. Recarga la página."); fila = g[0]; im = Object.assign({}, fila.contenido); sucio = false; App.toast(im.logo ? "Imagen corporativa guardada." : "Guardado. Falta el logotipo principal.");
        } catch (er) { App.toast(er.message, true); } b.disabled = false;
      });
      window.addEventListener("beforeunload", function g(ev) { if (!document.contains(f)) return window.removeEventListener("beforeunload", g); if (sucio) { ev.preventDefault(); ev.returnValue = ""; } });
    }
  });
})();
