// Pruebas de logica.ts (sin Deno ni Supabase): node --experimental-strip-types --test logica.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { autenticarIntegracion, ErrorCliente, igualesConstante, manejar, periodoMes, type Deps, type Solicitud } from "./logica.ts";

const hex = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, "0")).join("");
const LLAVE = "k".repeat(48);
const HASH64 = "a".repeat(64);
const AHORA = new Date("2026-12-21T15:00:00Z");

function montar(opciones: { cupoTotal?: number; cupoTenant?: number | null; exige?: boolean; falloInsert?: boolean; usuarioValido?: boolean } = {}) {
  const solicitudes = new Map<string, Solicitud>();
  const uso = new Map<string, number>();
  const correos: string[] = [];
  const o = { cupoTotal: 2, cupoTenant: null as number | null, exige: true, ...opciones };
  const deps: Deps = {
    now: () => AHORA, secreto: "s".repeat(40), sitio: "https://pascalia.lat",
    db: {
      async insertSolicitud(s) {
        if (o.falloInsert) throw new Error("db");
        const x = { id: crypto.randomUUID(), creada_en: AHORA.toISOString(), estado: "pendiente", otp_intentos: 0, otp_enviados: 0, archivos_borrados: false, ...s } as Solicitud;
        solicitudes.set(x.id, x);
        return x;
      },
      async getSolicitud(id) { return solicitudes.get(id) ?? null; },
      async updateSolicitud(id, c) { Object.assign(solicitudes.get(id)!, c); },
      async contarSolicitudesDesde() { return 0; },
      async insertCodigo() {}, async ultimoCodigo() { return null; }, async contarCodigosDesde() { return 0; }, async actualizarCodigo() {},
      async vencidasConArchivos() { return []; },
      async consumirCupoIntegracion(cliente, tenant, periodo) {
        const total = [...uso].filter(([k]) => k.startsWith(`${cliente}|`) && k.endsWith(`|${periodo}`)).reduce((a, [, v]) => a + v, 0);
        const kt = `${cliente}|${tenant}|${periodo}`, ut = uso.get(kt) ?? 0;
        if (total >= o.cupoTotal) return { ok: false, motivo: "cupo", usado: total, cupo: o.cupoTotal };
        if (o.cupoTenant !== null && ut >= o.cupoTenant) return { ok: false, motivo: "cupo_tenant", usado: ut, cupo: o.cupoTenant };
        uso.set(kt, ut + 1);
        return { ok: true, usado: total + 1, cupo: o.cupoTotal, usado_tenant: ut + 1, cupo_tenant: o.cupoTenant, exige_cuenta_firmante: o.exige };
      },
      async devolverCupoIntegracion(cliente, tenant, periodo) { const k = `${cliente}|${tenant}|${periodo}`; uso.set(k, (uso.get(k) ?? 1) - 1); },
    },
    storage: { async urlSubida(r) { return `https://s/${r}`; }, async urlDescarga(r) { return `https://d/${r}`; }, async existe() { return true; }, async borrar() {} },
    async correo(para) { correos.push(para); return true; },
    usuario: async () => (o.usuarioValido ? { id: "u", correo: "u@x.co" } : null),
  };
  return { deps, solicitudes, uso, correos };
}

const crear = (extra: Record<string, unknown> = {}) => ({
  accion: "crear", remitente_nombre: "Clínica Sonrisa", firmante_nombre: "Ana Paciente", firmante_correo: "ana@correo.co",
  documento_nombre: "Consentimiento", documento_tipo: "Autorización", documento_hash: HASH64,
  campos: [{ pagina: 0, x: 0.1, y: 0.1, w: 0.3, h: 0.1 }], tenant_id: "clinica-1", ...extra,
});

test("autenticarIntegracion: acepta solo la llave cuya huella coincide", async () => {
  const huellas = { pascaldent: await hex(LLAVE) };
  assert.equal(await autenticarIntegracion(LLAVE, huellas), "pascaldent");
  assert.equal(await autenticarIntegracion(LLAVE.toUpperCase(), huellas), null);
  assert.equal(await autenticarIntegracion("corta", huellas), null);
  assert.equal(await autenticarIntegracion(null, huellas), null);
  assert.equal(await autenticarIntegracion(LLAVE, { pascaldent: undefined }), null);
  assert.equal(await autenticarIntegracion(LLAVE, { pascaldent: "no-es-hex" }), null);
});

test("igualesConstante y periodoMes", () => {
  assert.equal(igualesConstante("abc", "abc"), true);
  assert.equal(igualesConstante("abc", "abd"), false);
  assert.equal(igualesConstante("abc", "abcd"), false);
  assert.equal(periodoMes(new Date("2026-12-01T02:00:00Z")), "2026-11"); // aún es 30 de noviembre en Colombia
  assert.equal(periodoMes(AHORA), "2026-12");
});

