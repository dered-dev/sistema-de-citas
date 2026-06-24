"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { validateBookingSlot } from "../reservar/actions";
import { sendMail } from "@/lib/email";
import {
  cancellationEmail,
  rescheduleEmail,
  doctorCancelNoticeEmail,
  relValue,
} from "@/lib/emails/templates";
import { canClientModify, CANCEL_CUTOFF_HOURS } from "@/lib/config";

/** Cancela una cita del usuario actual (RLS garantiza que sea propia). */
export async function cancelAppointment(id: string, reason?: string) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sin sesión." };

  // Respeta la antelación mínima de cancelación.
  const { data: appt } = await supabase
    .from("appointments")
    .select("starts_at")
    .eq("id", id)
    .eq("client_id", user.id)
    .single();
  if (!appt) return { ok: false as const, error: "Cita no encontrada." };
  if (!canClientModify(appt.starts_at)) {
    return {
      ok: false as const,
      error: `No puedes cancelar con menos de ${CANCEL_CUTOFF_HOURS} h de anticipación. Contacta al consultorio.`,
    };
  }

  const cleanReason = reason?.trim() || null;
  const { data, error } = await supabase
    .from("appointments")
    .update({ status: "cancelled", cancellation_reason: cleanReason })
    .eq("id", id)
    .eq("client_id", user.id)
    .select(
      "starts_at, ends_at, professionals(name, login_email), profiles(full_name)",
    )
    .single();

  if (error) return { ok: false as const, error: "No se pudo cancelar." };

  if (data) {
    const proName = relValue(data.professionals, "name") ?? "el profesional";
    const doctorEmail = relValue(data.professionals, "login_email");
    const clientName =
      relValue(data.profiles, "full_name") || user.email || "Un cliente";

    after(async () => {
      // Aviso al cliente
      if (user.email) {
        await sendMail({
          to: user.email,
          ...cancellationEmail({
            professionalName: proName,
            startISO: data.starts_at,
            endISO: data.ends_at,
            reason: cleanReason,
          }),
        });
      }
      // Aviso al doctor (si su ficha tiene correo)
      if (doctorEmail) {
        await sendMail({
          to: doctorEmail,
          ...doctorCancelNoticeEmail({
            clientName,
            startISO: data.starts_at,
            endISO: data.ends_at,
            reason: cleanReason,
          }),
        });
      }
    });
  }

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
    .select("professional_id, status, starts_at, service_id")
    .eq("id", id)
    .eq("client_id", user.id)
    .single();

  if (!appt) return { ok: false, error: "Cita no encontrada." };
  if (appt.status !== "confirmed") {
    return { ok: false, error: "Solo puedes reagendar citas confirmadas." };
  }
  if (!canClientModify(appt.starts_at)) {
    return {
      ok: false,
      error: `No puedes reagendar con menos de ${CANCEL_CUTOFF_HOURS} h de anticipación. Contacta al consultorio.`,
    };
  }

  // Valida en el servidor: profesional activo, día no bloqueado, horario real
  // (con la duración del servicio original, si lo hubiera).
  const check = await validateBookingSlot(
    appt.professional_id,
    startISO,
    endISO,
    appt.service_id ?? undefined,
  );
  if (!check.ok) return check;

  const { data, error } = await supabase
    .from("appointments")
    .update({ starts_at: startISO, ends_at: endISO })
    .eq("id", id)
    .eq("client_id", user.id)
    .select("professionals(name)")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Ese horario acaba de ocuparse. Elige otro." };
    }
    return { ok: false, error: "No se pudo reagendar. Inténtalo de nuevo." };
  }

  if (user.email && data) {
    after(() =>
      sendMail({
        to: user.email!,
        ...rescheduleEmail({
          professionalName: relValue(data.professionals, "name") ?? "el profesional",
          startISO,
          endISO,
        }),
      }),
    );
  }

  revalidatePath("/mis-citas");
  return { ok: true };
}
