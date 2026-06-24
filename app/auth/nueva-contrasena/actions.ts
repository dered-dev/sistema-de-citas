"use server";

import { createClient } from "@/lib/supabase/server";

export type UpdatePasswordResult =
  | { ok: true }
  | { ok: false; error: string };

/** Cambia la contraseña del usuario en sesión (de recuperación). */
export async function updatePassword(
  password: string,
): Promise<UpdatePasswordResult> {
  if (password.length < 6) {
    return { ok: false, error: "La contraseña debe tener al menos 6 caracteres." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, error: "Tu enlace expiró. Solicita uno nuevo." };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return {
      ok: false,
      error: error.message.toLowerCase().includes("different")
        ? "La nueva contraseña no puede ser igual a la anterior."
        : "No se pudo actualizar. Intenta de nuevo.",
    };
  }
  return { ok: true };
}
