// Firma en equipo: varias personas firman el mismo documento, en cualquier orden, cada una en sus casillas.
// El documento (original.bin) y cada firma (f-<firmante>.bin) llegan cifrados desde el navegador; la clave
// nunca llega aquí. Todos los participantes ven en vivo quién ya firmó (acción equipo_estado).
import { type Deps, ErrorCliente, plantilla } from "./logica.ts";

export type Equipo = {
  id: string; creada_en: string; vence_en: string; estado: "abierto" | "completo" | "vencido" | "cancelado";
  usuario_id: string | null; creador_nombre: string; creador_correo: string; mensaje: string | null;
  documento_nombre: string; documento_tipo: string; documento_hash: string; token_creador_hash: string;
  completado_en: string | null; recordatorios: number; ultimo_recordatorio: string | null; archivos_borrados: boolean;
};
export type Firmante = {
  id: string; equipo_id: string; orden: number; nombre: string; correo: string; cargo: string | null; campos: unknown;
  otp_hash: string | null; otp_vence: string | null; otp_intentos: number; otp_enviados: number; verificado_en: string | null;
  sesion_hash: string | null; sesion_vence: string | null; firmado_en: string | null; firma_id: string | null;
  firma_hash: string | null; aceptacion_version: string | null;
};
export type DepsEquipo = Deps & {
  equipos: {
    insertar(e: Partial<Equipo>, f: Partial<Firmante>[]): Promise<{ equipo: Equipo; firmantes: Firmante[] }>;
    get(id: string): Promise<Equipo | null>;
    actualizar(id: string, c: Partial<Equipo>): Promise<void>;
    firmantes(id: string): Promise<Firmante[]>;
    actualizarFirmante(id: string, c: Partial<Firmante>): Promise<void>;
    contarDesde(correo: string, desde: Date): Promise<number>;
    paraLimpiar(limite: number): Promise<Equipo[]>;
  };
};

const DIAS = 15, MAX_FIRMANTES = 30, MAX_DIA = 20, MINUTOS = 10, MAX_INTENTOS = 5, MAX_ENVIOS = 6, MAX_RECORDATORIOS_DIA = 3;
const TIPOS = ["Contrato", "Cuenta de cobro", "Informe", "Acta", "Autorización", "Certificado", "Otro"];
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const correoValido = (c: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i.test(c);
const uuid = (v: unknown) => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const hex = (v: unknown) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
async function sha256(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
}
const aleatorio = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const seis = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
const enmascarar = (c: string) => { const [u, d] = c.split("@"); return (u.length <= 2 ? u[0] + "*" : u.slice(0, 2) + "*".repeat(Math.min(6, u.length - 2))) + "@" + d; };
const ruta = (e: string, archivo: string) => `eq/${e}/${archivo}`;
const n01 = (v: unknown) => Math.max(0, Math.min(1, Number(v) || 0));

function campos(v: unknown) {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 10).map((f) => {
    const o = f as Record<string, unknown>;
    return { pagina: Math.max(0, Math.min(999, Math.floor(Number(o.pagina) || 0))), x: n01(o.x), y: n01(o.y), w: Math.max(0.02, n01(o.w)), h: Math.max(0.015, n01(o.h)) };
  });
}

async function cargar(deps: DepsEquipo, id: unknown) {
  if (!uuid(id)) throw new ErrorCliente("Documento no válido.", 404);
  const e = await deps.equipos.get(id as string);
  if (!e) throw new ErrorCliente("El documento no existe o ya fue eliminado.", 404);
  if (e.estado === "abierto" && new Date(e.vence_en) < deps.now()) { await deps.equipos.actualizar(e.id, { estado: "vencido" }); e.estado = "vencido"; }
  return e;
}
async function firmanteDe(deps: DepsEquipo, e: Equipo, fid: unknown) {
  if (!uuid(fid)) throw new ErrorCliente("Enlace de firma no válido.", 404);
  const fs = await deps.equipos.firmantes(e.id);
  const f = fs.find((x) => x.id === fid);
  if (!f) throw new ErrorCliente("Enlace de firma no válido.", 404);
  return { f, fs };
}
async function exigirCreador(deps: DepsEquipo, e: Equipo, token: unknown) {
  if (typeof token !== "string" || (await sha256(deps.secreto + "|eq|" + token)) !== e.token_creador_hash) throw new ErrorCliente("Enlace de administración no válido.", 403);
}
async function exigirSesion(deps: DepsEquipo, f: Firmante, sesion: unknown) {
  if (!f.sesion_hash || !f.sesion_vence || new Date(f.sesion_vence) < deps.now() || (await sha256(deps.secreto + "|es|" + texto(sesion, 80))) !== f.sesion_hash) {
    throw new ErrorCliente("Tu sesión de firma venció. Vuelve a confirmar tu correo.", 403);
  }
}
const publico = (f: Firmante) => ({ id: f.id, orden: f.orden, nombre: f.nombre, cargo: f.cargo, campos: f.campos, firmado_en: f.firmado_en, firma_id: f.firma_id, firma_hash: f.firma_hash });

