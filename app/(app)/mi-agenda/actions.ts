"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { AppointmentStatus } from "@/lib/types";

/** Valida que el usuario sea doctor y devuelve su id de profesional. */
async function assertDoctor() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "doctor") throw new Error("No autorizado");

  const { data: professional } = await supabase
    .from("professionals")
    .select("id")
    .eq("profile_id", user.id)
    .single();
  if (!professional) throw new Error("Sin ficha de profesional vinculada");

  return { supabase, professionalId: professional.id as string };
}

export async function setMyAppointmentStatus(
  id: string,
  status: AppointmentStatus,
  reason?: string,
) {
  const { supabase, professionalId } = await assertDoctor();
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
  const { supabase, professionalId } = await assertDoctor();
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
  const { supabase, professionalId } = await assertDoctor();
  await supabase
    .from("working_hours")
    .delete()
    .eq("id", id)
    .eq("professional_id", professionalId);
  revalidatePath("/mi-agenda");
  revalidatePath("/reservar");
}

export async function addMyTimeOff(formData: FormData) {
  const { supabase, professionalId } = await assertDoctor();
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
  const { supabase, professionalId } = await assertDoctor();
  await supabase
    .from("time_off")
    .delete()
    .eq("id", id)
    .eq("professional_id", professionalId);
  revalidatePath("/mi-agenda");
  revalidatePath("/reservar");
}
