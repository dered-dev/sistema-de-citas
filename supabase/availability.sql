-- =============================================================
--  Disponibilidad: horas ocupadas de un profesional
--  Ejecuta este archivo en: Supabase Dashboard -> SQL Editor
--
--  Por qué: la política RLS de 'appointments' solo deja ver las citas
--  propias. Para calcular la disponibilidad necesitamos saber TODAS las
--  horas ocupadas de un profesional (sin exponer quién reservó ni notas).
--  Esta función SECURITY DEFINER devuelve únicamente los inicios ocupados.
-- =============================================================

create or replace function public.get_taken_slots(
  p_professional uuid,
  p_from timestamptz,
  p_to   timestamptz
)
returns setof timestamptz
language sql
security definer
set search_path = public
stable
as $$
  select starts_at
  from public.appointments
  where professional_id = p_professional
    and status <> 'cancelled'
    and starts_at >= p_from
    and starts_at <= p_to;
$$;

-- Solo expone marcas de tiempo ocupadas; ningún dato personal.
grant execute on function public.get_taken_slots(uuid, timestamptz, timestamptz)
  to authenticated;
