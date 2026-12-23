/* Seguridad de la cuenta: activar, respaldar y quitar la verificación en dos pasos.
   La cuenta es la misma en todos los productos de PascalIA que usan este ingreso. */
(function () {
  "use strict";
  var App = window.App, esc = App.esc, $ = App.$, DP = window.SgsstDosPasos, NOMBRE = "Integral SGSST";
  function mfa() { return App.sb.auth.mfa; }
  async function datos(p) { var r = await p; if (r.error) throw r.error; return r.data; }

  App.registrar("seguridad", {
    titulo: "Seguridad de la cuenta",
    async render(el) {
      var lista = (await datos(mfa().listFactors())).totp || [], activa = lista.length > 0;
      el.innerHTML = '<div class="cab"><div><h1>Seguridad de la cuenta</h1><p>Protege tu ingreso con un código que solo aparece en tu celular.</p></div></div>' +
        '<section class="panel seg" aria-labelledby="s-t"><div class="seg-cab"><h2 id="s-t">Verificación en dos pasos</h2>' + (activa ? App.chip("c-ok", "Activa", "check") : App.chip("c-prox", "Inactiva", "clock")) + "</div>" +
        (activa ? "<p>Al ingresar te pedimos tu contraseña y el código de tu app autenticadora.</p>" +
          '<ul class="lista">' + lista.map(function (f, i) { return "<li><div><strong>" + esc(f.friendly_name || "App autenticadora " + (i + 1)) + '</strong><div class="sec peq">Activada el ' + App.fecha(String(f.created_at).slice(0, 10)) + '</div></div><button class="btn btn-peq" type="button" data-quitar="' + esc(f.id) + '" aria-label="Quitar ' + esc(f.friendly_name || "app autenticadora " + (i + 1)) + '">Quitar</button></li>'; }).join("") + "</ul>" +
          (lista.length === 1 ? App.alerta("info", "Agrega un respaldo", "Si pierdes el celular no podrás ingresar. Registra otra app autenticadora en un segundo dispositivo.") : "") +
          '<div><button class="btn' + (lista.length === 1 ? " btn-primario" : "") + '" type="button" id="s-activar">Agregar otro dispositivo</button></div>'
          : "<p>Además de tu contraseña, te pediremos un código de 6 dígitos que cambia cada 30 segundos. Así nadie entra aunque conozca tu contraseña.</p>" +
          "<p>Necesitas una app autenticadora en tu celular, como Google Authenticator o Microsoft Authenticator.</p>" +
          '<div><button class="btn btn-primario" type="button" id="s-activar">Activar dos pasos</button></div>') +
        '<p class="peq sec">Tu cuenta es la misma en los productos de PascalIA que usan este correo y contraseña, como CuentaFácil: lo que cambies aquí también aplica allá.</p></section>';
      $("#s-activar", el).addEventListener("click", function () { activar(el, this, { listo: App.recargar, cancelar: App.recargar }); });
      App.$$("[data-quitar]", el).forEach(function (b) { b.addEventListener("click", function () { quitar(b.dataset.quitar, lista.length === 1); }); });
    }
  });

  // o.listo y o.cancelar: qué hacer al terminar. La usan esta vista y la pantalla obligatoria del psicólogo.
  App.activarDosPasos = activar;
  async function activar(el, boton, o) {
    boton.disabled = true; boton.textContent = "Preparando…";
    var f;
    try {
      // Borra solo los intentos nuestros que quedaron a medias.
      var todos = (await datos(mfa().listFactors())).all || [];
      for (var i = 0; i < todos.length; i++) if (todos[i].status !== "verified" && String(todos[i].friendly_name || "").indexOf(NOMBRE) === 0) await mfa().unenroll({ factorId: todos[i].id });
      f = await datos(mfa().enroll({ factorType: "totp", issuer: "PascalIA", friendlyName: NOMBRE + " · " + new Date().toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "medium" }) }));
    } catch (e) { App.toast(App.msgError(e), true); o.cancelar(); return; }
    var clave = f.totp.secret, svg = f.totp.qr_code.replace(/^data:image\/svg\+xml;utf-8,/, "");
    var sec = $(".seg", el);
    sec.innerHTML = '<h2 id="s-t" tabindex="-1">Conecta tu app autenticadora</h2><ol class="seg-pasos"><li><h3>Agrega la cuenta en tu app</h3>' +
      '<p class="seg-pc">Abre la app autenticadora en tu celular y escanea este código.</p><p class="seg-movil">Si la app autenticadora está en este mismo celular, ábrela con el botón. Si está en otro, escanea el código.</p>' +
      '<div class="seg-movil"><a class="btn" id="s-abrir">Abrir mi app autenticadora</a></div><img class="seg-qr" alt="Código QR para conectar la app autenticadora" width="200" height="200">' +
      '<p class="peq">¿No puedes escanearlo? Escribe esta clave en la app:</p><div class="seg-clave"><code>' + esc(clave.replace(/(.{4})/g, "$1 ").trim()) + '</code><button class="btn btn-peq" type="button" id="s-copiar">Copiar clave</button></div><p class="peq sec">No compartas el código ni la clave: con ellos se generan tus códigos.</p></li>' +
      '<li><h3>Escribe el código que muestra</h3><form id="s-form" novalidate><div id="s-msg" aria-live="polite"></div>' +
      App.campo({ id: "codigo", etq: "Código de 6 dígitos", req: true, attrs: 'inputmode="numeric" autocomplete="one-time-code" maxlength="7"' }) +
      '<p class="peq sec">Al confirmar se cerrarán tus otras sesiones abiertas sin código.</p><div class="acciones"><button class="btn btn-primario" type="submit">Confirmar</button><button class="btn" type="button" id="s-cancelar">Cancelar</button></div></form></li></ol>';
    $(".seg-qr", sec).src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    $("#s-abrir").href = f.totp.uri; $("#s-t").focus(); window.scrollTo(0, 0);
    $("#s-copiar").addEventListener("click", async function () { try { await navigator.clipboard.writeText(clave); App.toast("Clave copiada."); } catch (_) { App.toast("No pudimos copiarla. Selecciónala y cópiala a mano.", true); } });
    $("#s-cancelar").addEventListener("click", async function () { this.disabled = true; await mfa().unenroll({ factorId: f.id }).catch(function () {}); o.cancelar(); });
    $("#s-form").addEventListener("submit", async function (ev) {
      ev.preventDefault(); var c = $("#c-codigo"), cod = c.value.replace(/\D/g, ""), b = $('#s-form [type="submit"]');
      function aviso(t) { $("#s-msg").innerHTML = App.alerta("crit", t); c.focus(); }
      if (cod.length !== 6) return aviso("Escribe los 6 dígitos que muestra tu app autenticadora.");
      b.disabled = true; b.textContent = "Confirmando…";
      try { await datos(mfa().challengeAndVerify({ factorId: f.id, code: cod })); }
      catch (e) { b.disabled = false; b.textContent = "Confirmar"; if (DP.esCodigoMalo(e)) c.value = ""; return aviso(DP.esCodigoMalo(e) ? DP.CODIGO_MALO + " Revisa también que la hora de tu celular sea automática." : App.msgError(e)); }
      App.toast("Dispositivo conectado. Los dos pasos están activos."); o.listo();
    });
  }

  async function quitar(id, ultimo) {
    var psico = App.st.miembros.some(function (m) { return m.rol === "psicologo"; });
    var ok = await App.confirmar(ultimo ? "¿Desactivar los dos pasos?" : "¿Quitar este dispositivo?", ultimo ? "Tu cuenta quedará protegida solo con la contraseña, también en CuentaFácil." + (psico ? " Como psicólogo, tendrás que activarlos de nuevo para usar Integral SGSST." : "") : "Sus códigos dejarán de servir para ingresar. Tus otros dispositivos siguen funcionando.", ultimo ? "Desactivar" : "Quitar");
    if (!ok) return;
    try { await datos(mfa().unenroll({ factorId: id })); await App.sb.auth.refreshSession();
      // Si se quitó el dispositivo con el que se ingresó, la sesión pierde el segundo paso: se pide de nuevo.
      if (ultimo ? psico : await DP.falta(App.sb)) { location.reload(); return; }
      App.toast(ultimo ? "Desactivaste los dos pasos." : "Dispositivo quitado."); } catch (e) { App.toast(App.msgError(e), true); }
    App.recargar();
  }
})();