async function limpiar(deps: DepsEquipo) {
  try {
    for (const e of await deps.equipos.paraLimpiar(10)) {
      const fs = await deps.equipos.firmantes(e.id);
      await deps.storage.borrar([ruta(e.id, "original.bin"), ...fs.map((f) => ruta(e.id, `f-${f.id}.bin`))]);
      await deps.equipos.actualizar(e.id, { archivos_borrados: true, estado: e.estado === "abierto" ? "vencido" : e.estado });
    }
  } catch (err) { console.error("limpieza equipos", err); }
}

export async function manejarEquipo(d: Record<string, unknown>, deps: DepsEquipo): Promise<Record<string, unknown> | null> {
  const accion = typeof d.accion === "string" ? d.accion : "";
  if (!accion.startsWith("equipo_")) return null;
  const ahora = deps.now();

  // Crear: quien crea inicia sesión (plan Pro o Suite), define firmantes y casillas, y recibe la URL para subir el documento cifrado
  if (accion === "equipo_crear") {
    if (!deps.cuenta) throw new ErrorCliente("El servicio de cuentas no está disponible.", 503);
    if (!d.token) throw new ErrorCliente("Inicia sesión para crear un documento de firma en equipo.", 401);
    const u = await deps.cuenta(d.token);
    if ((await deps.equipos.contarDesde(u.correo, new Date(ahora.getTime() - 86_400_000))) >= MAX_DIA) throw new ErrorCliente("Llegaste al límite de documentos de equipo por hoy.", 429);
    const creador_nombre = texto(d.creador_nombre, 120), documento_nombre = texto(d.documento_nombre, 160);
    if (!creador_nombre || !documento_nombre) throw new ErrorCliente("Faltan datos.");
    if (!hex(d.documento_hash)) throw new ErrorCliente("Documento no válido.");
    const lista = Array.isArray(d.firmantes) ? d.firmantes.slice(0, MAX_FIRMANTES + 1) : [];
    if (lista.length < 1) throw new ErrorCliente("Agrega al menos una persona que firme.");
    if (lista.length > MAX_FIRMANTES) throw new ErrorCliente(`Máximo ${MAX_FIRMANTES} personas por documento.`);
    const vistos = new Set<string>();
    const firmantes = lista.map((x, i) => {
      const o = x as Record<string, unknown>;
      const nombre = texto(o.nombre, 120), correo = texto(o.correo, 254).toLowerCase();
      if (!nombre) throw new ErrorCliente(`Falta el nombre de la persona ${i + 1}.`);
      if (!correoValido(correo)) throw new ErrorCliente(`Revisa el correo de ${nombre}.`);
      if (vistos.has(correo)) throw new ErrorCliente(`El correo ${correo} está repetido.`);
      vistos.add(correo);
      const c = campos(o.campos);
      if (!c.length) throw new ErrorCliente(`Marca dónde firma ${nombre}.`);
      return { orden: i + 1, nombre, correo, cargo: texto(o.cargo, 120) || null, campos: c };
    });
    const token = aleatorio();
    const { equipo, firmantes: fs } = await deps.equipos.insertar({
      vence_en: new Date(ahora.getTime() + DIAS * 86_400_000).toISOString(), usuario_id: u.id,
      creador_nombre, creador_correo: u.correo, mensaje: texto(d.mensaje, 500) || null, documento_nombre,
      documento_tipo: TIPOS.includes(texto(d.documento_tipo, 40)) ? texto(d.documento_tipo, 40) : "Otro",
      documento_hash: d.documento_hash as string, token_creador_hash: await sha256(deps.secreto + "|eq|" + token),
    }, firmantes);
    await limpiar(deps);
    return { ok: true, id: equipo.id, token_creador: token, vence_en: equipo.vence_en, firmantes: fs.map((f) => ({ id: f.id, nombre: f.nombre, orden: f.orden })), subida: await deps.storage.urlSubida(ruta(equipo.id, "original.bin")) };
  }

  // Estado en vivo (todos los que tienen el enlace): quién firmó y cuándo, sin correos completos
  if (accion === "equipo_estado") {
    const e = await cargar(deps, d.id);
    const fs = await deps.equipos.firmantes(e.id);
    const yo = uuid(d.firmante) ? fs.find((f) => f.id === d.firmante) : null;
    return {
      ok: true, estado: e.estado, vence_en: e.vence_en, creada_en: e.creada_en, completado_en: e.completado_en,
      creador_nombre: e.creador_nombre, mensaje: e.mensaje, documento_nombre: e.documento_nombre, documento_tipo: e.documento_tipo,
      documento_hash: e.documento_hash, archivos_borrados: e.archivos_borrados, firmantes: fs.map(publico),
      ...(yo ? { yo: { id: yo.id, correo: enmascarar(yo.correo) } } : {}),
    };
  }

  // Archivos cifrados: el documento original y las firmas ya puestas (URLs de 10 minutos)
  if (accion === "equipo_archivos") {
    const e = await cargar(deps, d.id);
    if (e.archivos_borrados) throw new ErrorCliente("Los archivos de este documento ya se borraron.", 410);
    const fs = await deps.equipos.firmantes(e.id);
    const pedidas = Array.isArray(d.firmas) ? d.firmas.filter(uuid) as string[] : [];
    const firmas: Record<string, string> = {};
    for (const f of fs) if (f.firmado_en && pedidas.includes(f.id)) firmas[f.id] = await deps.storage.urlDescarga(ruta(e.id, `f-${f.id}.bin`), 600);
    return { ok: true, original: d.original ? await deps.storage.urlDescarga(ruta(e.id, "original.bin"), 600) : null, firmas };
  }

  // Código al correo del firmante (con sesión de PascalPDF, como al firmar a pedido de otra persona)
  if (accion === "equipo_codigo") {
    if (deps.usuario && !(await deps.usuario(d.token))) throw new ErrorCliente("Inicia sesión o crea tu cuenta gratis para firmar.", 401);
    const e = await cargar(deps, d.id);
    if (e.estado !== "abierto") throw new ErrorCliente("Este documento ya no recibe firmas.", 409);
    const { f } = await firmanteDe(deps, e, d.firmante);
    if (f.firmado_en) throw new ErrorCliente("Ya firmaste este documento.", 409);
    if (f.otp_enviados >= MAX_ENVIOS) throw new ErrorCliente("Se enviaron demasiados códigos. Pide ayuda a quien creó el documento.", 429);
    const codigo = seis();
    await deps.equipos.actualizarFirmante(f.id, { otp_hash: await sha256(deps.secreto + "|ef|" + f.id + "|" + codigo), otp_vence: new Date(ahora.getTime() + MINUTOS * 60_000).toISOString(), otp_intentos: 0, otp_enviados: f.otp_enviados + 1 });
    const ok = await deps.correo(f.correo, `${codigo} es tu código para firmar en Pascal Sign`, plantilla(`${esc(e.creador_nombre)} te pidió firmar`,
      `<p>Documento: <b>${esc(e.documento_nombre)}</b></p><p>Escribe este código en la página de firma:</p><p style="font-size:28px;font-weight:800;letter-spacing:6px">${codigo}</p><p>Vence en ${MINUTOS} minutos.</p>`));
    if (!ok) throw new ErrorCliente("No pudimos enviar el correo. Intenta de nuevo.", 502);
    return { ok: true, correo: enmascarar(f.correo) };
  }

  if (accion === "equipo_verificar") {
    if (deps.usuario && !(await deps.usuario(d.token))) throw new ErrorCliente("Inicia sesión o crea tu cuenta gratis para firmar.", 401);
    const e = await cargar(deps, d.id);
    if (e.estado !== "abierto") throw new ErrorCliente("Este documento ya no recibe firmas.", 409);
    const { f } = await firmanteDe(deps, e, d.firmante);
    if (!f.otp_hash || !f.otp_vence || new Date(f.otp_vence) < ahora || f.otp_intentos >= MAX_INTENTOS) throw new ErrorCliente("El código venció. Pide uno nuevo.", 403);
    if ((await sha256(deps.secreto + "|ef|" + f.id + "|" + texto(d.codigo, 12))) !== f.otp_hash) {
      await deps.equipos.actualizarFirmante(f.id, { otp_intentos: f.otp_intentos + 1 });
      throw new ErrorCliente("El código no es correcto.", 403);
    }
    const sesion = aleatorio();
    await deps.equipos.actualizarFirmante(f.id, { otp_hash: null, verificado_en: ahora.toISOString(), sesion_hash: await sha256(deps.secreto + "|es|" + sesion), sesion_vence: new Date(ahora.getTime() + 3600_000).toISOString() });
    return { ok: true, sesion, correo: f.correo, verificado_en: ahora.toISOString() };
  }

  // Firmar: primero se pide la URL para subir la firma cifrada; luego se confirma
  if (accion === "equipo_firmar" || accion === "equipo_confirmar") {
    const e = await cargar(deps, d.id);
    if (e.estado !== "abierto") throw new ErrorCliente("Este documento ya no recibe firmas.", 409);
    const { f, fs } = await firmanteDe(deps, e, d.firmante);
    if (f.firmado_en) throw new ErrorCliente("Ya firmaste este documento.", 409);
    await exigirSesion(deps, f, d.sesion);
    if (accion === "equipo_firmar") {
      if (!hex(d.firma_hash) || !uuid(d.firma_id)) throw new ErrorCliente("Datos de firma no válidos.");
      await deps.equipos.actualizarFirmante(f.id, { firma_hash: d.firma_hash as string, firma_id: d.firma_id as string, aceptacion_version: texto(d.aceptacion_version, 40) || null });
      return { ok: true, subida: await deps.storage.urlSubida(ruta(e.id, `f-${f.id}.bin`)) };
    }
    if (!(await deps.storage.existe(ruta(e.id, `f-${f.id}.bin`)))) throw new ErrorCliente("No llegó tu firma. Intenta de nuevo.", 409);
    const firmado_en = ahora.toISOString();
    await deps.equipos.actualizarFirmante(f.id, { firmado_en, sesion_hash: null });
    const faltan = fs.filter((x) => x.id !== f.id && !x.firmado_en);
    await deps.correo(e.creador_correo, `${f.nombre} firmó ${e.documento_nombre}`, plantilla("Nueva firma en tu documento de equipo",
      `<p><b>${esc(f.nombre)}</b>${f.cargo ? ` (${esc(f.cargo)})` : ""} firmó <b>${esc(e.documento_nombre)}</b>.</p><p>${faltan.length ? `Faltan ${faltan.length}: ${faltan.map((x) => esc(x.nombre)).join(", ")}.` : "Ya firmaron todos."}</p><p>Míralo en vivo desde el enlace de administración que guardaste (Pascal Sign → Firma en equipo).</p>`));
    if (!faltan.length) {
      await deps.equipos.actualizar(e.id, { estado: "completo", completado_en: firmado_en });
      for (const x of fs) {
        await deps.correo(x.correo, `Documento completo: ${e.documento_nombre}`, plantilla("Ya firmaron todos",
          `<p>Todas las personas firmaron <b>${esc(e.documento_nombre)}</b>.</p><p>Descárgalo desde el mismo enlace con el que firmaste. Por seguridad, el documento no viaja por correo; se borra de nuestro servidor el ${new Date(e.vence_en).toLocaleDateString("es-CO")}.</p>`));
      }
    }
    return { ok: true, firmado_en, completo: !faltan.length };
  }

  // Quien crea: recordar a quienes faltan o cancelar
  if (accion === "equipo_recordar" || accion === "equipo_cancelar") {
    const e = await cargar(deps, d.id);
    await exigirCreador(deps, e, d.token_creador);
    if (accion === "equipo_cancelar") {
      const fs = await deps.equipos.firmantes(e.id);
      if (e.estado === "abierto") await deps.equipos.actualizar(e.id, { estado: "cancelado" });
      await deps.storage.borrar([ruta(e.id, "original.bin"), ...fs.map((f) => ruta(e.id, `f-${f.id}.bin`))]);
      await deps.equipos.actualizar(e.id, { archivos_borrados: true });
      return { ok: true };
    }
    if (e.estado !== "abierto") throw new ErrorCliente("Este documento ya no recibe firmas.", 409);
    const hoy = e.ultimo_recordatorio && new Date(e.ultimo_recordatorio).toDateString() === ahora.toDateString() ? e.recordatorios : 0;
    if (hoy >= MAX_RECORDATORIOS_DIA) throw new ErrorCliente("Ya enviaste 3 recordatorios hoy. Intenta mañana.", 429);
    const faltan = (await deps.equipos.firmantes(e.id)).filter((f) => !f.firmado_en);
    for (const f of faltan) {
      await deps.correo(f.correo, `Recordatorio: falta tu firma en ${e.documento_nombre}`, plantilla("Falta tu firma",
        `<p><b>${esc(e.creador_nombre)}</b> te recuerda firmar <b>${esc(e.documento_nombre)}</b>.</p><p>Abre el enlace que te compartió (por WhatsApp o correo). Si no lo encuentras, pídeselo de nuevo. Vence el ${new Date(e.vence_en).toLocaleDateString("es-CO")}.</p>`));
    }
    await deps.equipos.actualizar(e.id, { recordatorios: hoy + 1, ultimo_recordatorio: ahora.toISOString() });
    return { ok: true, enviados: faltan.length };
  }

  throw new ErrorCliente("Acción no válida.");
}
