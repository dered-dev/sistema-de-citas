-- =============================================================
--  Bloqueos de fechas (festivos / vacaciones) por profesional
--  Ejecuta este archivo en: Supabase Dashboard -> SQL Editor
-- =============================================================

create table if not exists public.time_off (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  start_date      date not null,
  end_date        date not null,         -- inclusivo
  reason          text,
  created_at      timestamptz not null default now(),
  check (start_date <= end_date)
);
create index if not exists time_off_professional_idx
  on public.time_off (professional_id, start_date, end_date);

alter table public.time_off enable row level security;

-- Lectura para usuarios autenticados (necesaria para calcular disponibilidad)
drop policy if exists "time_off: lectura autenticada" on public.time_off;
create policy "time_off: lectura autenticada"
  on public.time_off for select
  to authenticated
  using (true);

-- El admin gestiona los bloqueos
drop policy if exists "time_off: admin gestiona" on public.time_off;
create policy "time_off: admin gestiona"
  on public.time_off for all
  using (public.is_admin())
  with check (public.is_admin());