test("integración: crea sin cuenta ni código, atribuye al cliente y al tenant y devuelve el cupo", async () => {
  const { deps, solicitudes } = montar();
  const r = await manejar(crear(), deps, { cliente: "pascaldent" });
  assert.equal(r.ok, true);
  const s = [...solicitudes.values()][0];
  assert.equal(s.integracion_cliente, "pascaldent");
  assert.equal(s.integracion_tenant, "clinica-1");
  assert.equal(s.exige_cuenta_firmante, true);
  assert.deepEqual(r.cupo, { usado: 1, cupo_mensual: 2, restante: 1, usado_clinica: 1, cupo_clinica: null });
});

test("integración: exige tenant_id", async () => {
  const { deps } = montar();
  await assert.rejects(manejar(crear({ tenant_id: "" }), deps, { cliente: "pascaldent" }), /tenant_id/);
});

test("integración: cupo mensual agotado responde 402 con código", async () => {
  const { deps } = montar({ cupoTotal: 1 });
  await manejar(crear(), deps, { cliente: "pascaldent" });
  await assert.rejects(manejar(crear({ tenant_id: "otra" }), deps, { cliente: "pascaldent" }), (e: ErrorCliente) => e.status === 402 && e.codigo === "cupo_agotado" && /cupo mensual/.test(e.message));
});

test("integración: tope por clínica no afecta a otras clínicas", async () => {
  const { deps } = montar({ cupoTotal: 10, cupoTenant: 1 });
  await manejar(crear(), deps, { cliente: "pascaldent" });
  await assert.rejects(manejar(crear(), deps, { cliente: "pascaldent" }), (e: ErrorCliente) => e.status === 402 && e.codigo === "cupo_clinica_agotado");
  assert.equal((await manejar(crear({ tenant_id: "clinica-2" }), deps, { cliente: "pascaldent" })).ok, true);
});

test("integración: no descuenta cupo si los datos son inválidos y lo devuelve si falla el guardado", async () => {
  const a = montar();
  await assert.rejects(manejar(crear({ campos: [] }), a.deps, { cliente: "pascaldent" }));
  assert.equal(a.uso.size, 0);
  const b = montar({ falloInsert: true });
  await assert.rejects(manejar(crear(), b.deps, { cliente: "pascaldent" }), /db/);
  assert.equal([...b.uso.values()][0], 0);
});

test("sin integración el flujo normal sigue exigiendo cuenta o código", async () => {
  const { deps } = montar();
  await assert.rejects(manejar(crear({ correo: "x@y.co", codigo: "000000" }), deps), (e: ErrorCliente) => e.status === 403);
});

test("firmante: con exige_cuenta_firmante=false no necesita cuenta; con true sí", async () => {
  for (const exige of [false, true]) {
    const { deps, solicitudes } = montar({ exige });
    await manejar(crear(), deps, { cliente: "pascaldent" });
    const id = [...solicitudes.keys()][0];
    const info = await manejar({ accion: "info", id }, deps);
    assert.equal(info.exige_cuenta, exige);
    if (exige) await assert.rejects(manejar({ accion: "codigo_firmante", id }, deps), (e: ErrorCliente) => e.status === 401);
    else {
      assert.equal((await manejar({ accion: "codigo_firmante", id }, deps)).ok, true);
    }
  }
});

test("solicitudes normales siguen exigiendo cuenta al firmar y avisan al remitente", async () => {
  const { deps, solicitudes, correos } = montar();
  const id = crypto.randomUUID();
  solicitudes.set(id, { id, estado: "pendiente", vence_en: "2027-01-01T00:00:00Z", firmante_correo: "a@b.co", otp_enviados: 0 } as Solicitud);
  await assert.rejects(manejar({ accion: "codigo_firmante", id }, deps), (e: ErrorCliente) => e.status === 401);
  assert.equal(correos.length, 0);
});

test("integración: al firmar no se escribe a la cuenta de la plataforma", async () => {
  const { deps, solicitudes, correos } = montar({ exige: false });
  await manejar(crear(), deps, { cliente: "pascaldent" });
  const s = [...solicitudes.values()][0];
  const sesion = "sesion-de-prueba";
  const sha = async (t: string) => hex(t);
  s.sesion_hash = await sha(deps.secreto + "|s|" + sesion);
  s.sesion_vence = "2026-12-21T16:00:00Z";
  const r = await manejar({ accion: "confirmar", id: s.id, sesion }, deps);
  assert.equal(r.ok, true);
  assert.equal(s.estado, "firmada");
  assert.equal(correos.length, 0);
});
