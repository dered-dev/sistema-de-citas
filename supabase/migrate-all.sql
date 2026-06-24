-- MIGRACIÓN CONSOLIDADA — corre TODO de una vez en SQL Editor. Idempotente.

-- ## roles.sql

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
  if new.role is distinct from old.role then
    -- Asignar o quitar 'superadmin' solo lo hace un superadmin
    if (old.role = 'superadmin' or new.role = 'superadmin')
       and not public.is_superadmin() then
      raise exception 'Solo el superadmin puede asignar o quitar superadmin';
    end if;
    -- Cualquier otro cambio de rol requiere ser admin (o superadmin)
    if not public.is_admin() then
      raise exception 'No autorizado para cambiar el rol';
    end if;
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

-- ## availability.sql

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
  select a.starts_at
  from public.appointments a
  join public.professionals p on p.id = a.professional_id
  where a.professional_id = p_professional
    and p.active                       -- solo profesionales públicos/activos
    and a.status <> 'cancelled'
    and a.starts_at >= p_from
    and a.starts_at <= p_to
    and p_to <= p_from + interval '62 days';  -- acota el rango (anti-scan)
$$;

-- Solo expone marcas de tiempo ocupadas; ningún dato personal.
grant execute on function public.get_taken_slots(uuid, timestamptz, timestamptz)
  to authenticated;

-- ## cancellation.sql

-- =============================================================
--  Motivo de cancelación (opcional)
--  Ejecuta este archivo en: Supabase Dashboard -> SQL Editor
-- =============================================================

alter table public.appointments
  add column if not exists cancellation_reason text;

-- ## time_off.sql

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

-- ## doctors.sql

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

-- ## user-invites.sql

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

-- Blindaje: solo el superadmin puede pre-autorizar 'superadmin'.
-- El admin puede pre-autorizar client/admin/doctor.
create or replace function public.enforce_invite_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role = 'superadmin' and not public.is_superadmin() then
    raise exception 'Solo el superadmin puede asignar superadmin';
  end if;
  if not public.is_admin() then
    raise exception 'No autorizado';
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

-- ## public-booking.sql

-- =============================================================
--  Página pública de reserva por profesional
--  Permite a visitantes SIN sesión ver el profesional y su
--  disponibilidad (reservar sigue requiriendo iniciar sesión).
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
-- =============================================================

-- Profesionales activos: lectura pública
drop policy if exists "professionals: lectura pública" on public.professionals;
create policy "professionals: lectura pública"
  on public.professionals for select
  to anon
  using (active = true);

-- Horarios: lectura pública SOLO de profesionales activos
drop policy if exists "working_hours: lectura pública" on public.working_hours;
create policy "working_hours: lectura pública"
  on public.working_hours for select
  to anon
  using (
    exists (
      select 1 from public.professionals p
      where p.id = working_hours.professional_id and p.active
    )
  );

-- Bloqueos: lectura pública SOLO de profesionales activos
drop policy if exists "time_off: lectura pública" on public.time_off;
create policy "time_off: lectura pública"
  on public.time_off for select
  to anon
  using (
    exists (
      select 1 from public.professionals p
      where p.id = time_off.professional_id and p.active
    )
  );

-- Horas ocupadas (solo timestamps, sin datos personales) para anon
grant execute on function public.get_taken_slots(uuid, timestamptz, timestamptz)
  to anon;

-- ## slugs.sql

-- =============================================================
--  Slugs amigables para el link público (/p/ana-torres)
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
-- =============================================================

alter table public.professionals add column if not exists slug text;

-- "Dra. Ana Torres" -> "dra-ana-torres" (sin acentos, solo a-z0-9 y guiones)
create or replace function public.slugify(v text)
returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    translate(lower(coalesce(v, '')), 'áéíóúüñàèìòùç', 'aeiouunaeiouc'),
    '[^a-z0-9]+', '-', 'g'
  ));
$$;

-- Devuelve un slug libre (agrega -2, -3… si ya existe)
create or replace function public.next_slug(base text)
returns text language plpgsql stable as $$
declare
  s text := nullif(base, '');
  candidate text;
  n int := 1;
begin
  if s is null then s := 'profesional'; end if;
  candidate := s;
  while exists (select 1 from public.professionals where slug = candidate) loop
    n := n + 1;
    candidate := s || '-' || n;
  end loop;
  return candidate;
end;
$$;

create unique index if not exists professionals_slug_key
  on public.professionals (slug) where slug is not null;

-- Asigna slug automáticamente al crear un profesional
create or replace function public.set_professional_slug()
returns trigger language plpgsql as $$
begin
  if new.slug is null or new.slug = '' then
    new.slug := public.next_slug(public.slugify(new.name));
  end if;
  return new;
