// Ajustes propios del PESV (nivel y constante K) y, aparte, lo común a los dos sistemas (empresa y accesos).
(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var ROLES = { lider: "Líder", gerente: "Gerente", conductor: "Conductor", trabajador: "Trabajador", auditor: "Auditor", especialista_sst: "Especialista SG-SST", psicologo: "Psicólogo" };
  App.registrar("configuracion", {
    titulo: "Nivel y constante K",
    async render(el) {
      var e = App.st.empresa, escribe = App.puedeEscribir();
      el.innerHTML = '<div class="cab"><div><h1>Nivel y constante K</h1><p>Lo que define cuántos pasos del PESV te aplican y cómo se expresa tu tasa de siniestros.</p></div></div><div id="emp" style="margin-bottom:1.5rem"></div>' +
        '<section class="panel" aria-labelledby="c-k" style="max-width:40rem"><h2 id="c-k">Constante K de la tasa de siniestros</h2><p class="sec">La tasa de siniestros se expresa por cada K kilómetros. Valor por defecto 1.000.000.</p><form id="f-k" novalidate>' +
        App.campo({ id: "constante_k_tsv", etq: "K (kilómetros)", tipo: "number", valor: e.constante_k_tsv || 1000000, dis: !escribe, attrs: 'min="1" step="1"' }) + (escribe ? '<div style="margin-top:.75rem"><button class="btn btn-primario" type="submit">Guardar K</button></div>' : "") + "</form></section>";
      App.formEmpresa(App.$("#emp", el), e, { parte: "pesv", alGuardar: async function () { await App.refrescarEmpresa(); App.recargar(); } });
      App.$("#f-k", el).addEventListener("submit", async function (ev) {
        ev.preventDefault(); if (!escribe) return; var v = Number(App.$("#c-constante_k_tsv", el).value);
        if (!(v >= 1)) { App.toast("K debe ser un número mayor o igual a 1.", true); return; }
        try { await App.q(App.sb.from("sgsst_empresas").update({ constante_k_tsv: v }).eq("id", e.id)); await App.refrescarEmpresa(); App.toast("K guardado."); } catch (er) { App.toast(er.message, true); }
      });
    }
  });
  App.registrar("empresa", {
    titulo: "Empresa y accesos",
    async render(el) {
      var e = App.st.empresa, miembros = await App.q(App.sb.from("sgsst_miembros").select("*").eq("empresa_id", e.id));
      el.innerHTML = '<div class="cab"><div><h1>Empresa y accesos</h1><p>Estos datos y estas personas son los mismos en seguridad vial y en riesgo psicosocial.</p></div></div><section aria-labelledby="c-emp" style="margin-bottom:1.5rem"><h2 id="c-emp" style="margin-bottom:.75rem">Datos de la empresa</h2><div id="emp"></div></section>' +
        '<section class="panel" aria-labelledby="c-m"><h2 id="c-m">Personas con acceso</h2>' + (miembros && miembros.length ? '<ul class="lista">' + miembros.map(function (m) { return "<li><span><strong>" + esc(m.nombre || "Sin nombre") + "</strong></span>" + App.chip("c-neutro", ROLES[m.rol] || m.rol) + "</li>"; }).join("") + "</ul>" : '<p class="sec">Aún no hay personas registradas.</p>') +
        '<p class="peq sec" style="margin:.75rem 0 0">Para dar acceso a alguien más, escríbenos y vinculamos a la persona.</p></section>';
      App.formEmpresa(App.$("#emp", el), e, { parte: "datos", alGuardar: async function () { await App.refrescarEmpresa(); App.recargar(); } });
    }
  });
})();
