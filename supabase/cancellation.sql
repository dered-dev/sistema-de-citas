-- =============================================================
--  Motivo de cancelación (opcional)
--  Ejecuta este archivo en: Supabase Dashboard -> SQL Editor
-- =============================================================

alter table public.appointments
  add column if not exists cancellation_reason text;
