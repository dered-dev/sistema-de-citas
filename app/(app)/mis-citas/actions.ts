"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Cancela una cita del usuario actual (RLS garantiza que sea propia). */
export async function cancelAppointment(id: string, reason?: string) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sin sesión." };

  const { error } = await supabase
    .from("appointments")
    .update({
      status: "cancelled",
      cancellation_reason: reason?.trim() || null,
    })
    .eq("id", id)
    .eq("client_id", user.id);

  if (error) return { ok: false as const, error: "No se pudo cancelar." };

  revalidatePath("/mis-citas");
  return { ok: true as const };
}

export type RescheduleResult =
  | { ok: true }
  | { ok: false; error: string };

/** Reagenda una cita propia a un nuevo horario (sin cancelar ni recrear). */
export async function rescheduleAppointment(
  id: string,
  startISO: string,
  endISO: string,
): Promise<RescheduleResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sin sesión." };

  if (new Date(startISO).getTime() <= Date.now()) {
    return { ok: false, error: "Ese horario ya pasó. Elige otro." };
  }

  // Recupera la cita (RLS garantiza que sea del usuario)
  const { data: appt } = await supabase
    .from("appointments")
    .select("professional_id, status")
    .eq("id", id)
    .eq("client_id", user.id)
    .single();

  if (!appt) return { ok: false, error: "Cita no encontrada." };
  if (appt.status !== "confirmed") {
    return { ok: false, error: "Solo puedes reagendar citas confirmadas." };
  }

  // Verifica que el nuevo día no esté bloqueado
  const newDate = new Date(startISO);
  const dateStr = `${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, "0")}-${String(newDate.getDate()).padStart(2, "0")}`;
  const { data: timeOff } = await supabase
    .from("time_off")
    .select("start_date, end_date")
    .eq("professional_id", appt.professional_id);

  const blocked = (timeOff ?? []).some(
    (b) => dateStr >= b.start_date && dateStr <= b.end_date,
  );
  if (blocked) return { ok: false, error: "Ese día no está disponible." };

  const { error } = await supabase
    .from("appointments")
    .update({ starts_at: startISO, ends_at: endISO })
    .eq("id", id)
    .eq("client_id", user.id);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Ese horario acaba de ocuparse. Elige otro." };
    }
    return { ok: false, error: "No se pudo reagendar. Inténtalo de nuevo." };
  }

  revalidatePath("/mis-citas");
  return { ok: true };
}
