/* PascalIA · Google Analytics 4. Lo carga legal.js SOLO si la persona aceptó «Analítica».
   Reglas (ver CUMPLIMIENTO.md):
   - A Google va la ruta de la página y las utm_*; nunca el resto de la URL (?…, #…), que puede traer códigos o enlaces de acceso.
   - Nunca se envían nombre, correo, teléfono ni textos de formularios o del chat.
   - Sin señales de Google ni publicidad. */
(function () {
  "use strict";
  var ID = ""; // ID de medición de GA4 (G-XXXXXXXXXX). Vacío = no se mide nada.
  if (!/^G-[A-Z0-9]+$/.test(ID) || window.PascaliaAnalitica) return;

  var UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  function urlLimpia() {
    var entra = new URLSearchParams(location.search), sale = new URLSearchParams();
    UTM.forEach(function (k) { var v = entra.get(k); if (v && v.indexOf("@") < 0) sale.set(k, v.slice(0, 100)); });
    var q = sale.toString();
    return location.origin + location.pathname + (q ? "?" + q : "");
  }
  function referente() {
    try { var u = new URL(document.referrer); return u.origin + (u.origin === location.origin ? u.pathname : "/"); } catch (e) { return ""; }
  }
  function permitido() { return !!window.PascaliaConsent && PascaliaConsent.permitido("analitica"); }

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window["ga-disable-" + ID] = !permitido();
  gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  gtag("js", new Date());
  gtag("config", ID, {
    page_location: urlLimpia(), page_referrer: referente(), page_title: document.title,
    allow_google_signals: false, allow_ad_personalization_signals: false,
    cookie_expires: 33696000 // 13 meses
  });
  var s = document.createElement("script");
  s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID;
  document.head.appendChild(s);

  function evento(nombre, datos) { if (permitido()) gtag("event", nombre, datos || {}); }
  window.PascaliaAnalitica = { evento: evento };

  document.addEventListener("pascalia:solicitud", function (e) {
    evento("generate_lead", { solucion: (e.detail && e.detail.solucion) || "otro" });
  });
  document.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("a[href],.pb-bubble"); if (!t) return;
    if (t.classList.contains("pb-bubble")) return evento("abrir_chat");
    if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(t.href)) evento("clic_whatsapp");
    else if (/^mailto:/.test(t.href)) evento("clic_correo");
  }, true);

  // Si retira el permiso: se deja de medir y se borran las cookies de Google Analytics.
  PascaliaConsent.alCambiar(function () {
    var si = permitido();
    window["ga-disable-" + ID] = !si;
    if (si) return;
    var dominio = location.hostname.replace(/^www\./, "");
    document.cookie.split(";").forEach(function (c) {
      var n = c.split("=")[0].trim(); if (!/^_ga(_|$)/.test(n)) return;
      ["", ";domain=" + dominio, ";domain=." + dominio].forEach(function (d) { document.cookie = n + "=;path=/;max-age=0" + d; });
    });
  });
})();
