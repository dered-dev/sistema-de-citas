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
