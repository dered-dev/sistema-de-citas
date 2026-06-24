"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Tab = "password" | "magic";
type Mode = "signin" | "signup";

/** Traduce los errores comunes de Supabase Auth a mensajes claros en español. */
function authErrorEs(err: { message?: string; code?: string }): string {
  const m = (err.message || "").toLowerCase();
  const c = err.code || "";
  if (c === "user_already_exists" || m.includes("already registered"))
    return "Ese correo ya está registrado. Inicia sesión.";
  if (c === "invalid_credentials" || m.includes("invalid login"))
    return "Correo o contraseña incorrectos.";
  if (m.includes("email not confirmed"))
    return "Tu correo aún no está confirmado. Revisa tu bandeja o usa el enlace mágico.";
  if (c === "weak_password" || (m.includes("at least") && m.includes("character")))
    return "La contraseña debe tener al menos 6 caracteres.";
  if (m.includes("rate limit"))
    return "Demasiados intentos. Espera un momento e inténtalo de nuevo.";
  if (m.includes("signups not allowed"))
    return "El registro está deshabilitado por ahora.";
  return "No se pudo completar. Inténtalo de nuevo.";
}

function isAlreadyRegistered(err: { message?: string; code?: string }): boolean {
  return (
    err.code === "user_already_exists" ||
    (err.message || "").toLowerCase().includes("already registered")
  );
}

function LoginForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/reservar";
  const authError = params.get("error");

  const [tab, setTab] = useState<Tab>("password");
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setMessage("");
    const supabase = createClient();

    const fn =
      mode === "signin"
        ? supabase.auth.signInWithPassword({ email, password })
        : supabase.auth.signUp({ email, password });

    const { data, error } = await fn;

    if (error) {
      setStatus("error");
      setMessage(authErrorEs(error));
      // Si el correo ya existe al registrarse, cambia a "Iniciar sesión"
      // dejando el correo/contraseña escritos.
      if (mode === "signup" && isAlreadyRegistered(error)) {
        setMode("signin");
      }
      return;
    }

    // Sin sesión tras registrarse = el proyecto exige confirmar el correo.
    if (mode === "signup" && !data.session) {
      setStatus("error");
      setMessage(
        "Te enviamos un correo para confirmar tu cuenta. Ábrelo para activar tu acceso.",
      );
      return;
    }

    // Sesión lista: recarga completa para que el servidor lea la cookie.
    window.location.assign(next);
  }

  async function handleMagic(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setMessage("");
    const supabase = createClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin;

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });

    if (error) {
      setStatus("error");
      setMessage(authErrorEs(error));
    } else {
      setStatus("sent");
    }
  }

  return (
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
              Enviamos un enlace de acceso a{" "}
              <span className="text-[var(--color-text)]">{email}</span>. Ábrelo
              en este dispositivo para iniciar sesión.
            </p>
            <button
              type="button"
              onClick={() => setStatus("idle")}
              className="btn-ghost mt-6 w-full"
            >
              Volver
            </button>
          </div>
        ) : (
          <>
            {/* Pestañas */}
            <div className="mb-6 inline-flex w-full gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-1">
              {(
                [
                  ["password", "Contraseña"],
                  ["magic", "Enlace mágico"],
                ] as [Tab, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setTab(key);
                    setStatus("idle");
                    setMessage("");
                  }}
                  className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    tab === key
                      ? "bg-[var(--color-surface-2)] text-[var(--color-text)]"
                      : "text-[var(--color-muted)] hover:text-[var(--color-text)]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {(authError || status === "error") && (
              <div className="mb-4 rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-4 py-3 text-sm text-[var(--color-danger)]">
                {message || "No pudimos validar el enlace. Inténtalo de nuevo."}
              </div>
            )}

            {tab === "password" ? (
              <>
                <h1 className="text-xl font-semibold">
                  {mode === "signin" ? "Inicia sesión" : "Crea tu cuenta"}
                </h1>
                <p className="mt-1.5 text-sm text-[var(--color-muted)]">
                  {mode === "signin"
                    ? "Con tu correo y contraseña."
                    : "Regístrate con correo y contraseña."}
                </p>

                <form onSubmit={handlePassword} className="mt-6 space-y-4">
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
                  <div>
                    <label htmlFor="password" className="label">
                      Contraseña
                    </label>
                    <input
                      id="password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="input"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={status === "loading"}
                    className="btn-primary w-full"
                  >
                    {status === "loading"
                      ? "Un momento…"
                      : mode === "signin"
                        ? "Entrar"
                        : "Crear cuenta"}
                  </button>
                </form>

                {mode === "signin" && (
                  <p className="mt-3 text-center text-sm">
                    <Link
                      href="/recuperar"
                      className="text-[var(--color-muted)] hover:text-[var(--color-text)] hover:underline"
                    >
                      ¿Olvidaste tu contraseña?
                    </Link>
                  </p>
                )}

                <p className="mt-4 text-center text-sm text-[var(--color-muted)]">
                  {mode === "signin" ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?"}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode(mode === "signin" ? "signup" : "signin");
                      setStatus("idle");
                      setMessage("");
                    }}
                    className="font-medium text-[var(--color-accent-soft)] hover:underline"
                  >
                    {mode === "signin" ? "Regístrate" : "Inicia sesión"}
                  </button>
                </p>
              </>
            ) : (
              <>
                <h1 className="text-xl font-semibold">Enlace mágico</h1>
                <p className="mt-1.5 text-sm text-[var(--color-muted)]">
                  Te enviaremos un enlace de acceso. Sin contraseñas.
                </p>
                <form onSubmit={handleMagic} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="email-magic" className="label">
                      Correo electrónico
                    </label>
                    <input
                      id="email-magic"
                      type="email"
                      required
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
                    {status === "loading" ? "Enviando…" : "Enviar enlace mágico"}
                  </button>
                </form>
              </>
            )}
          </>
        )}
      </div>

      <p className="mt-6 text-center text-xs text-[var(--color-faint)]">
        Al continuar aceptas los términos del servicio.
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
