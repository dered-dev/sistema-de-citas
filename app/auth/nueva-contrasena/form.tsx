"use client";

import { useState, useTransition } from "react";
import { updatePassword } from "./actions";

export function NuevaContrasenaForm() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    start(async () => {
      const res = await updatePassword(password);
      if (res.ok) {
        setDone(true);
        setTimeout(() => window.location.assign("/reservar"), 1500);
      } else {
        setError(res.error);
      }
    });
  }

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--color-success)]/15 text-2xl">
          ✓
        </div>
        <h1 className="text-xl font-semibold">Contraseña actualizada</h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Te llevamos a tu cuenta…
        </p>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-xl font-semibold">Nueva contraseña</h1>
      <p className="mt-1.5 text-sm text-[var(--color-muted)]">
        Elige una contraseña nueva para tu cuenta.
      </p>

      {error && (
        <div className="mt-4 rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-4 py-3 text-sm text-[var(--color-danger)]">
          {error}
        </div>
      )}

      <form onSubmit={submit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="password" className="label">
            Nueva contraseña
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="input"
          />
        </div>
        <div>
          <label htmlFor="confirm" className="label">
            Confirmar contraseña
          </label>
          <input
            id="confirm"
            type="password"
            required
            minLength={6}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="••••••••"
            className="input"
          />
        </div>
        <button type="submit" disabled={pending} className="btn-primary w-full">
          {pending ? "Guardando…" : "Guardar contraseña"}
        </button>
      </form>
    </>
  );
}
