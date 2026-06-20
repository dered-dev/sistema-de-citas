-- =============================================================
--  Página pública de reserva por profesional
--  Permite a visitantes SIN sesión ver el profesional y su
--  disponibilidad (reservar sigue requiriendo iniciar sesión).
--  Ejecuta en: Supabase Dashboard -> SQL Editor. Idempotente.
-- =============================================================

-- Profesionales activos: lectura pública
drop policy if exists "professionals: lectura pública" on public.professionals;
create policy "professionals: lectura pública"
  on public.professionals for select
  to anon
  using (active = true);

-- Horarios de trabajo: lectura pública (info no sensible)
drop policy if exists "working_hours: lectura pública" on public.working_hours;
create policy "working_hours: lectura pública"
  on public.working_hours for select
  to anon
  using (true);

-- Bloqueos: lectura pública
drop policy if exists "time_off: lectura pública" on public.time_off;
create policy "time_off: lectura pública"
  on public.time_off for select
  to anon
  using (true);

-- Horas ocupadas (solo timestamps, sin datos personales) para anon
grant execute on function public.get_taken_slots(uuid, timestamptz, timestamptz)
  to anon;
