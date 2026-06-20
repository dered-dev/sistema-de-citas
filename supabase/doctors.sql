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
