-- =============================================================
--  Sistema de Citas — Esquema de base de datos (Supabase / Postgres)
--  Ejecuta todo este archivo en: Supabase Dashboard -> SQL Editor
-- =============================================================

-- ---------- Limpieza (seguro re-ejecutar) ----------
drop table if exists public.appointments cascade;
drop table if exists public.working_hours cascade;
drop table if exists public.professionals cascade;
drop table if exists public.profiles cascade;

-- =============================================================
--  PROFILES — un registro por usuario autenticado
-- =============================================================
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text,
  email      text,
  role       text not null default 'client' check (role in ('client', 'admin')),
  created_at timestamptz not null default now()
);

-- Crea el perfil automáticamente cuando se registra un usuario
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.email));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper: ¿el usuario actual es admin? (security definer evita recursión en RLS)
create or replace function public.is_admin()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- =============================================================
--  PROFESSIONALS — profesionales que ofrecen citas
-- =============================================================
create table public.professionals (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  specialty    text,
  bio          text,
  avatar_url   text,
  slot_minutes int  not null default 30 check (slot_minutes between 5 and 240),
  active       bool not null default true,
  created_at   timestamptz not null default now()
);

-- =============================================================
--  WORKING_HOURS — horario recurrente por día de la semana
--  weekday: 0=domingo ... 6=sábado
-- =============================================================
create table public.working_hours (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  weekday         int  not null check (weekday between 0 and 6),
  start_time      time not null,
  end_time        time not null,
  check (start_time < end_time)
);
create index on public.working_hours (professional_id, weekday);

-- =============================================================
--  APPOINTMENTS — las reservas
-- =============================================================
create table public.appointments (
  id              uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  client_id       uuid not null references public.profiles(id) on delete cascade,
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  status          text not null default 'confirmed' check (status in ('confirmed', 'cancelled', 'completed')),
  notes           text,
  created_at      timestamptz not null default now(),
  check (starts_at < ends_at)
);
create index on public.appointments (professional_id, starts_at);
create index on public.appointments (client_id, starts_at);

-- Evita doble reserva del mismo profesional en el mismo horario
create unique index appointments_no_double_booking
  on public.appointments (professional_id, starts_at)
  where (status <> 'cancelled');

-- =============================================================
--  ROW LEVEL SECURITY
-- =============================================================
alter table public.profiles      enable row level security;
alter table public.professionals enable row level security;
alter table public.working_hours enable row level security;
alter table public.appointments  enable row level security;

-- ---------- profiles ----------
create policy "profiles: ver el propio o admin"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

create policy "profiles: actualizar el propio"
  on public.profiles for update
  using (id = auth.uid());

-- ---------- professionals ----------
create policy "professionals: lectura autenticada"
  on public.professionals for select
  to authenticated
  using (true);

create policy "professionals: admin gestiona"
  on public.professionals for all
  using (public.is_admin())
  with check (public.is_admin());

-- ---------- working_hours ----------
create policy "working_hours: lectura autenticada"
  on public.working_hours for select
  to authenticated
  using (true);

create policy "working_hours: admin gestiona"
  on public.working_hours for all
  using (public.is_admin())
  with check (public.is_admin());

-- ---------- appointments ----------
create policy "appointments: ver propias o admin"
  on public.appointments for select
  using (client_id = auth.uid() or public.is_admin());

create policy "appointments: crear propias"
  on public.appointments for insert
  to authenticated
  with check (client_id = auth.uid());

create policy "appointments: actualizar propias o admin"
  on public.appointments for update
  using (client_id = auth.uid() or public.is_admin())
  with check (client_id = auth.uid() or public.is_admin());

-- =============================================================
--  DATOS DE EJEMPLO (seed)
-- =============================================================
do $$
declare
  ana_id   uuid;
  luis_id  uuid;
  sofia_id uuid;
  pid      uuid;
  d        int;
begin
  insert into public.professionals (name, specialty, bio, slot_minutes)
    values ('Dra. Ana Torres', 'Medicina general', 'Más de 10 años de experiencia en atención primaria.', 30)
    returning id into ana_id;
  insert into public.professionals (name, specialty, bio, slot_minutes)
    values ('Luis Mendoza', 'Fisioterapia', 'Especialista en rehabilitación deportiva.', 45)
    returning id into luis_id;
  insert into public.professionals (name, specialty, bio, slot_minutes)
    values ('Sofía Ramírez', 'Nutrición', 'Planes de alimentación personalizados.', 60)
    returning id into sofia_id;

  -- Horario lunes(1) a viernes(5) para los tres profesionales
  foreach pid in array array[ana_id, luis_id, sofia_id] loop
    for d in 1..5 loop
      insert into public.working_hours (professional_id, weekday, start_time, end_time)
        values (pid, d, '09:00', '13:00'),
               (pid, d, '15:00', '18:00');
    end loop;
  end loop;
end $$;

-- =============================================================
--  Para convertirte en ADMIN: regístrate en la app y luego ejecuta
--  (reemplaza el correo):
--
--    update public.profiles set role = 'admin'
--    where email = 'tu-correo@ejemplo.com';
-- =============================================================
