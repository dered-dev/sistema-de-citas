"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireDoctor } from "@/lib/auth-guards";
import { sendMail } from "@/lib/email";
import { cancellationEmail, relValue } from "@/lib/emails/templates";
import type { AppointmentStatus } from "@/lib/types";

export async function setMyAppointmentStatus(
  id: string,
  status: AppointmentStatus,
  reason?: string,
) {
  const { supabase, professionalId } = await requireDoctor();
  const cleanReason = status === "cancelled" ? reason?.trim() || null : undefined;
  const patch: { status: AppointmentStatus; cancellation_reason?: string | null } =
    { status };
  if (status === "cancelled") patch.cancellation_reason = cleanReason ?? null;

  const { data } = await supabase
    .from("appointments")
    .update(patch)
    .eq("id", id)
    .eq("professional_id", professionalId)
    .select("starts_at, ends_at, profiles(email), professionals(name)")
    .single();

  // Avisa al cliente si se canceló.
  if (status === "cancelled" && data) {
    const clientEmail = relValue(data.profiles, "email");
    if (clientEmail) {
      after(() =>
        sendMail({
          to: clientEmail,
          ...cancellationEmail({
            professionalName: relValue(data.professionals, "name") ?? "el profesional",
            startISO: data.starts_at,
            endISO: data.ends_at,
            reason: cleanReason ?? null,
          }),
        }),
      );
    }
  }

  revalidatePath("/mi-agenda");
}

export async function addMyWorkingHour(formData: FormData) {
  const { supabase, professionalId } = await requireDoctor();
  const weekday = Number(formData.get("weekday"));
  const start_time = String(formData.get("start_time") ?? "");
  const end_time = String(formData.get("end_time") ?? "");
  if (
    !Number.isInteger(weekday) ||
    weekday < 0 ||
    weekday > 6 ||
    !start_time ||
    !end_time ||
    start_time >= end_time
  )
    return;

  await supabase.from("working_hours").insert({
    professional_id: professionalId,
    weekday,
    start_time,
    end_time,
  });
  revalidatePath("/mi-agenda");
  revalidatePath("/reservar");
}

export async function deleteMyWorkingHour(id: string) {
  const { supabase, professionalId } = await requireDoctor();
  await supabase
    .from("working_hours")
    .delete()
    .eq("id", id)
    .eq("professional_id", professionalId);
  revalidatePath("/mi-agenda");
  revalidatePath("/reservar");
}

export async function addMyTimeOff(formData: FormData) {
  const { supabase, professionalId } = await requireDoctor();
  const start_date = String(formData.get("start_date") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const end_date = String(formData.get("end_date") ?? "") || start_date;
  if (!start_date || start_date > end_date) return;

  await supabase.from("time_off").insert({
    professional_id: professionalId,
    start_date,
    end_date,
    reason: reason || null,
  });
  revalidatePath("/mi-agenda");
  revalidatePath("/reservar");
}

export async function deleteMyTimeOff(id: string) {
  const { supabase, professionalId } = await requireDoctor();
  await supabase
    .from("time_off")
    .delete()
    .eq("id", id)
    .eq("professional_id", professionalId);
  revalidatePath("/mi-agenda");
  revalidatePath("/reservar");
}

export async function addMyService(formData: FormData) {
  const { supabase, professionalId } = await requireDoctor();
  const name = String(formData.get("name") ?? "").trim();
  const duration = Number(formData.get("duration_minutes"));
  const priceRaw = String(formData.get("price") ?? "").trim();
  const price = priceRaw === "" ? null : Number(priceRaw);
  if (!name || !Number.isFinite(duration) || duration < 5 || duration > 240)
    return;

  await supabase.from("services").insert({
    professional_id: professionalId,
    name,
    duration_minutes: duration,
    price: price != null && Number.isFinite(price) && price >= 0 ? price : null,
  });
  revalidatePath("/mi-agenda");
  revalidatePath("/reservar");
}

export async function deleteMyService(id: string) {
  const { supabase, professionalId } = await requireDoctor();
  await supabase
    .from("services")
    .delete()
    .eq("id", id)
    .eq("professional_id", professionalId);
  revalidatePath("/mi-agenda");
  revalidatePath("/reservar");
}
