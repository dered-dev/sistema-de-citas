-- =============================================================
--  Recordatorios 24h: marca para no reenviar
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
--
--  El endpoint /api/cron/reminders usa la service_role key (bypassa RLS),
--  por eso no se necesitan políticas nuevas; solo esta columna.
-- =============================================================

alter table public.appointments
  add column if not exists reminder_sent_at timestamptz;
