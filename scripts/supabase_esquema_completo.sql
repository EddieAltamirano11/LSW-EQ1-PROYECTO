-- ==========================================================
-- ESQUEMA COMPLETO DE SUPABASE · LSW Equipo 1
-- ==========================================================
-- Crea en un proyecto nuevo de Supabase todo lo que usa el backend:
--   tbl_underlyings          subyacentes (Gestión y coberturas)
--   tbl_hedging_strategies   coberturas, con broker y estado PARTIALLY_EXECUTED
--   tbl_bitacora_procesos    bitácora del CRUD de /api/v2/crud
-- Es idempotente: se puede ejecutar más de una vez y también sobre una base que ya tenga
-- las tablas (equivale al esquema base más scripts/migrate_add_broker_supabase.sql,
-- scripts/migrate_add_partial_status_supabase.sql y scripts/migrate_bitacora_supabase.sql).
-- Cópialo completo en Supabase → SQL Editor → New query y pulsa Run.

create extension if not exists pgcrypto;

-- Subyacentes
create table if not exists public.tbl_underlyings (
  id           uuid primary key default gen_random_uuid(),
  symbol       varchar(10) unique not null,
  company_name text not null,
  spot_price   numeric not null check (spot_price > 0),
  volatility   numeric not null default 0.2,
  sector       text,
  broker       text default 'WEBULL',
  created_at   timestamptz not null default now()
);
alter table public.tbl_underlyings add column if not exists sector text;
alter table public.tbl_underlyings add column if not exists broker text default 'WEBULL';

-- Coberturas. portfolio_id es uuid; el backend traduce el portafolio por defecto 'PORT-01'.
-- shares_count admite null: una estrategia registrada sin cantidad de acciones no se rellena con un valor supuesto.
create table if not exists public.tbl_hedging_strategies (
  id                uuid primary key default gen_random_uuid(),
  portfolio_id      uuid not null,
  underlying_id     uuid not null references public.tbl_underlyings(id),
  strategy_type     text not null,
  shares_count      integer,
  legs_config       jsonb not null default '[]'::jsonb,
  financial_metrics jsonb not null default '{}'::jsonb,
  status            text not null default 'ACTIVE',
  broker            text default 'WEBULL',
  created_at        timestamptz not null default now()
);
alter table public.tbl_hedging_strategies add column if not exists broker text default 'WEBULL';
alter table public.tbl_hedging_strategies alter column shares_count drop not null;
create index if not exists idx_hedging_strategies_broker on public.tbl_hedging_strategies (broker);
create index if not exists idx_hedging_strategies_status on public.tbl_hedging_strategies (status);

-- Estados admitidos (incluye la ejecución parcial de coberturas multipata).
alter table public.tbl_hedging_strategies drop constraint if exists tbl_hedging_strategies_status_check;
alter table public.tbl_hedging_strategies add constraint tbl_hedging_strategies_status_check
  check (status in ('ACTIVE', 'PARTIALLY_EXECUTED', 'CLOSED', 'EXPIRED'));

-- Bitácora del CRUD (espejo de la colección bitacora_procesos de MongoDB).
create table if not exists public.tbl_bitacora_procesos (
  id              uuid primary key default gen_random_uuid(),
  process         text not null,
  process_type    text not null,
  entity          text not null,
  db_server       text not null default 'supabase',
  logged_user     text,
  success         boolean not null,
  status          integer not null,
  message_usr     text,
  message_dev     text,
  count_data      integer default 0,
  count_data_req  integer default 0,
  count_data_res  integer default 0,
  duration_ms     integer default 0,
  started_at      timestamptz not null default now(),
  finished_at     timestamptz,
  data            jsonb not null default '[]'::jsonb
);
create index if not exists idx_bitacora_started_at on public.tbl_bitacora_procesos (started_at desc);
create index if not exists idx_bitacora_entity on public.tbl_bitacora_procesos (entity);

-- Acceso desde Express. El backend usa la clave publishable/anon del proyecto (rol anon).
-- Laboratorio: subyacentes y coberturas sin RLS, con permisos explícitos; la bitácora con RLS y políticas de lectura e inserción.
alter table public.tbl_underlyings disable row level security;
alter table public.tbl_hedging_strategies disable row level security;
alter table public.tbl_bitacora_procesos enable row level security;
drop policy if exists bitacora_insert on public.tbl_bitacora_procesos;
create policy bitacora_insert on public.tbl_bitacora_procesos for insert to anon, authenticated with check (true);
drop policy if exists bitacora_select on public.tbl_bitacora_procesos;
create policy bitacora_select on public.tbl_bitacora_procesos for select to anon, authenticated using (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.tbl_underlyings, public.tbl_hedging_strategies to anon, authenticated;
grant select, insert on public.tbl_bitacora_procesos to anon, authenticated;

-- Verificación: deben aparecer las tres tablas con sus columnas.
select table_name, string_agg(column_name, ', ' order by ordinal_position) as columnas
from information_schema.columns
where table_schema = 'public'
  and table_name in ('tbl_underlyings', 'tbl_hedging_strategies', 'tbl_bitacora_procesos')
group by table_name
order by table_name;
