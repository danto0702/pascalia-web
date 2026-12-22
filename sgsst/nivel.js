// Nivel del PESV según Res. 40595 de 2022, Tabla 1. Regla única, compartida por el asistente y la prueba.
// Misionalidad 1: el transporte es la actividad principal. Misionalidad 2: es otra actividad.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SGSSTNivel = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var LIMITES = { 1: [19, 50], 2: [49, 100] }; // techo del nivel básico y del estándar
  var NOMBRES = ["", "basico", "estandar", "avanzado"];
  var PASOS = { basico: 18, estandar: 22, avanzado: 24 };

  function porMetrica(mis, n, minimo) {
    if (!(n >= minimo)) return 0;
    var l = LIMITES[mis];
    return n <= l[0] ? 1 : n <= l[1] ? 2 : 3;
  }
  function detalle(mis, vehiculos, conductores) {
    mis = Number(mis); var v = Math.floor(Number(vehiculos)), c = Math.floor(Number(conductores));
    if (!LIMITES[mis] || !isFinite(v) || !isFinite(c) || v < 0 || c < 0) return { nivel: null, pasos: 0, obligado: false, motivo: "datos" };
    var n = Math.max(porMetrica(mis, v, 11), porMetrica(mis, c, 2));
    if (n === 0) return { nivel: null, pasos: 0, obligado: false, motivo: "no_obligado" };
    return { nivel: NOMBRES[n], pasos: PASOS[NOMBRES[n]], obligado: true, motivo: "ok", porVehiculos: NOMBRES[porMetrica(mis, v, 11)] || null, porConductores: NOMBRES[porMetrica(mis, c, 2)] || null };
  }
  function nivel(mis, vehiculos, conductores) { return detalle(mis, vehiculos, conductores).nivel; }
  return { nivel: nivel, detalle: detalle, PASOS: PASOS };
});
