-- =============================================================
--  MIGRACIÓN CONSOLIDADA — corre TODO este archivo de una vez
--  en: Supabase Dashboard -> SQL Editor
--  Es idempotente: seguro re-ejecutar. NO borra datos.
--  (No incluye schema.sql, que ya creó las tablas base.)
-- =============================================================


-- ####################################################################
-- ## roles.sql
-- ####################################################################

-- =============================================================
--  Gestión de roles: client / admin / superadmin
--  Ejecuta este archivo en: Supabase Dashboard -> SQL Editor
--  Es idempotente: seguro re-ejecutar sobre el esquema existente.
-- =============================================================

-- ---------- 1) Permitir el rol 'superadmin' ----------
alter table public.profiles
  drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('client', 'admin', 'superadmin', 'doctor'));

-- ---------- 2) Allowlists de correos ----------
-- El superadmin es permanente: aunque alguien lo degrade, vuelve a serlo al
-- registrarse y se restaura abajo.
create or replace function public.superadmin_emails()
returns text[] language sql immutable as $$
  select array['jlcc170@gmail.com'];
$$;

create or replace function public.admin_emails()
returns text[] language sql immutable as $$
  select array['herramientas@geekvibes.mx'];
$$;

-- ---------- 3) Helpers de rol ----------
-- is_admin() es TRUE para admin y superadmin (superadmin es un superconjunto).
create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'superadmin')
  );
$$;

create or replace function public.is_superadmin()
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'superadmin'
  );
$$;

-- ---------- 4) Asignación de rol al registrarse ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    case
      when new.email = any (public.superadmin_emails()) then 'superadmin'
      when new.email = any (public.admin_emails())      then 'admin'
      else 'client'
    end
  );
  return new;
end;
$$;

-- ---------- 5) Blindaje: nadie escala su propio rol ----------
-- Solo un superadmin puede cambiar la columna 'role' de cualquier perfil.
-- Esto cierra el hueco de que un cliente se auto-asigne admin.
create or replace function public.enforce_role_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_superadmin() then
    raise exception 'No autorizado para cambiar el rol';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_role_change on public.profiles;
create trigger enforce_role_change
  before update on public.profiles
  for each row execute function public.enforce_role_change();

-- ---------- 6) Política RLS: el superadmin puede editar cualquier perfil ----------
drop policy if exists "profiles: superadmin gestiona" on public.profiles;
create policy "profiles: superadmin gestiona"
  on public.profiles for update
  using (public.is_superadmin())
  with check (public.is_superadmin());

-- ---------- 7) Aplicar roles a usuarios YA existentes ----------
update public.profiles set role = 'superadmin'
  where email = any (public.superadmin_emails());

update public.profiles set role = 'admin'
  where email = any (public.admin_emails())
    and role <> 'superadmin';

-- Verifica:
-- select email, role from public.profiles order by role;

-- ####################################################################
-- ## availability.sql
-- ####################################################################

-- =============================================================
--  Disponibilidad: horas ocupadas de un profesional
--  Ejecuta este archivo en: Supabase Dashboard -> SQL Editor
--
--  Por qué: la política RLS de 'appointments' solo deja ver las citas
--  propias. Para calcular la disponibilidad necesitamos saber TODAS las
--  horas ocupadas de un profesional (sin exponer quién reservó ni notas).
--  Esta función SECURITY DEFINER devuelve únicamente los inicios ocupados.
-- =============================================================

create or replace function public.get_taken_slots(
  p_professional uuid,
  p_from timestamptz,
  p_to   timestamptz
)
returns setof timestamptz
language sql
security definer
set search_path = public
stable
as $$
  select starts_at
  from public.appointments
  where professional_id = p_professional
    and status <> 'cancelled'
    and starts_at >= p_from
    and starts_at <= p_to;
$$;

-- Solo expone marcas de tiempo ocupadas; ningún dato personal.
grant execute on function public.get_taken_slots(uuid, timestamptz, timestamptz)
  to authenticated;

-- ####################################################################
-- ## cancellation.sql
-- ####################################################################

-- =============================================================
--  Motivo de cancelación (opcional)
--  Ejecuta este archivo en: Supabase Dashboard -> SQL Editor
-- =============================================================

alter table public.appointments
  add column if not exists cancellation_reason text;

-- ####################################################################
-- ## time_off.sql
-- ####################################################################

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

-- ####################################################################
-- ## doctors.sql
-- ####################################################################

-- =============================================================
--  Rol DOCTOR: profesionales que inician sesión y ven su agenda
--  Ejecuta este archivo en: Supabase Dashboard -> SQL Editor
--  Idempotente: seguro re-ejecutar.
-- =============================================================

-- ---------- 1) Permitir el rol 'doctor' ----------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('client', 'admin', 'superadmin', 'doctor'));

-- ---------- 2) Vínculo profesional <-> cuenta ----------
alter table public.professionals
  add column if not exists profile_id uuid references public.profiles(id) on delete set null;
alter table public.professionals
  add column if not exists login_email text;

