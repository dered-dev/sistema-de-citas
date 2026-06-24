"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/modal";
import { Calendar } from "@/components/calendar";
import { getSlots, getProfessionalAvailability } from "../reservar/actions";
import type { Slot } from "@/lib/slots";
import { rescheduleAppointment } from "./actions";

interface Props {
  id: string;
  professionalId: string;
  professionalName: string;
  serviceId?: string | null;
}

export function RescheduleButton({
  id,
  professionalId,
  professionalName,
  serviceId,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [blocked, setBlocked] = useState<{ start: string; end: string }[]>([]);
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [error, setError] = useState("");
  const [loadingSlots, startSlots] = useTransition();
  const [saving, startSaving] = useTransition();

  async function openModal() {
    setOpen(true);
    setDate(null);
    setSlots(null);
    setSlot(null);
    setError("");
    const avail = await getProfessionalAvailability(professionalId);
    setWeekdays(avail.weekdays);
    setBlocked(avail.blocked);
  }

  function selectDate(d: string) {
    setDate(d);
    setSlot(null);
    setError("");
    startSlots(async () => {
      setSlots(await getSlots(professionalId, d, serviceId ?? undefined));
    });
  }

  function confirm() {
    if (!slot) return;
    setError("");
    startSaving(async () => {
      const res = await rescheduleAppointment(id, slot.startISO, slot.endISO);
      if (res.ok) {
        setOpen(false);
        router.refresh();
      } else {
        setError(res.error);
        if (date) {
          setSlots(await getSlots(professionalId, date, serviceId ?? undefined));
          setSlot(null);
        }
      }
    });
  }

  return (
    <>
      <button
        onClick={openModal}
        className="btn-ghost px-3 py-1.5 text-xs"
      >
        Reagendar
      </button>

      <Modal
        open={open}
        onClose={() => !saving && setOpen(false)}
        title="Reagendar cita"
        description={`Elige una nueva fecha y horario con ${professionalName}.`}
      >
        <Calendar
          value={date}
          onSelect={selectDate}
          enabledWeekdays={weekdays}
          disabledRanges={blocked}
        />

        <div className="mt-4">
          {!date && (
            <p className="text-center text-sm text-[var(--color-faint)]">
              Selecciona una fecha.
            </p>
          )}
          {date && loadingSlots && (
            <p className="text-center text-sm text-[var(--color-faint)]">
              Buscando horarios…
            </p>
          )}
          {date && !loadingSlots && slots && (
            <>
              {slots.length === 0 ? (
                <p className="text-center text-sm text-[var(--color-faint)]">
                  No hay horarios disponibles este día.
                </p>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {slots.map((s) =>
                    s.taken ? (
                      <button
                        key={s.startISO}
                        disabled
                        className="cursor-not-allowed rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-bg-soft)]/40 py-2 text-sm text-[var(--color-faint)] line-through"
                      >
                        {s.label}
                      </button>
                    ) : (
                      <button
                        key={s.startISO}
                        onClick={() => setSlot(s)}
                        className={`rounded-lg border py-2 text-sm font-medium transition ${
                          slot?.startISO === s.startISO
                            ? "border-[var(--color-accent)] bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] text-white"
                            : "border-[var(--color-border)] bg-[var(--color-bg-soft)] hover:border-[var(--color-accent)]/60"
                        }`}
                      >
                        {s.label}
                      </button>
                    ),
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {error && (
          <p className="mt-3 rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-sm text-[var(--color-danger)]">
            {error}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={() => setOpen(false)}
            disabled={saving}
            className="btn-ghost"
          >
            Volver
          </button>
          <button
            onClick={confirm}
            disabled={!slot || saving}
            className="btn-primary"
          >
            {saving ? "Reagendando…" : "Confirmar nuevo horario"}
          </button>
        </div>
      </Modal>
    </>
  );
}
