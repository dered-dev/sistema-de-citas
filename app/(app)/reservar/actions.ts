"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { generateSlots, type Slot } from "@/lib/slots";
import {
  businessWallToUtc,
  instantToBusinessDateStr,
} from "@/lib/timezone";
import type { TimeOff, WorkingHour } from "@/lib/types";

function isDateBlocked(
  dateStr: string,
  blocks: Pick<TimeOff, "start_date" | "end_date">[],
) {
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

  // Rango del día seleccionado (en la zona del negocio) para buscar citas.
  const [y, m, d] = dateStr.split("-").map(Number);
  const dayStart = businessWallToUtc(y, m, d, 0, 0);
  const dayEnd = new Date(businessWallToUtc(y, m, d + 1, 0, 0).getTime() - 1);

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

/**
 * Valida en el SERVIDOR que un (start, end) sea un slot legítimo del profesional:
 * profesional activo, día no bloqueado, dentro de su horario y con la duración
 * correcta. No confía en lo que envía el cliente.
 */
export async function validateBookingSlot(
  professionalId: string,
  startISO: string,
  endISO: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();

  const { data: professional } = await supabase
    .from("professionals")
    .select("slot_minutes, active")
    .eq("id", professionalId)
    .single();

  if (!professional || !professional.active) {
    return { ok: false, error: "Profesional no disponible." };
  }

  const dateStr = instantToBusinessDateStr(startISO);

  const { data: timeOff } = await supabase
    .from("time_off")
    .select("start_date, end_date")
    .eq("professional_id", professionalId);
  if (isDateBlocked(dateStr, (timeOff ?? []) as TimeOff[])) {
    return { ok: false, error: "Ese día no está disponible. Elige otro." };
  }

  const { data: workingHours } = await supabase
    .from("working_hours")
    .select("*")
    .eq("professional_id", professionalId);

  // Reconstruye los slots reales del día y exige coincidencia exacta.
  const valid = generateSlots(
    dateStr,
    (workingHours ?? []) as WorkingHour[],
    professional.slot_minutes,
    new Set(),
  ).some((s) => s.startISO === startISO && s.endISO === endISO);

  if (!valid) {
    return { ok: false, error: "Ese horario no es válido. Elige otro." };
  }
  return { ok: true };
}

export type BookingResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

/** Crea una cita. Valida sesión, horario real y evita doble reserva. */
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

  const check = await validateBookingSlot(professionalId, startISO, endISO);
  if (!check.ok) return check;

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
