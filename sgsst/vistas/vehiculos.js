(function () {
  "use strict";
  var App = window.App, esc = App.esc;
  var TIPOS = [["automovil", "Automóvil"], ["camioneta", "Camioneta"], ["campero", "Campero"], ["motocicleta", "Motocicleta"], ["bus", "Bus"], ["buseta", "Buseta"], ["microbus", "Microbús"], ["camion", "Camión"], ["ambulancia", "Ambulancia"], ["bicicleta", "Bicicleta"], ["otro", "Otro"]];
  var TIPO_ETQ = {}; TIPOS.forEach(function (t) { TIPO_ETQ[t[0]] = t[1]; });
  function tipoCSV(v) { var k = String(v || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, ""); if (k === "moto") k = "motocicleta"; if (k === "carro") k = "automovil"; return TIPO_ETQ[k] ? k : (k ? false : null); }
  var PROPIEDAD = [["propio", "Propio"], ["arrendado", "Arrendado"], ["leasing", "Leasing"], ["renting", "Renting"], ["contratista", "De contratista"], ["colaborador", "De colaborador"]];
  var ESTADOS = [["operativo", "Operativo"], ["bloqueado", "Bloqueado"], ["mantenimiento", "En mantenimiento"], ["inactivo", "Inactivo"]];
  var CHIP_EST = { operativo: ["c-ok", "Operativo", "check"], bloqueado: ["c-crit", "Bloqueado", "lock"], mantenimiento: ["c-prox", "En mantenimiento", "wrench"], inactivo: ["c-neutro", "Inactivo", "ban"] };
  var ENC = "placa,tipo,marca,linea,modelo,soat_vence,rtm_vence";
  App.chipEstadoVeh = function (e) { var c = CHIP_EST[e] || ["c-neutro", e || "—", "info"]; return App.chip(c[0], c[1], c[2]); };

  function fechaCSV(v) { v = (v || "").trim(); if (!v) return null; var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v); if (m) return v; m = /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/.exec(v); if (m) return m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0"); return false; }

  function importar(api) {
    var cuerpo = '<p>Sube un archivo CSV con las columnas <code>' + ENC + '</code> (separado por comas o punto y coma). Las fechas van como AAAA-MM-DD o DD/MM/AAAA. Las placas que ya existen se omiten.</p>' +
      '<p><button class="linkbtn" type="button" id="b-plantilla">Descargar plantilla de ejemplo</button></p>' + App.campo({ id: "archivo", etq: "Archivo CSV", tipo: "file", attrs: 'accept=".csv,text/csv"' }) + '<div id="prev" aria-live="polite"></div>';
    var nuevos = [];
    App.modal({ titulo: "Importar vehículos desde CSV", cuerpo: cuerpo, guardar: "Importar", alAbrir: function (d) {
      App.$("#b-plantilla", d).addEventListener("click", function () { App.descargar("vehiculos-plantilla.csv", ENC + "\nABC123,camioneta,Chevrolet,N300,2021,2027-03-15,2027-04-02\nXYZ98A,motocicleta,Yamaha,FZ 150,2022,2027-01-20,2027-02-10\n", "text/csv;charset=utf-8"); });
      App.$("#c-archivo", d).addEventListener("change", async function (ev) {
        var f = ev.target.files[0], pv = App.$("#prev", d); nuevos = []; if (!f) return;
        var filas = App.parseCSV(await f.text()); if (!filas.length) { pv.innerHTML = App.alerta("crit", "El archivo está vacío."); return; }
        var cab = filas[0].map(function (x) { return x.trim().toLowerCase(); }), idx = {}; ENC.split(",").forEach(function (k) { idx[k] = cab.indexOf(k); });
        if (idx.placa < 0) { pv.innerHTML = App.alerta("crit", "Falta la columna «placa»", "La primera fila debe tener los nombres de columna: " + ENC + "."); return; }
        var existentes = {}; api.filas().forEach(function (v) { existentes[String(v.placa).toUpperCase()] = 1; });
        var vistos = {}, malas = [], omitidas = 0;
        filas.slice(1).forEach(function (r, i) {
          function g(k) { return idx[k] >= 0 ? (r[idx[k]] || "").trim() : ""; }
          var placa = g("placa").toUpperCase().replace(/\s|-/g, ""); if (!placa) return;
          if (existentes[placa] || vistos[placa]) { omitidas++; return; }
          var s = fechaCSV(g("soat_vence")), t = fechaCSV(g("rtm_vence")); if (s === false || t === false) { malas.push("Fila " + (i + 2) + " (" + placa + "): fecha con formato no válido"); return; }
          var tp = tipoCSV(g("tipo")); if (tp === false) { malas.push("Fila " + (i + 2) + " (" + placa + "): tipo «" + g("tipo") + "» no reconocido (usa automóvil, camioneta, campero, motocicleta, bus, buseta, microbús, camión, ambulancia, bicicleta u otro)"); return; }
          var mod = g("modelo"); if (mod && !/^\d{4}$/.test(mod)) { malas.push("Fila " + (i + 2) + " (" + placa + "): el modelo debe ser un año de 4 cifras"); return; }
          vistos[placa] = 1; nuevos.push({ placa: placa, tipo: tp || "otro", marca: g("marca") || null, linea: g("linea") || null, modelo: mod ? Number(mod) : null, soat_vence: s, rtm_vence: t, propiedad: "propio", estado: "operativo" });
        });
        pv.innerHTML = App.alerta(nuevos.length ? "ok" : "info", nuevos.length + " vehículos listos para importar", omitidas + " omitidos por placa repetida" + (malas.length ? "; " + malas.length + " con errores." : ".")) + (malas.length ? '<ul class="peq">' + malas.slice(0, 8).map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul>" : "");
      });
    }, alGuardar: async function (f) {
      if (!nuevos.length) { App.errorForm(f, "No hay vehículos para importar. Elige un archivo con filas nuevas."); return false; }
      var emp = App.empresaId(); await App.q(App.sb.from("sgsst_vehiculos").insert(nuevos.map(function (n) { n.empresa_id = emp; return n; })));
      App.toast(nuevos.length + " vehículos importados."); await api.recargar();
    } });
  }

  App.registrar("vehiculos", {
    titulo: "Vehículos",
    async render(el) {
      var api;
      api = await App.crud(el, {
        tabla: "sgsst_vehiculos", titulo: "Vehículos", singular: "vehículo", botonNuevo: "Agregar vehículo", orden: ["placa"], borrar: false,
        descripcion: "Flota de la empresa con el semáforo de SOAT, revisión técnico-mecánica y póliza. Los bloqueados no deberían salir a ruta.",
        buscar: ["placa", "tipo", "marca", "linea"], etqFila: function (r) { return "vehículo " + r.placa; },
        vacio: { titulo: "Aún no hay vehículos", texto: "Registra el primero o importa un CSV con toda la flota (placa, tipo, marca, línea, modelo y vencimientos)." },
        accionesCab: '<button class="btn" type="button" id="b-imp">' + App.icono("upload") + " Importar CSV</button>",
        vacioExtra: ' <button class="btn" type="button" data-imp>' + App.icono("upload") + " Importar CSV</button>",
        despues: function (e, rows, ctx, a) { App.$$("#b-imp, [data-imp]", e).forEach(function (b) { b.onclick = function () { importar(api || a); }; }); },
        columnas: [
          { t: "Placa", f: function (r) { return "<strong>" + esc(r.placa) + "</strong>"; } },
          { t: "Vehículo", f: function (r) { return esc([TIPO_ETQ[r.tipo] || r.tipo, r.marca, r.linea, r.modelo].filter(Boolean).join(" · ")) || "—"; } },
          { t: "Km", num: true, f: function (r) { return App.fmtNum(r.kilometraje, 0); } },
          { t: "SOAT", f: function (r) { return App.chipFecha(r.soat_vence); } }, { t: "RTM", f: function (r) { return App.chipFecha(r.rtm_vence); } }, { t: "Póliza", f: function (r) { return App.chipFecha(r.poliza_vence); } },
          { t: "Estado", f: function (r) { return App.chipEstadoVeh(r.estado); } }
        ],
        campos: [
          { k: "placa", etq: "Placa", req: true, attrs: 'maxlength="8" style="text-transform:uppercase" autocapitalize="characters"' }, { k: "tipo", etq: "Tipo", tipo: "select", opciones: TIPOS, req: true },
          { k: "propiedad", etq: "Propiedad", tipo: "select", opciones: PROPIEDAD, defecto: "propio", sinVacio: true }, { k: "estado", etq: "Estado", tipo: "select", opciones: ESTADOS, defecto: "operativo", sinVacio: true },
          { k: "marca", etq: "Marca" }, { k: "linea", etq: "Línea" }, { k: "modelo", etq: "Modelo (año)", tipo: "number", attrs: 'min="1950" max="2100" step="1"' }, { k: "kilometraje", etq: "Kilometraje", tipo: "number", attrs: 'min="0"' },
          { k: "vin", etq: "VIN o número de chasis", ayuda: "Está en la tarjeta de propiedad." }, { k: "numero_motor", etq: "Número de motor" }, { k: "km_mes_estimado", etq: "Kilómetros al mes (estimado)", tipo: "number", attrs: 'min="0" step="1"' },
          { k: "soat_vence", etq: "SOAT vence", tipo: "date" }, { k: "rtm_vence", etq: "Revisión técnico-mecánica vence", tipo: "date" }, { k: "poliza_vence", etq: "Póliza vence", tipo: "date", ayuda: "Póliza de responsabilidad civil o contractual, si aplica." }
        ],
        normalizar: function (d) { if (d.placa) d.placa = d.placa.toUpperCase().replace(/\s|-/g, ""); return d; }
      });
    }
  });
})();
