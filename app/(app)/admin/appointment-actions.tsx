"use client";

import { useState, useTransition } from "react";
import { Modal } from "@/components/modal";
import { setAppointmentStatus } from "./actions";
import type { AppointmentStatus } from "@/lib/types";

export function AppointmentActions({
  id,
  status,
}: {
  id: string;
  status: AppointmentStatus;
}) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  if (status !== "confirmed") return null;

  function cancel() {
    start(async () => {
      await setAppointmentStatus(id, "cancelled", reason);
      setOpen(false);
      setReason("");
    });
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          disabled={pending}
          onClick={() => start(() => void setAppointmentStatus(id, "completed"))}
          className="rounded-lg bg-[var(--color-success)]/15 px-3 py-1.5 text-xs font-medium text-[var(--color-success)] transition hover:bg-[var(--color-success)]/25 disabled:opacity-50"
        >
          Completar
        </button>
        <button
          disabled={pending}
          onClick={() => setOpen(true)}
          className="rounded-lg bg-[var(--color-danger)]/15 px-3 py-1.5 text-xs font-medium text-[var(--color-danger)] transition hover:bg-[var(--color-danger)]/25 disabled:opacity-50"
        >
          Cancelar
        </button>
      </div>

      <Modal
        open={open}
        onClose={() => !pending && setOpen(false)}
        title="Cancelar cita"
        description="Se notificará al cliente como cancelada. Esta acción no se puede deshacer."
      >
        <label htmlFor={`admin-reason-${id}`} className="label">
          Motivo (opcional)
        </label>
        <textarea
          id={`admin-reason-${id}`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          placeholder="Motivo de la cancelación…"
          className="input resize-none"
        />
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => setOpen(false)}
            disabled={pending}
            className="btn-ghost"
          >
            Volver
          </button>
          <button
            onClick={cancel}
            disabled={pending}
            className="btn inline-flex bg-[var(--color-danger)] text-white hover:brightness-110 disabled:opacity-50"
          >
            {pending ? "Cancelando…" : "Sí, cancelar"}
          </button>
        </div>
      </Modal>
    </>
  );
}
