"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/modal";
import { createProfessional } from "../actions";

export function NewProfessionalButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      await createProfessional(fd);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary">
        + Nuevo profesional
      </button>

      <Modal
        open={open}
        onClose={() => !pending && setOpen(false)}
        title="Nuevo profesional"
        description="Después agrega su horario semanal para que aparezca como reservable."
      >
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="label">Nombre</label>
            <input
              name="name"
              required
              autoFocus
              className="input"
              placeholder="Dra. Ana Torres"
            />
          </div>
          <div>
            <label className="label">Especialidad</label>
            <input
              name="specialty"
              className="input"
              placeholder="Medicina general"
            />
          </div>
          <div>
            <label className="label">Duración de cita (min)</label>
            <input
              type="number"
              name="slot_minutes"
              defaultValue={30}
              min={5}
              max={240}
              step={5}
              className="input"
            />
          </div>
          <div>
            <label className="label">Bio (opcional)</label>
            <textarea name="bio" rows={3} className="input resize-none" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={pending}
              className="btn-ghost"
            >
              Cancelar
            </button>
            <button type="submit" disabled={pending} className="btn-primary">
              {pending ? "Creando…" : "Crear profesional"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
