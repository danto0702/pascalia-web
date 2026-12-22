(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var ROLES = { lider: "Líder del PESV", gerente: "Gerente", conductor: "Conductor", trabajador: "Trabajador", auditor: "Auditor", especialista_sst: "Especialista SG-SST", psicologo: "Psicólogo" };
  App.registrar("configuracion", {
    titulo: "Configuración",
    async render(el) {
      var e = App.st.empresa, escribe = App.puedeEscribir();
      var miembros = await App.q(App.sb.from("sgsst_miembros").select("*").eq("empresa_id", e.id));
      el.innerHTML = '<div class="cab"><div><h1>Configuración</h1><p>Datos de la empresa, la constante K y las personas con acceso.</p></div></div>' +
        '<section aria-labelledby="c-emp" style="margin-bottom:1.5rem"><h2 id="c-emp" style="margin-bottom:.75rem">Datos de la empresa</h2><div id="emp"></div></section>' +
        '<div class="rejilla"><section class="panel" aria-labelledby="c-k"><h2 id="c-k">Constante K de la tasa de siniestros</h2><p class="sec">La tasa de siniestros se expresa por cada K kilómetros. Valor por defecto 1.000.000.</p><form id="f-k" novalidate>' +
        App.campo({ id: "constante_k_tsv", etq: "K (kilómetros)", tipo: "number", valor: e.constante_k_tsv || 1000000, dis: !escribe, attrs: 'min="1" step="1"' }) + (escribe ? '<div style="margin-top:.75rem"><button class="btn btn-primario" type="submit">Guardar K</button></div>' : "") + "</form></section>" +
        '<section class="panel" aria-labelledby="c-m"><h2 id="c-m">Miembros</h2>' + (miembros && miembros.length ? '<ul class="lista">' + miembros.map(function (m) { return "<li><span><strong>" + esc(m.nombre || "Sin nombre") + "</strong></span>" + App.chip("c-neutro", ROLES[m.rol] || m.rol) + "</li>"; }).join("") + "</ul>" : '<p class="sec">Aún no hay miembros registrados.</p>') +
        '<div style="margin-top:.75rem"><button class="btn" type="button" disabled aria-describedby="inv-ay">Invitar miembro</button> <span class="peq sec" id="inv-ay">Próximamente. Por ahora escríbenos y vinculamos a la persona.</span></div></section></div>';
      App.formEmpresa(App.$("#emp", el), e, { alGuardar: async function () { await App.refrescarEmpresa(); App.recargar(); } });
      App.$("#f-k", el).addEventListener("submit", async function (ev) {
        ev.preventDefault(); if (!escribe) return; var v = Number(App.$("#c-constante_k_tsv", el).value);
        if (!(v >= 1)) { App.toast("K debe ser un número mayor o igual a 1.", true); return; }
        try { await App.q(App.sb.from("sgsst_empresas").update({ constante_k_tsv: v }).eq("id", e.id)); await App.refrescarEmpresa(); App.toast("K guardado."); } catch (er) { App.toast(er.message, true); }
      });
    }
  });
})();
