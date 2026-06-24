import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { NuevaContrasenaForm } from "./form";

/**
 * La sesión de recuperación la establece /auth/callback (server) antes de
 * redirigir aquí, así que validamos en el SERVIDOR (las cookies de auth no
 * siempre son legibles por el cliente).
 */
export default async function NuevaContrasenaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] text-white shadow-lg">
              ◷
            </span>
            Citas
          </Link>
        </div>

        <div className="card p-8">
          {user ? (
            <NuevaContrasenaForm />
          ) : (
            <div className="text-center">
              <h1 className="text-xl font-semibold">Enlace no válido</h1>
              <p className="mt-2 text-sm text-[var(--color-muted)]">
                Este enlace de recuperación expiró o no es válido. Solicita uno
                nuevo y ábrelo en este mismo navegador.
              </p>
              <Link
                href="/recuperar"
                className="btn-primary mt-6 inline-block w-full"
              >
                Solicitar nuevo enlace
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
