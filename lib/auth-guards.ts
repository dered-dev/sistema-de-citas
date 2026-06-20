import { createClient } from "./supabase/server";
import type { Role } from "./types";

/** Sesión actual + rol del usuario. Lanza si no hay sesión. */
export async function getSession() {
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
  return {
    supabase,
    userId: user.id,
    role: (profile?.role ?? "client") as Role,
  };
}

/** Exige admin o superadmin. */
export async function requireAdmin() {
  const s = await getSession();
  if (s.role !== "admin" && s.role !== "superadmin") {
    throw new Error("No autorizado");
  }
  return s;
}

/** Exige superadmin. */
export async function requireSuperadmin() {
  const s = await getSession();
  if (s.role !== "superadmin") throw new Error("No autorizado");
  return s;
}

/** Exige doctor con ficha de profesional vinculada; devuelve su professionalId. */
export async function requireDoctor() {
  const s = await getSession();
  if (s.role !== "doctor") throw new Error("No autorizado");
  const { data: professional } = await s.supabase
    .from("professionals")
    .select("id")
    .eq("profile_id", s.userId)
    .single();
  if (!professional) throw new Error("Sin ficha de profesional vinculada");
  return { ...s, professionalId: professional.id as string };
}
