-- ==========================================================
-- MIGRACIÓN SUPABASE: bitácora de procesos del CRUD (Equipo 1)
-- ==========================================================
-- Tabla espejo de la colección MongoDB `bitacora_procesos`.
-- La escribe /api/v2/crud cuando DBServer=Supabase. Idempotente.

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

-- La API usa la clave anon: se permite insertar y leer la bitácora con RLS activo.
alter table public.tbl_bitacora_procesos enable row level security;
drop policy if exists bitacora_insert on public.tbl_bitacora_procesos;
create policy bitacora_insert on public.tbl_bitacora_procesos for insert to anon, authenticated with check (true);
drop policy if exists bitacora_select on public.tbl_bitacora_procesos;
create policy bitacora_select on public.tbl_bitacora_procesos for select to anon, authenticated using (true);
