"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function RecuperarPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setMessage("");
    const supabase = createClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;

    // Flujo PKCE: el code llega a /auth/callback (que canjea la sesión) y de ahí
    // a /auth/nueva-contrasena. Para que funcione cross-device, alternativa:
    // editar la plantilla a token_hash -> /auth/confirm (ver CLAUDE.md).
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/auth/callback?next=/auth/nueva-contrasena`,
    });

    if (error) {
      setStatus("error");
      setMessage(
        error.message.toLowerCase().includes("rate limit")
          ? "Demasiados intentos. Espera un momento e inténtalo de nuevo."
          : "No se pudo enviar el correo. Inténtalo de nuevo.",
      );
    } else {
      // Por seguridad Supabase responde ok aunque el correo no exista.
      setStatus("sent");
    }
  }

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
          {status === "sent" ? (
            <div className="text-center">
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--color-success)]/15 text-2xl">
                ✓
              </div>
              <h1 className="text-xl font-semibold">Revisa tu correo</h1>
              <p className="mt-2 text-sm text-[var(--color-muted)]">
                Si existe una cuenta con{" "}
                <span className="text-[var(--color-text)]">{email}</span>, te
                enviamos un enlace para restablecer tu contraseña. Ábrelo en este
                mismo navegador.
              </p>
              <Link href="/login" className="btn-ghost mt-6 inline-block w-full">
                Volver a iniciar sesión
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-xl font-semibold">Recupera tu contraseña</h1>
              <p className="mt-1.5 text-sm text-[var(--color-muted)]">
                Te enviaremos un enlace para crear una nueva.
              </p>

              {status === "error" && (
                <div className="mt-4 rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-4 py-3 text-sm text-[var(--color-danger)]">
                  {message}
                </div>
              )}

              <form onSubmit={submit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="email" className="label">
                    Correo electrónico
                  </label>
                  <input
                    id="email"
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    className="input"
                  />
                </div>
                <button
                  type="submit"
                  disabled={status === "loading"}
                  className="btn-primary w-full"
                >
                  {status === "loading" ? "Enviando…" : "Enviar enlace"}
                </button>
              </form>

              <p className="mt-4 text-center text-sm text-[var(--color-muted)]">
                <Link
                  href="/login"
                  className="font-medium text-[var(--color-accent-soft)] hover:underline"
                >
                  Volver a iniciar sesión
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
