-- =============================================================
--  Teléfono de contacto del cliente (en su perfil)
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
--  El cliente puede editar su propio teléfono (política "actualizar el propio");
--  el trigger protect_profile_columns solo blinda el email, no el teléfono.
-- =============================================================

alter table public.profiles
  add column if not exists phone text;
