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
