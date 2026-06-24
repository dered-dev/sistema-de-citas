"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateSlots, type Slot } from "@/lib/slots";
import {
  businessWallToUtc,
  instantToBusinessDateStr,
} from "@/lib/timezone";
import { sendMail } from "@/lib/email";
import { confirmationEmail, relValue } from "@/lib/emails/templates";
import { buildIcs } from "@/lib/calendar-links";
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

  // Rango del día seleccionado (en la zona del negocio) para buscar citas.
  const [y, m, d] = dateStr.split("-").map(Number);
  const dayStart = businessWallToUtc(y, m, d, 0, 0);
  const dayEnd = new Date(businessWallToUtc(y, m, d + 1, 0, 0).getTime() - 1);

  // Lecturas independientes en paralelo. get_taken_slots (SECURITY DEFINER) ve
  // TODAS las horas ocupadas sin exponer datos personales.
  const [
    { data: professional },
    { data: timeOff },
    { data: workingHours },
    { data: booked },
  ] = await Promise.all([
    supabase
      .from("professionals")
      .select("slot_minutes, buffer_minutes, max_per_day")
      .eq("id", professionalId)
      .single(),
    supabase
      .from("time_off")
      .select("start_date, end_date")
      .eq("professional_id", professionalId),
    supabase.from("working_hours").select("*").eq("professional_id", professionalId),
    supabase.rpc("get_taken_slots", {
      p_professional: professionalId,
      p_from: dayStart.toISOString(),
      p_to: dayEnd.toISOString(),
    }),
  ]);

  if (!professional) return [];
  if (isDateBlocked(dateStr, (timeOff ?? []) as TimeOff[])) return [];

  const bookedList = (booked ?? []) as string[];
  // Tope de citas por día: si ya está lleno, no hay slots.
  if (professional.max_per_day && bookedList.length >= professional.max_per_day) {
    return [];
  }

  const bookedSet = new Set(bookedList.map((iso) => new Date(iso).toISOString()));

  return generateSlots(
    dateStr,
    (workingHours ?? []) as WorkingHour[],
    professional.slot_minutes,
    bookedSet,
    new Date(),
    professional.buffer_minutes ?? 0,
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

  const [{ data: professional }, { data: timeOff }, { data: workingHours }] =
    await Promise.all([
      supabase
        .from("professionals")
        .select("slot_minutes, active")
        .eq("id", professionalId)
        .single(),
      supabase
        .from("time_off")
        .select("start_date, end_date")
        .eq("professional_id", professionalId),
      supabase.from("working_hours").select("*").eq("professional_id", professionalId),
    ]);

  if (!professional || !professional.active) {
    return { ok: false, error: "Profesional no disponible." };
  }

  const dateStr = instantToBusinessDateStr(startISO);
  if (isDateBlocked(dateStr, (timeOff ?? []) as TimeOff[])) {
    return { ok: false, error: "Ese día no está disponible. Elige otro." };
  }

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
  phone?: string,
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

  // Disponibilidad real (respeta descanso entre citas y tope diario).
  const available = await getSlots(
    professionalId,
    instantToBusinessDateStr(startISO),
  );
  const slotOk = available.some(
    (s) => s.startISO === startISO && s.endISO === endISO && !s.taken,
  );
  if (!slotOk) {
    return { ok: false, error: "Ese horario ya no está disponible. Elige otro." };
  }

  // Guarda el teléfono de contacto en el perfil del cliente (si lo dio).
  const cleanPhone = phone?.trim();
  if (cleanPhone) {
    await supabase.from("profiles").update({ phone: cleanPhone }).eq("id", user.id);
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
    .select("id, professionals(name)")
    .single();

  if (error) {
    // 23505 = unique_violation -> alguien tomó el horario primero
    if (error.code === "23505") {
      return { ok: false, error: "Ese horario acaba de ocuparse. Elige otro." };
    }
    return { ok: false, error: "No se pudo crear la cita. Inténtalo de nuevo." };
  }

  // Correo de confirmación al cliente (tras responder, sin frenar la reserva).
  const proName = relValue(data.professionals, "name") ?? "el profesional";
  if (user.email) {
    const ics = buildIcs({
      title: `Cita con ${proName}`,
      startISO,
      endISO,
      description: notes.trim() || "Reserva en Sistema de Citas",
    });
    after(() =>
      sendMail({
        to: user.email!,
        ...confirmationEmail({
          professionalName: proName,
          startISO,
          endISO,
          notes: notes.trim() || null,
        }),
        attachments: [
          { filename: "cita.ics", content: ics, contentType: "text/calendar" },
        ],
      }),
    );
  }

  revalidatePath("/mis-citas");
  return { ok: true, id: data.id };
}
