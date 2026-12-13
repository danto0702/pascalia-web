// Página del trabajador: se abre con el enlace personal ?t=TOKEN, sin cuenta. Solo llama a las dos funciones
// públicas del servidor (sgsst_psico_items_por_token y sgsst_psico_responder); el token nunca queda en la URL
// de otros sitios (referrer desactivado) ni se guarda en el navegador.
(function () {
  "use strict";
  var CFG = window.SGSST_CONFIG, raiz = document.getElementById("ps-app");
  var token = new URLSearchParams(location.search).get("t") || "";
  if (!token) {
    raiz.innerHTML = '<main class="ps-main" id="ps-main"><h1>Falta el enlace personal</h1><div class="alerta crit" role="alert"><div><strong>Abre el enlace completo que te envió tu psicólogo</strong>Este enlace es personal; si no lo tienes, pídelo a la persona que coordina la aplicación.</div></div></main>';
    return;
  }
  var sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  async function rpc(nombre, args) {
    var r = await sb.rpc(nombre, args);
    if (r.error) throw r.error;
    return r.data;
  }
  window.PsicoCuestionario.montar(raiz, {
    modo: "linea", iconos: "../iconos.svg", contacto: CFG.CONTACTO,
    leer: function () { return rpc("sgsst_psico_items_por_token", { p_token: token }); },
    accion: function (accion, datos) { return rpc("sgsst_psico_responder", { p_token: token, p_accion: accion, p_datos: datos || {} }); }
  });
})();
