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
