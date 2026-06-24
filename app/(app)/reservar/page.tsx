import { createClient } from "@/lib/supabase/server";
import type {
  Professional,
  Service,
  TimeOff,
  WorkingHour,
} from "@/lib/types";
import { BookingFlow, type ProfessionalWithDays } from "./booking-flow";

export default async function ReservarPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [
    { data: professionals },
    { data: workingHours },
    { data: timeOff },
    { data: servicesData },
    { data: me },
  ] = await Promise.all([
    supabase.from("professionals").select("*").eq("active", true).order("name"),
    supabase.from("working_hours").select("professional_id, weekday"),
    supabase.from("time_off").select("professional_id, start_date, end_date"),
    supabase
      .from("services")
      .select("*")
      .eq("active", true)
      .order("created_at"),
    user
      ? supabase.from("profiles").select("phone").eq("id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  // Días laborables únicos por profesional (para deshabilitar en el calendario)
  const weekdayMap = new Map<string, Set<number>>();
  for (const wh of (workingHours ?? []) as Pick<
    WorkingHour,
    "professional_id" | "weekday"
  >[]) {
    if (!weekdayMap.has(wh.professional_id))
      weekdayMap.set(wh.professional_id, new Set());
    weekdayMap.get(wh.professional_id)!.add(wh.weekday);
  }

  // Rangos bloqueados por profesional
  const blockMap = new Map<string, { start: string; end: string }[]>();
  for (const t of (timeOff ?? []) as Pick<
    TimeOff,
    "professional_id" | "start_date" | "end_date"
  >[]) {
    if (!blockMap.has(t.professional_id)) blockMap.set(t.professional_id, []);
    blockMap
      .get(t.professional_id)!
      .push({ start: t.start_date, end: t.end_date });
  }

  const serviceMap = new Map<string, Service[]>();
  for (const s of (servicesData ?? []) as Service[]) {
    if (!serviceMap.has(s.professional_id)) serviceMap.set(s.professional_id, []);
    serviceMap.get(s.professional_id)!.push(s);
  }

  const enriched: ProfessionalWithDays[] = (
    (professionals ?? []) as Professional[]
  ).map((p) => ({
    ...p,
    weekdays: Array.from(weekdayMap.get(p.id) ?? []),
    blocked: blockMap.get(p.id) ?? [],
    services: serviceMap.get(p.id) ?? [],
  }));

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">Reservar una cita</h1>
        <p className="mt-1 text-[var(--color-muted)]">
          Elige un profesional, una fecha y un horario disponible.
        </p>
      </div>

      {enriched.length === 0 ? (
        <div className="card p-10 text-center text-[var(--color-muted)]">
          Aún no hay profesionales disponibles.
        </div>
      ) : (
        <BookingFlow
          professionals={enriched}
          defaultPhone={(me as { phone?: string | null } | null)?.phone ?? ""}
        />
      )}
    </div>
  );
}
