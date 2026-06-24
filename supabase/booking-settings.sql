-- =============================================================
--  Ajustes de reserva por profesional: buffer entre citas y tope diario
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
-- =============================================================

-- Minutos de descanso obligatorio entre citas (0 = sin descanso).
alter table public.professionals
  add column if not exists buffer_minutes int not null default 0
  check (buffer_minutes between 0 and 120);

-- Máximo de citas por día (NULL = sin límite).
alter table public.professionals
  add column if not exists max_per_day int
  check (max_per_day is null or max_per_day > 0);
