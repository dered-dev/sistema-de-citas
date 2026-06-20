"use client";

import { useState, useTransition } from "react";
import { Modal } from "@/components/modal";
import { cancelAppointment } from "./actions";

export function CancelButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function confirm() {
    setError("");
    startTransition(async () => {
      const res = await cancelAppointment(id, reason);
      if (res.ok) {
        setOpen(false);
        setReason("");
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="btn-ghost px-3 py-1.5 text-xs text-[var(--color-danger)]"
      >
        Cancelar
      </button>

      <Modal
        open={open}
        onClose={() => !pending && setOpen(false)}
        title="Cancelar cita"
        description="¿Seguro que quieres cancelar esta cita? Esta acción no se puede deshacer."
      >
        <label htmlFor={`reason-${id}`} className="label">
          Motivo (opcional)
        </label>
        <textarea
          id={`reason-${id}`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          placeholder="Cuéntanos por qué cancelas…"
          className="input resize-none"
        />

        {error && (
          <p className="mt-3 rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-sm text-[var(--color-danger)]">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => setOpen(false)}
            disabled={pending}
            className="btn-ghost"
          >
            Volver
          </button>
          <button
            onClick={confirm}
            disabled={pending}
            className="btn inline-flex bg-[var(--color-danger)] text-white hover:brightness-110 disabled:opacity-50"
          >
            {pending ? "Cancelando…" : "Sí, cancelar cita"}
          </button>
        </div>
      </Modal>
    </>
  );
}
