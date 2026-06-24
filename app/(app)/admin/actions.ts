"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireAdmin } from "@/lib/auth-guards";
import { slugify } from "@/lib/slug";
import { sendMail } from "@/lib/email";
import { cancellationEmail, relValue } from "@/lib/emails/templates";
import type { AppointmentStatus } from "@/lib/types";

/**
 * Vincula una ficha de profesional con una cuenta de doctor por correo.
 * Si la cuenta ya existe -> la vincula y la marca como doctor ahora.
 * Si no existe -> guarda el login_email y se vinculará al registrarse.
 */
export async function assignDoctor(professionalId: string, email: string) {
  const { supabase } = await requireAdmin();
  const clean = email.trim().toLowerCase();
  if (!clean || !clean.includes("@")) {
    return { ok: false as const, error: "Correo inválido." };
  }

  const { data: existing } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("email", clean)
    .maybeSingle();

  // Si la cuenta ya existe, primero aplica el rol (puede ser rechazado por el
  // trigger enforce_role_change). Hacerlo antes evita un vínculo huérfano.
  if (existing) {
    if (existing.role === "superadmin") {
      return { ok: false as const, error: "Ese usuario es superadmin." };
    }
    const { error: roleErr } = await supabase
      .from("profiles")
      .update({ role: "doctor" })
      .eq("id", existing.id);
    if (roleErr) {
      return {
        ok: false as const,
        error: "No se pudo asignar el rol de doctor a esa cuenta.",
      };
    }
  }

  const { error: profErr } = await supabase
    .from("professionals")
    .update({ login_email: clean, profile_id: existing?.id ?? null })
    .eq("id", professionalId);
  if (profErr) {
    return { ok: false as const, error: "No se pudo vincular la ficha." };
  }

  revalidatePath("/admin/profesionales");
  return { ok: true as const, linked: Boolean(existing) };
}

export type SlugResult =
  | { ok: true; slug: string }
  | { ok: false; error: string };

/** Personaliza el slug (URL pública) de un profesional. */
export async function updateSlug(
  professionalId: string,
  raw: string,
): Promise<SlugResult> {
  const { supabase } = await requireAdmin();
  const slug = slugify(raw);

  if (!slug) return { ok: false, error: "El slug no puede quedar vacío." };
  if (slug.length > 60) return { ok: false, error: "Máximo 60 caracteres." };

  const { data: clash } = await supabase
    .from("professionals")
    .select("id")
    .eq("slug", slug)
    .neq("id", professionalId)
    .maybeSingle();
  if (clash) return { ok: false, error: "Ese slug ya está en uso." };

  const { error } = await supabase
    .from("professionals")
    .update({ slug })
    .eq("id", professionalId);

  if (error) {
    if (error.code === "23505")
      return { ok: false, error: "Ese slug ya está en uso." };
    return { ok: false, error: "No se pudo guardar." };
  }

  revalidatePath("/admin/profesionales");
  revalidatePath("/mi-agenda");
  return { ok: true, slug };
}

/** Desvincula la cuenta de doctor de una ficha y la regresa a cliente. */
export async function unassignDoctor(professionalId: string) {
  const { supabase } = await requireAdmin();

  const { data: prof } = await supabase
    .from("professionals")
    .select("profile_id")
    .eq("id", professionalId)
    .single();

  // Primero regresa el rol a 'client' (puede fallar por el trigger); así no se
  // desvincula la ficha dejando una cuenta marcada como doctor sin ficha.
  if (prof?.profile_id) {
    const { error: roleErr } = await supabase
      .from("profiles")
      .update({ role: "client" })
      .eq("id", prof.profile_id);
    if (roleErr) {
      return { ok: false as const, error: "No se pudo desvincular la cuenta." };
    }
  }

  const { error: profErr } = await supabase
    .from("professionals")
    .update({ profile_id: null, login_email: null })
    .eq("id", professionalId);
  if (profErr) {
    return { ok: false as const, error: "No se pudo desvincular la ficha." };
  }

  revalidatePath("/admin/profesionales");
  return { ok: true as const };
}

export async function setAppointmentStatus(
  id: string,
  status: AppointmentStatus,
  reason?: string,
) {
  const { supabase } = await requireAdmin();
  const cleanReason = status === "cancelled" ? reason?.trim() || null : undefined;
  const patch: { status: AppointmentStatus; cancellation_reason?: string | null } =
    { status };
  if (status === "cancelled") patch.cancellation_reason = cleanReason ?? null;

  const { data } = await supabase
    .from("appointments")
    .update(patch)
    .eq("id", id)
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

  revalidatePath("/admin");
}

