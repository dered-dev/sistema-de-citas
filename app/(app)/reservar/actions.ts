"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { generateSlots, type Slot } from "@/lib/slots";
import type { TimeOff, WorkingHour } from "@/lib/types";

/** Convierte un instante ISO a fecha local "YYYY-MM-DD". */
function localDateStr(iso: string) {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isDateBlocked(dateStr: string, blocks: Pick<TimeOff, "start_date" | "end_date">[]) {
  return blocks.some((b) => dateStr >= b.start_date && dateStr <= b.end_date);
}

/**
 * Disponibilidad de un profesional para configurar los calendarios:
 * días de la semana laborables y rangos de fechas bloqueadas.
 */
export async function getProfessionalAvailability(professionalId: string): Promise<{
  weekdays: number[];
  blocked: { start: string; end: string }[];
}> {
  const supabase = await createClient();

  const { data: workingHours } = await supabase
    .from("working_hours")
    .select("weekday")
    .eq("professional_id", professionalId);

  const { data: timeOff } = await supabase
    .from("time_off")
    .select("start_date, end_date")
    .eq("professional_id", professionalId);

  const weekdays = Array.from(
    new Set((workingHours ?? []).map((w) => w.weekday as number)),
  );
  const blocked = (timeOff ?? []).map((t) => ({
    start: t.start_date as string,
    end: t.end_date as string,
  }));

  return { weekdays, blocked };
}

/** Devuelve los slots disponibles de un profesional en una fecha dada. */
export async function getSlots(
  professionalId: string,
  dateStr: string,
): Promise<Slot[]> {
  const supabase = await createClient();

  const { data: professional } = await supabase
    .from("professionals")
    .select("slot_minutes")
    .eq("id", professionalId)
    .single();

  if (!professional) return [];

  // Si el día está bloqueado (festivo/vacaciones), no hay slots.
  const { data: timeOff } = await supabase
    .from("time_off")
    .select("start_date, end_date")
    .eq("professional_id", professionalId);

  if (isDateBlocked(dateStr, (timeOff ?? []) as TimeOff[])) return [];

  const { data: workingHours } = await supabase
    .from("working_hours")
    .select("*")
    .eq("professional_id", professionalId);

  // Rango del día seleccionado para buscar citas existentes
  const [y, m, d] = dateStr.split("-").map(Number);
  const dayStart = new Date(y, m - 1, d, 0, 0, 0);
  const dayEnd = new Date(y, m - 1, d, 23, 59, 59);

  // Función SECURITY DEFINER: ve TODAS las horas ocupadas (no solo las propias),
  // sin exponer datos personales. Necesaria porque RLS oculta citas ajenas.
  const { data: booked } = await supabase.rpc("get_taken_slots", {
    p_professional: professionalId,
    p_from: dayStart.toISOString(),
    p_to: dayEnd.toISOString(),
  });

  const bookedSet = new Set(
    ((booked ?? []) as string[]).map((iso) => new Date(iso).toISOString()),
  );

  return generateSlots(
    dateStr,
    (workingHours ?? []) as WorkingHour[],
    professional.slot_minutes,
    bookedSet,
  );
}

/** Verifica que un instante no caiga en una fecha bloqueada del profesional. */
async function startIsBlocked(
  supabase: Awaited<ReturnType<typeof createClient>>,
  professionalId: string,
  startISO: string,
) {
  const { data: timeOff } = await supabase
    .from("time_off")
    .select("start_date, end_date")
    .eq("professional_id", professionalId);
  return isDateBlocked(localDateStr(startISO), (timeOff ?? []) as TimeOff[]);
}

export type BookingResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

/** Crea una cita. Valida sesión, bloqueos y evita doble reserva. */
export async function createAppointment(
  professionalId: string,
  startISO: string,
  endISO: string,
  notes: string,
): Promise<BookingResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "Debes iniciar sesión." };

  if (new Date(startISO).getTime() <= Date.now()) {
    return { ok: false, error: "Ese horario ya pasó. Elige otro." };
  }

  if (await startIsBlocked(supabase, professionalId, startISO)) {
    return { ok: false, error: "Ese día no está disponible. Elige otro." };
  }

  const { data, error } = await supabase
    .from("appointments")
    .insert({
      professional_id: professionalId,
      client_id: user.id,
      starts_at: startISO,
      ends_at: endISO,
      notes: notes.trim() || null,
    })
    .select("id")
    .single();

  if (error) {
    // 23505 = unique_violation -> alguien tomó el horario primero
    if (error.code === "23505") {
      return { ok: false, error: "Ese horario acaba de ocuparse. Elige otro." };
    }
    return { ok: false, error: "No se pudo crear la cita. Inténtalo de nuevo." };
  }

  revalidatePath("/mis-citas");
  return { ok: true, id: data.id };
}
