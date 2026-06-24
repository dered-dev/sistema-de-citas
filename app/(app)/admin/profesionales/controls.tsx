"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  toggleProfessional,
  deleteWorkingHour,
  deleteTimeOff,
  deleteService,
  assignDoctor,
  unassignDoctor,
  updateSlug,
} from "../actions";
import { slugify } from "@/lib/slug";

export function DeleteService({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => void deleteService(id))}
      className="text-[var(--color-faint)] transition hover:text-[var(--color-danger)] disabled:opacity-50"
      aria-label="Eliminar servicio"
      title="Eliminar servicio"
    >
      ✕
    </button>
  );
}

export function SlugEditor({
  professionalId,
  currentSlug,
}: {
  professionalId: string;
  currentSlug: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(currentSlug);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const preview = slugify(value);
  const changed = preview !== currentSlug;

  function save() {
    setMsg(null);
    start(async () => {
      const res = await updateSlug(professionalId, value);
      if (res.ok) {
        setValue(res.slug);
        setMsg({ ok: true, text: "Guardado." });
        router.refresh();
      } else {
        setMsg({ ok: false, text: res.error });
      }
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-[var(--color-faint)]">/p/</span>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="dra-ana-torres"
          className="input w-auto min-w-[12rem] flex-1 py-1.5 text-sm"
        />
        <button
          onClick={save}
          disabled={pending || !changed || !preview}
          className="btn-ghost py-1.5 text-xs disabled:opacity-50"
        >
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
      {changed && preview && (
        <p className="mt-1 text-xs text-[var(--color-faint)]">
          Quedará como{" "}
          <span className="text-[var(--color-accent-soft)]">/p/{preview}</span>
        </p>
      )}
      {msg && (
        <p
          className={`mt-1 text-xs ${
            msg.ok ? "text-[var(--color-success)]" : "text-[var(--color-danger)]"
          }`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}

export function ToggleActive({
  id,
  active,
}: {
  id: string;
  active: boolean;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => void toggleProfessional(id, !active))}
      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
        active
          ? "bg-[var(--color-success)]/15 text-[var(--color-success)] hover:bg-[var(--color-success)]/25"
          : "bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-text)]"
      }`}
    >
      {active ? "Activo" : "Inactivo"}
    </button>
  );
}

export function DeleteWorkingHour({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => void deleteWorkingHour(id))}
      className="text-[var(--color-faint)] transition hover:text-[var(--color-danger)] disabled:opacity-50"
      aria-label="Eliminar horario"
      title="Eliminar"
    >
      ✕
    </button>
  );
}

export function DoctorAssign({
  professionalId,
  loginEmail,
  linked,
}: {
  professionalId: string;
  loginEmail: string | null;
  linked: boolean;
}) {
  const [email, setEmail] = useState(loginEmail ?? "");
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  function assign() {
    setMsg("");
    start(async () => {
      const res = await assignDoctor(professionalId, email);
      if (!res.ok) setMsg(res.error);
      else
        setMsg(
          res.linked
            ? "Vinculado: la cuenta ya es doctor."
            : "Guardado: será doctor al registrarse con ese correo.",
        );
    });
  }

  function unassign() {
    setMsg("");
    start(async () => {
      await unassignDoctor(professionalId);
      setEmail("");
    });
  }

  return (
    <div className="mt-4 border-t border-[var(--color-border-soft)] pt-4">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
        Cuenta de doctor
      </p>
      {linked ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="chip text-[var(--color-success)]">
            ● Vinculada: {loginEmail}
          </span>
          <button
            onClick={unassign}
            disabled={pending}
            className="btn-ghost py-1.5 text-xs disabled:opacity-50"
          >
            Desvincular
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[12rem] flex-1">
            <label className="label">Correo de acceso del doctor</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="doctor@correo.com"
              className="input py-2"
            />
          </div>
          <button
            onClick={assign}
            disabled={pending || !email}
            className="btn-ghost py-2 disabled:opacity-50"
          >
            {pending ? "Guardando…" : "Vincular"}
          </button>
        </div>
      )}
      {loginEmail && !linked && (
        <p className="mt-2 text-xs text-[var(--color-warning)]">
          Pendiente: {loginEmail} se vinculará cuando inicie sesión por primera
          vez.
        </p>
      )}
      {msg && <p className="mt-2 text-xs text-[var(--color-muted)]">{msg}</p>}
    </div>
  );
}

export function DeleteTimeOff({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => void deleteTimeOff(id))}
      className="text-[var(--color-faint)] transition hover:text-[var(--color-danger)] disabled:opacity-50"
      aria-label="Eliminar bloqueo"
      title="Eliminar bloqueo"
    >
      ✕
    </button>
  );
}
