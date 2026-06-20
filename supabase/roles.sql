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
