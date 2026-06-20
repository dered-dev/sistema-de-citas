-- =============================================================
--  Asignar rol ADMIN por correo (allowlist)
--  Ejecuta este archivo en: Supabase Dashboard -> SQL Editor
-- =============================================================

-- 1) Define aquí los correos que deben ser administradores.
--    Reemplaza/agrega los que quieras.
create or replace function public.admin_emails()
returns text[]
language sql
immutable
as $$
  select array[
    'herramientas@geekvibes.mx',
    'jlcc170@gmail.com'
  ];
$$;

-- 2) Promueve a admin a quien YA tenga perfil (ya inició sesión alguna vez).
update public.profiles
set role = 'admin'
where email = any (public.admin_emails());

-- 3) Auto-asigna admin a esos correos cuando se registren en el futuro.
--    (reemplaza la función de creación de perfil para considerar la allowlist)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    case when new.email = any (public.admin_emails()) then 'admin' else 'client' end
  );
  return new;
end;
$$;

-- Verifica el resultado:
-- select email, role from public.profiles order by role;
