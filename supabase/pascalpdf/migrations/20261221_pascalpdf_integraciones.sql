-- Integraciones servidor a servidor (p. ej. PascalDent) con cupo propio, aparte de las cuentas de usuario y sus planes.
-- Sin políticas RLS: solo la Edge Function pascalpdf-firma (service role) lee y escribe. Idempotente.

create table if not exists public.pascalpdf_integraciones (
  cliente text primary key check (cliente ~ '^[a-z0-9_]{3,30}$'),
  cupo_mensual int not null check (cupo_mensual >= 0),                  -- solicitudes por mes entre todos los sub-inquilinos
  cupo_por_tenant int check (cupo_por_tenant is null or cupo_por_tenant >= 0), -- tope opcional por sub-inquilino (p. ej. clínica); null = sin tope
  activo boolean not null default true,
  -- true: quien firma debe tener cuenta de PascalSign (flujo actual). false: basta el código de un solo uso al correo.
  exige_cuenta_firmante boolean not null default true,
  creado_en timestamptz not null default now()
);

-- Contador mensual por sub-inquilino (periodo 'AAAA-MM', hora de Colombia)
create table if not exists public.pascalpdf_integraciones_uso (
  cliente text not null references public.pascalpdf_integraciones (cliente) on delete cascade,
  tenant text not null check (char_length(tenant) between 1 and 64),
  periodo text not null check (periodo ~ '^[0-9]{4}-[0-9]{2}$'),
  usados int not null default 0 check (usados >= 0),
  actualizado_en timestamptz not null default now(),
  primary key (cliente, tenant, periodo)
);

-- Atribución de cada solicitud creada por una integración
alter table public.pascalpdf_solicitudes
  add column if not exists integracion_cliente text references public.pascalpdf_integraciones (cliente) on delete set null,
  add column if not exists integracion_tenant text check (integracion_tenant is null or char_length(integracion_tenant) <= 64),
  add column if not exists exige_cuenta_firmante boolean not null default true;
create index if not exists pascalpdf_solicitudes_integracion_idx
  on public.pascalpdf_solicitudes (integracion_cliente, integracion_tenant, creada_en desc) where integracion_cliente is not null;

-- Consumo atómico de cupo: serializa por cliente, valida el tope total y el del sub-inquilino y suma 1.
create or replace function public.pascalpdf_consumir_cupo_integracion(p_cliente text, p_tenant text, p_periodo text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  i pascalpdf_integraciones;
  v_total int;
  v_tenant int;
begin
  select * into i from pascalpdf_integraciones where cliente = p_cliente for update;
  if not found or not i.activo then return jsonb_build_object('ok', false, 'motivo', 'inactiva'); end if;
  select coalesce(sum(usados), 0) into v_total from pascalpdf_integraciones_uso where cliente = p_cliente and periodo = p_periodo;
  select coalesce(max(usados), 0) into v_tenant from pascalpdf_integraciones_uso where cliente = p_cliente and tenant = p_tenant and periodo = p_periodo;
  if v_total >= i.cupo_mensual then
    return jsonb_build_object('ok', false, 'motivo', 'cupo', 'usado', v_total, 'cupo', i.cupo_mensual);
  end if;
  if i.cupo_por_tenant is not null and v_tenant >= i.cupo_por_tenant then
    return jsonb_build_object('ok', false, 'motivo', 'cupo_tenant', 'usado', v_tenant, 'cupo', i.cupo_por_tenant);
  end if;
  insert into pascalpdf_integraciones_uso (cliente, tenant, periodo, usados) values (p_cliente, p_tenant, p_periodo, 1)
    on conflict (cliente, tenant, periodo) do update set usados = pascalpdf_integraciones_uso.usados + 1, actualizado_en = now();
  return jsonb_build_object('ok', true, 'usado', v_total + 1, 'cupo', i.cupo_mensual, 'usado_tenant', v_tenant + 1,
    'cupo_tenant', i.cupo_por_tenant, 'exige_cuenta_firmante', i.exige_cuenta_firmante);
end;
$$;

-- Devuelve un cupo si la solicitud no llegó a crearse (error después de descontar)
create or replace function public.pascalpdf_devolver_cupo_integracion(p_cliente text, p_tenant text, p_periodo text)
returns void
language sql
security definer
set search_path = public
as $$
  update pascalpdf_integraciones_uso set usados = greatest(usados - 1, 0), actualizado_en = now()
  where cliente = p_cliente and tenant = p_tenant and periodo = p_periodo;
$$;

alter table public.pascalpdf_integraciones enable row level security;
alter table public.pascalpdf_integraciones_uso enable row level security;
revoke all on public.pascalpdf_integraciones, public.pascalpdf_integraciones_uso from anon, authenticated;
revoke all on function public.pascalpdf_consumir_cupo_integracion(text, text, text) from public, anon, authenticated;
revoke all on function public.pascalpdf_devolver_cupo_integracion(text, text, text) from public, anon, authenticated;

-- PascalDent: cupo mensual generoso y configurable (update pascalpdf_integraciones set cupo_mensual = ... where cliente = 'pascaldent').
-- exige_cuenta_firmante queda en true hasta que el dueño confirme si el paciente puede firmar solo con el código al correo.
insert into public.pascalpdf_integraciones (cliente, cupo_mensual, cupo_por_tenant, activo, exige_cuenta_firmante)
values ('pascaldent', 2000, null, true, true)
on conflict (cliente) do nothing;
