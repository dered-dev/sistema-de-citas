"use server";

import { revalidatePath } from "next/cache";
import { requireDoctor } from "@/lib/auth-guards";
import type { AppointmentStatus } from "@/lib/types";

export async function setMyAppointmentStatus(
  id: string,
  status: AppointmentStatus,
  reason?: string,
) {
  const { supabase, professionalId } = await requireDoctor();
  const patch: { status: AppointmentStatus; cancellation_reason?: string | null } =
    { status };
  if (status === "cancelled") patch.cancellation_reason = reason?.trim() || null;

  await supabase
    .from("appointments")
    .update(patch)
    .eq("id", id)
    .eq("professional_id", professionalId);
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
