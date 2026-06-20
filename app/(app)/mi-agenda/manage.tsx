"use client";

import { useTransition } from "react";
import { deleteMyWorkingHour, deleteMyTimeOff } from "./actions";

export function DeleteWorkingHour({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => void deleteMyWorkingHour(id))}
      className="text-[var(--color-faint)] transition hover:text-[var(--color-danger)] disabled:opacity-50"
      aria-label="Eliminar horario"
      title="Eliminar"
    >
      ✕
    </button>
  );
}

export function DeleteTimeOff({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => void deleteMyTimeOff(id))}
      className="text-[var(--color-faint)] transition hover:text-[var(--color-danger)] disabled:opacity-50"
      aria-label="Eliminar bloqueo"
      title="Eliminar bloqueo"
    >
      ✕
    </button>
  );
}