export async function createProfessional(formData: FormData) {
  const { supabase } = await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const specialty = String(formData.get("specialty") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  const slot_minutes = Number(formData.get("slot_minutes") ?? 30);

  if (!name) return;

  await supabase.from("professionals").insert({
    name,
    specialty: specialty || null,
    bio: bio || null,
    slot_minutes: Number.isFinite(slot_minutes) ? slot_minutes : 30,
  });
  revalidatePath("/admin/profesionales");
  revalidatePath("/reservar");
}

/** Edita los ajustes de reserva de un profesional (duración, buffer, tope/día). */
export async function updateProfessionalSettings(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("professional_id") ?? "");
  const slot = Number(formData.get("slot_minutes"));
  const buffer = Number(formData.get("buffer_minutes"));
  const maxRaw = String(formData.get("max_per_day") ?? "").trim();
  const max = maxRaw === "" ? null : Number(maxRaw);

  if (!id) return;

  const patch: {
    slot_minutes?: number;
    buffer_minutes?: number;
    max_per_day?: number | null;
  } = {};
  if (Number.isFinite(slot) && slot >= 5 && slot <= 240) patch.slot_minutes = slot;
  if (Number.isFinite(buffer) && buffer >= 0 && buffer <= 120)
    patch.buffer_minutes = buffer;
  patch.max_per_day = max && Number.isFinite(max) && max > 0 ? max : null;

  await supabase.from("professionals").update(patch).eq("id", id);
  revalidatePath("/admin/profesionales");
  revalidatePath("/reservar");
}

/** Lee nombre/duración/precio de un FormData de servicio. */
function parseService(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const duration = Number(formData.get("duration_minutes"));
  const priceRaw = String(formData.get("price") ?? "").trim();
  const price = priceRaw === "" ? null : Number(priceRaw);
  return { name, duration, price };
}

export async function addService(formData: FormData) {
  const { supabase } = await requireAdmin();
  const professional_id = String(formData.get("professional_id") ?? "");
  const { name, duration, price } = parseService(formData);
  if (
    !professional_id ||
    !name ||
    !Number.isFinite(duration) ||
    duration < 5 ||
    duration > 240
  )
    return;

  await supabase.from("services").insert({
    professional_id,
    name,
    duration_minutes: duration,
    price: price != null && Number.isFinite(price) && price >= 0 ? price : null,
  });
  revalidatePath("/admin/profesionales");
  revalidatePath("/reservar");
}

export async function deleteService(id: string) {
  const { supabase } = await requireAdmin();
  await supabase.from("services").delete().eq("id", id);
  revalidatePath("/admin/profesionales");
  revalidatePath("/reservar");
}

export async function toggleProfessional(id: string, active: boolean) {
  const { supabase } = await requireAdmin();
  await supabase.from("professionals").update({ active }).eq("id", id);
  revalidatePath("/admin/profesionales");
  revalidatePath("/reservar");
}

export async function addWorkingHour(formData: FormData) {
  const { supabase } = await requireAdmin();
  const professional_id = String(formData.get("professional_id") ?? "");
  const weekday = Number(formData.get("weekday"));
  const start_time = String(formData.get("start_time") ?? "");
  const end_time = String(formData.get("end_time") ?? "");

  if (
    !professional_id ||
    !Number.isInteger(weekday) ||
    weekday < 0 ||
    weekday > 6 ||
    !start_time ||
    !end_time ||
    start_time >= end_time
  )
    return;

  await supabase.from("working_hours").insert({
    professional_id,
    weekday,
    start_time,
    end_time,
  });
  revalidatePath("/admin/profesionales");
  revalidatePath("/reservar");
}

export async function deleteWorkingHour(id: string) {
  const { supabase } = await requireAdmin();
  await supabase.from("working_hours").delete().eq("id", id);
  revalidatePath("/admin/profesionales");
  revalidatePath("/reservar");
}

export async function addTimeOff(formData: FormData) {
  const { supabase } = await requireAdmin();
  const professional_id = String(formData.get("professional_id") ?? "");
  const start_date = String(formData.get("start_date") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  // Fin opcional: si no se indica, el bloqueo es de un solo día.
  const end_date = String(formData.get("end_date") ?? "") || start_date;

  if (!professional_id || !start_date || start_date > end_date) return;

  await supabase.from("time_off").insert({
    professional_id,
    start_date,
    end_date,
    reason: reason || null,
  });
  revalidatePath("/admin/profesionales");
  revalidatePath("/reservar");
}

export async function deleteTimeOff(id: string) {
  const { supabase } = await requireAdmin();
  await supabase.from("time_off").delete().eq("id", id);
  revalidatePath("/admin/profesionales");
  revalidatePath("/reservar");
}
