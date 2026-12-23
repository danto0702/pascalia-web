/* Verificación en dos pasos, compartida por la app y la pantalla del conductor.
   La exigencia real está en Supabase (función sgsst_mfa_ok); esto solo pide el código. */
(function () {
  "use strict";
  window.SgsstDosPasos = {
    // true si la cuenta tiene dos pasos y esta sesión aún no ha escrito el código. Sin red usa lo guardado en la sesión.
    falta: async function (sb) {
      var n = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (!n.error && n.data.currentLevel === "aal2") return false;
      if (!n.error && n.data.nextLevel === "aal2") return true;
      // La sesión guardada puede ser anterior a la activación de los dos pasos: la base tiene la última palabra.
      try { var r = await sb.rpc("sgsst_mfa_ok"); return !r.error && r.data === false; } catch (_) { return false; }
    },
    // true si la sesión no tiene el segundo paso verificado (lo tenga activado la cuenta o no).
    sinSegundoPaso: async function (sb) { var n = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); return !n.error && n.data.currentLevel !== "aal2"; },
    verificar: async function (sb, cod) {
      var l = await sb.auth.mfa.listFactors(); if (l.error) throw l.error;
      var ult = null;
      for (var k = 0; k < l.data.totp.length; k++) { var r = await sb.auth.mfa.challengeAndVerify({ factorId: l.data.totp[k].id, code: cod }); if (!r.error) return; ult = r.error; }
      throw ult || new Error("No encontramos tu app autenticadora. Escríbenos a " + window.SGSST_CONFIG.CONTACTO + ".");
    },
    esCodigoMalo: function (e) { return e.code === "mfa_verification_failed" || /invalid totp/i.test(e.message || ""); },
    CODIGO_MALO: "El código no es correcto o ya venció. Escribe el que muestra ahora tu app autenticadora."
  };
})();