end;
$$;

drop trigger if exists set_professional_slug on public.professionals;
create trigger set_professional_slug
  before insert on public.professionals
  for each row execute function public.set_professional_slug();

-- Rellena los slugs de los profesionales existentes
do $$
declare r record;
begin
  for r in select id, name from public.professionals where slug is null loop
    update public.professionals
      set slug = public.next_slug(public.slugify(r.name))
      where id = r.id;
  end loop;
end $$;

-- ## edit-users.sql

-- =============================================================
--  Permitir que admin (y superadmin) editen perfiles de usuarios
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
--
--  El cambio de ROL sigue protegido por el trigger enforce_role_change
--  (solo superadmin), así que un admin puede editar el nombre pero NO el rol.
-- =============================================================

-- Un admin puede editar perfiles, EXCEPTO los de superadmin.
-- El superadmin (is_superadmin) puede editar cualquiera (también vía su
-- política "profiles: superadmin gestiona").
drop policy if exists "profiles: admin actualiza" on public.profiles;
create policy "profiles: admin actualiza"
  on public.profiles for update
  using (
    public.is_admin()
    and (public.is_superadmin() or profiles.role <> 'superadmin')
  )
  with check (
    public.is_admin()
    and (public.is_superadmin() or profiles.role <> 'superadmin')
  );

-- ## admin-add-admin.sql

-- =============================================================
--  Regla nueva: el admin también puede pre-autorizar admins
--  (solo 'superadmin' sigue siendo exclusivo del superadmin).
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
-- =============================================================

create or replace function public.enforce_invite_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Solo el superadmin puede pre-autorizar el rol 'superadmin'.
  if new.role = 'superadmin' and not public.is_superadmin() then
    raise exception 'Solo el superadmin puede asignar superadmin';
  end if;
  -- Cualquier admin/superadmin puede pre-autorizar client/admin/doctor.
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;
  return new;
end;
$$;

-- ## admin-add-doctor.sql

-- =============================================================
--  Regla nueva: el admin también puede vincular/gestionar doctores.
--  Para ello debe poder cambiar roles que NO involucren 'superadmin'.
--  (Asignar o quitar 'superadmin' sigue siendo exclusivo del superadmin.)
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
-- =============================================================

create or replace function public.enforce_role_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role then
    -- Cambios que involucran 'superadmin' solo los hace un superadmin
    if (old.role = 'superadmin' or new.role = 'superadmin')
       and not public.is_superadmin() then
      raise exception 'Solo el superadmin puede asignar o quitar superadmin';
    end if;
    -- Cualquier otro cambio de rol requiere ser admin (o superadmin)
    if not public.is_admin() then
      raise exception 'No autorizado para cambiar el rol';
    end if;
  end if;
  return new;
end;
$$;

-- ## protect-profile.sql

-- =============================================================
--  Endurecer la edición del propio perfil
--  - WITH CHECK explícito en la política de auto-edición.
--  - El correo (identidad de login) no se puede cambiar desde la app;
--    solo el superadmin podría, pero normalmente lo gestiona Supabase Auth.
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
-- =============================================================

drop policy if exists "profiles: actualizar el propio" on public.profiles;
create policy "profiles: actualizar el propio"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

create or replace function public.protect_profile_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- El correo es la identidad de login; ignora cualquier intento de cambiarlo
  -- (salvo superadmin). Evita spoofing en búsquedas por email (inviteUser, etc.).
  if new.email is distinct from old.email and not public.is_superadmin() then
    new.email := old.email;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ## reminders.sql

-- =============================================================
--  Recordatorios 24h: marca para no reenviar
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
--
--  El endpoint /api/cron/reminders usa la service_role key (bypassa RLS),
--  por eso no se necesitan políticas nuevas; solo esta columna.
-- =============================================================

alter table public.appointments
  add column if not exists reminder_sent_at timestamptz;

-- ## client-phone.sql

-- =============================================================
--  Teléfono de contacto del cliente (en su perfil)
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
--  El cliente puede editar su propio teléfono (política "actualizar el propio");
--  el trigger protect_profile_columns solo blinda el email, no el teléfono.
-- =============================================================

alter table public.profiles
  add column if not exists phone text;

-- ## booking-settings.sql

-- =============================================================
--  Ajustes de reserva por profesional: buffer entre citas y tope diario
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
-- =============================================================

-- Minutos de descanso obligatorio entre citas (0 = sin descanso).
alter table public.professionals
  add column if not exists buffer_minutes int not null default 0
  check (buffer_minutes between 0 and 120);

-- Máximo de citas por día (NULL = sin límite).
alter table public.professionals
  add column if not exists max_per_day int
  check (max_per_day is null or max_per_day > 0);

-- ## services.sql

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
