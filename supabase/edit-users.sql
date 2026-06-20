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
