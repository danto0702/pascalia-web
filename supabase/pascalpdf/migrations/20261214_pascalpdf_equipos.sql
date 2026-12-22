-- PascalPDF / Pascal Sign: firma en equipo (varias personas firman el mismo documento, en cualquier orden).
-- El documento y cada firma se guardan cifrados en Storage; la clave va solo en los enlaces que comparte quien crea.
-- Sin políticas RLS: solo la Edge Function (service role) lee y escribe.

create table if not exists public.pascalpdf_equipos (
  id uuid primary key default gen_random_uuid(),
  creada_en timestamptz not null default now(),
  vence_en timestamptz not null default now() + interval '15 days',
  estado text not null default 'abierto' check (estado in ('abierto', 'completo', 'vencido', 'cancelado')),
  usuario_id uuid,
  creador_nombre text not null check (char_length(creador_nombre) <= 120),
  creador_correo text not null check (char_length(creador_correo) <= 254),
  mensaje text check (char_length(mensaje) <= 500),
  documento_nombre text not null check (char_length(documento_nombre) <= 160),
  documento_tipo text not null,
  documento_hash text not null check (documento_hash ~ '^[0-9a-f]{64}$'),
  token_creador_hash text not null,
  completado_en timestamptz,
  recordatorios int not null default 0,
  ultimo_recordatorio timestamptz,
  archivos_borrados boolean not null default false
);
create index if not exists pascalpdf_equipos_creador_idx on public.pascalpdf_equipos (creador_correo, creada_en desc);
create index if not exists pascalpdf_equipos_limpieza_idx on public.pascalpdf_equipos (archivos_borrados, vence_en);

create table if not exists public.pascalpdf_equipo_firmantes (
  id uuid primary key default gen_random_uuid(),
  equipo_id uuid not null references public.pascalpdf_equipos (id) on delete cascade,
  orden int not null,
  nombre text not null check (char_length(nombre) <= 120),
  correo text not null check (char_length(correo) <= 254),
  cargo text check (char_length(cargo) <= 120),
  campos jsonb not null default '[]'::jsonb,
  otp_hash text,
  otp_vence timestamptz,
  otp_intentos int not null default 0,
  otp_enviados int not null default 0,
  verificado_en timestamptz,
  sesion_hash text,
  sesion_vence timestamptz,
  firmado_en timestamptz,
  firma_id uuid,
  firma_hash text check (firma_hash is null or firma_hash ~ '^[0-9a-f]{64}$'),
  aceptacion_version text,
  unique (equipo_id, orden)
);
create index if not exists pascalpdf_equipo_firmantes_equipo_idx on public.pascalpdf_equipo_firmantes (equipo_id, orden);

alter table public.pascalpdf_equipos enable row level security;
alter table public.pascalpdf_equipo_firmantes enable row level security;
revoke all on public.pascalpdf_equipos from anon, authenticated;
revoke all on public.pascalpdf_equipo_firmantes from anon, authenticated;
