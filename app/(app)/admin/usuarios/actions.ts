"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

async function getRole() {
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
  return { supabase, userId: user.id, role: profile?.role };
}

async function assertSuperadmin() {
  const ctx = await getRole();
  if (ctx.role !== "superadmin") throw new Error("No autorizado");
  return ctx;
}

async function assertAdmin() {
  const ctx = await getRole();
  if (ctx.role !== "admin" && ctx.role !== "superadmin")
    throw new Error("No autorizado");
  return ctx;
}

export type RoleResult = { ok: true } | { ok: false; error: string };

const ASSIGNABLE: Role[] = ["client", "doctor", "admin", "superadmin"];

export async function setUserRole(
  targetId: string,
  role: Role,
): Promise<RoleResult> {
  if (!ASSIGNABLE.includes(role)) {
    return { ok: false, error: "Rol inválido." };
  }

  const { supabase, userId } = await assertSuperadmin();

  if (targetId === userId) {
    return { ok: false, error: "No puedes cambiar tu propio rol." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ role })
    .eq("id", targetId);

  if (error) return { ok: false, error: "No se pudo actualizar el rol." };

  revalidatePath("/admin/usuarios");
  return { ok: true };
}

/**
 * Pre-autoriza un usuario por correo. Si la cuenta aún no existe, se crea con
 * ese rol cuando esa persona se registre. Si ya existe y soy superadmin,
 * aplica el rol de inmediato.
 * Admin solo puede pre-autorizar como 'client'; superadmin cualquier rol.
 */
export async function inviteUser(
  email: string,
  role: Role,
): Promise<RoleResult> {
  const clean = email.trim().toLowerCase();
  if (!clean || !clean.includes("@")) {
    return { ok: false, error: "Correo inválido." };
  }
  if (!ASSIGNABLE.includes(role)) {
    return { ok: false, error: "Rol inválido." };
  }

  const { supabase, role: myRole } = await assertAdmin();

  // Solo el superadmin puede asignar 'superadmin'. El admin puede agregar
  // clientes y admins.
  if (role === "superadmin" && myRole !== "superadmin") {
    return { ok: false, error: "Solo el superadmin puede asignar superadmin." };
  }

  // ¿Ya existe la cuenta?
  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", clean)
    .maybeSingle();

  if (existing) {
    if (myRole !== "superadmin") {
      return { ok: false, error: "Ese usuario ya existe." };
    }
    const { error } = await supabase
      .from("profiles")
      .update({ role })
      .eq("id", existing.id);
    if (error) return { ok: false, error: "No se pudo actualizar el rol." };
    revalidatePath("/admin/usuarios");
    return { ok: true };
  }

  const { error } = await supabase
    .from("user_invites")
    .upsert({ email: clean, role }, { onConflict: "email" });

  if (error) return { ok: false, error: "No se pudo agregar el usuario." };

  revalidatePath("/admin/usuarios");
  return { ok: true };
}

/**
 * Edita un usuario. Admin y superadmin pueden cambiar el nombre y el rol;
 * solo el superadmin puede asignar/quitar 'superadmin' o editar a un
 * superadmin. Nadie cambia su propio rol.
 */
export async function updateUser(
  targetId: string,
  fullName: string,
  role?: Role,
): Promise<RoleResult> {
  const { supabase, userId, role: myRole } = await assertAdmin();

  // Un admin no puede editar a un superadmin
  const { data: target } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", targetId)
    .single();
  if (myRole !== "superadmin" && target?.role === "superadmin") {
    return { ok: false, error: "No puedes editar a un superadmin." };
  }

  const patch: { full_name: string | null; role?: Role } = {
    full_name: fullName.trim() || null,
  };

  if (role) {
    if (targetId === userId) {
      return { ok: false, error: "No puedes cambiar tu propio rol." };
    }
    if (!ASSIGNABLE.includes(role)) {
      return { ok: false, error: "Rol inválido." };
    }
    if (role === "superadmin" && myRole !== "superadmin") {
      return { ok: false, error: "Solo el superadmin puede asignar superadmin." };
    }
    patch.role = role;
  }

  const { error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", targetId);

  if (error) return { ok: false, error: "No se pudo guardar." };

  revalidatePath("/admin/usuarios");
  return { ok: true };
}

export async function deleteInvite(email: string) {
  const { supabase } = await assertAdmin();
  await supabase.from("user_invites").delete().eq("email", email);
  revalidatePath("/admin/usuarios");
}
