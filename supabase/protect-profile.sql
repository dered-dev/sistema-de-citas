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