-- Un profesional <-> una cuenta como máximo
create unique index if not exists professionals_profile_id_key
  on public.professionals (profile_id)
  where profile_id is not null;

-- ---------- 3) Helpers ----------
-- Id del profesional ligado al usuario actual (o null)
create or replace function public.my_professional_id()
returns uuid language sql security definer set search_path = public stable as $$
  select id from public.professionals where profile_id = auth.uid() limit 1;
$$;

create or replace function public.is_doctor()
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'doctor'
  );
$$;

-- ---------- 4) Asignación de rol al registrarse ----------
-- Si el correo coincide con el login_email de un profesional -> doctor + vínculo.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_role text := 'client';
  v_prof uuid;
begin
  select id into v_prof from public.professionals
    where login_email = new.email limit 1;

  if new.email = any (public.superadmin_emails()) then
    v_role := 'superadmin';
  elsif new.email = any (public.admin_emails()) then
    v_role := 'admin';
  elsif v_prof is not null then
    v_role := 'doctor';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    v_role
  );

  if v_prof is not null then
    update public.professionals set profile_id = new.id where id = v_prof;
  end if;

  return new;
end;
$$;

-- ---------- 5) RLS: el doctor ve/gestiona SOLO lo suyo ----------

-- Citas: ver y actualizar las de su propia agenda
drop policy if exists "appointments: doctor ve las suyas" on public.appointments;
create policy "appointments: doctor ve las suyas"
  on public.appointments for select
  using (professional_id = public.my_professional_id());

drop policy if exists "appointments: doctor gestiona las suyas" on public.appointments;
create policy "appointments: doctor gestiona las suyas"
  on public.appointments for update
  using (professional_id = public.my_professional_id())
  with check (professional_id = public.my_professional_id());

-- Horarios de trabajo propios
drop policy if exists "working_hours: doctor gestiona" on public.working_hours;
create policy "working_hours: doctor gestiona"
  on public.working_hours for all
  using (professional_id = public.my_professional_id())
  with check (professional_id = public.my_professional_id());

-- Bloqueos propios
drop policy if exists "time_off: doctor gestiona" on public.time_off;
create policy "time_off: doctor gestiona"
  on public.time_off for all
  using (professional_id = public.my_professional_id())
  with check (professional_id = public.my_professional_id());

-- Perfiles de SUS clientes (para mostrar nombre en su agenda)
drop policy if exists "profiles: doctor ve sus clientes" on public.profiles;
create policy "profiles: doctor ve sus clientes"
  on public.profiles for select
  using (
    exists (
      select 1 from public.appointments a
      where a.client_id = profiles.id
        and a.professional_id = public.my_professional_id()
    )
  );

-- ####################################################################
-- ## user-invites.sql
-- ####################################################################

-- =============================================================
--  Pre-autorización de usuarios (agregar usuario por correo + rol)
--  Ejecuta este archivo en: Supabase Dashboard -> SQL Editor
--  Idempotente.
-- =============================================================

create table if not exists public.user_invites (
  email      text primary key,
  role       text not null default 'client'
             check (role in ('client', 'admin', 'superadmin', 'doctor')),
  created_at timestamptz not null default now()
);

alter table public.user_invites enable row level security;

-- Admin y superadmin pueden ver/crear/borrar invitaciones
drop policy if exists "user_invites: admin lee" on public.user_invites;
create policy "user_invites: admin lee"
  on public.user_invites for select using (public.is_admin());

drop policy if exists "user_invites: admin inserta" on public.user_invites;
create policy "user_invites: admin inserta"
  on public.user_invites for insert with check (public.is_admin());

drop policy if exists "user_invites: admin actualiza" on public.user_invites;
create policy "user_invites: admin actualiza"
  on public.user_invites for update
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "user_invites: admin borra" on public.user_invites;
create policy "user_invites: admin borra"
  on public.user_invites for delete using (public.is_admin());

-- Blindaje: solo el superadmin puede pre-autorizar roles distintos de 'client'
create or replace function public.enforce_invite_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role <> 'client' and not public.is_superadmin() then
    raise exception 'Solo el superadmin puede asignar ese rol';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_invite_role on public.user_invites;
create trigger enforce_invite_role
  before insert or update on public.user_invites
  for each row execute function public.enforce_invite_role();

-- ---------- Integrar con el alta de usuarios ----------
-- Prioridad: superadmin_emails > admin_emails > invitación > doctor(login_email) > client
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_role   text := 'client';
  v_prof   uuid;
  v_invite text;
begin
  select id into v_prof from public.professionals
    where login_email = new.email limit 1;
  select role into v_invite from public.user_invites
    where email = new.email limit 1;

  if new.email = any (public.superadmin_emails()) then
    v_role := 'superadmin';
  elsif new.email = any (public.admin_emails()) then
    v_role := 'admin';
  elsif v_invite is not null then
    v_role := v_invite;
  elsif v_prof is not null then
    v_role := 'doctor';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id, new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    v_role
  );

  if v_prof is not null then
    update public.professionals set profile_id = new.id where id = v_prof;
  end if;

  delete from public.user_invites where email = new.email;
  return new;
end;
$$;
