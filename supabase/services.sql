-- =============================================================
--  Servicios por profesional (con precio) + duración variable
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
-- =============================================================

create table if not exists public.services (
  id               uuid primary key default gen_random_uuid(),
  professional_id  uuid not null references public.professionals(id) on delete cascade,
  name             text not null,
  duration_minutes int  not null check (duration_minutes between 5 and 240),
  price            numeric(10, 2),
  active           bool not null default true,
  created_at       timestamptz not null default now()
);
create index if not exists services_professional_idx
  on public.services (professional_id);

alter table public.services enable row level security;

-- Lectura pública (anon) de servicios activos de profesionales activos
drop policy if exists "services: lectura pública" on public.services;
create policy "services: lectura pública"
  on public.services for select to anon
  using (
    active and exists (
      select 1 from public.professionals p
      where p.id = services.professional_id and p.active
    )
  );

-- Lectura para usuarios autenticados (servicios activos)
drop policy if exists "services: lectura autenticada" on public.services;
create policy "services: lectura autenticada"
  on public.services for select to authenticated using (active);

-- El admin gestiona todos los servicios
drop policy if exists "services: admin gestiona" on public.services;
create policy "services: admin gestiona"
  on public.services for all
  using (public.is_admin()) with check (public.is_admin());

-- El doctor gestiona los servicios de su propia ficha
drop policy if exists "services: doctor gestiona" on public.services;
create policy "services: doctor gestiona"
  on public.services for all
  using (professional_id = public.my_professional_id())
  with check (professional_id = public.my_professional_id());

-- Vincula la cita con el servicio elegido (opcional)
alter table public.appointments
  add column if not exists service_id uuid references public.services(id) on delete set null;

-- =============================================================
--  Rangos ocupados (inicio + fin) sin datos personales.
--  Necesario porque con servicios las citas tienen duración variable.
-- =============================================================
create or replace function public.get_taken_ranges(
  p_professional uuid,
  p_from timestamptz,
  p_to   timestamptz
)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql
security definer
set search_path = public
stable
as $$
  select a.starts_at, a.ends_at
  from public.appointments a
  join public.professionals p on p.id = a.professional_id
  where a.professional_id = p_professional
    and p.active
    and a.status <> 'cancelled'
    and a.starts_at >= p_from
    and a.starts_at <= p_to
    and p_to <= p_from + interval '62 days';
$$;

grant execute on function public.get_taken_ranges(uuid, timestamptz, timestamptz)
  to anon, authenticated;
