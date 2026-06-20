"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calendar } from "@/components/calendar";
import { getSlots, createAppointment } from "@/app/(app)/reservar/actions";
import type { Slot } from "@/lib/slots";

export function PublicBooking({
  professionalId,
  professionalName,
  weekdays,
  blocked,
  isAuthed,
  loginHref,
}: {
  professionalId: string;
  professionalName: string;
  weekdays: number[];
  blocked: { start: string; end: string }[];
  isAuthed: boolean;
  loginHref: string;
}) {
  const router = useRouter();
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [loadingSlots, startSlots] = useTransition();
  const [booking, startBooking] = useTransition();

  function selectDate(d: string) {
    setDate(d);
    setSlot(null);
    setError("");
    startSlots(async () => setSlots(await getSlots(professionalId, d)));
  }

  function confirm() {
    if (!slot) return;
    if (!isAuthed) {
      router.push(loginHref);
      return;
    }
    setError("");
    startBooking(async () => {
      const res = await createAppointment(
        professionalId,
        slot.startISO,
        slot.endISO,
        notes,
      );
      if (res.ok) router.push("/mis-citas?nueva=1");
      else {
        setError(res.error);
        if (date) {
          setSlots(await getSlots(professionalId, date));
          setSlot(null);
        }
      }
    });
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div>
        <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
          1 · Elige fecha
        </h2>
        <Calendar
          value={date}
          onSelect={selectDate}
          enabledWeekdays={weekdays}
          disabledRanges={blocked}
        />
      </div>

      <div className="space-y-6">
        <section className="card min-h-[16rem] p-6">
          <h2 className="mb-4 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
            2 · Elige horario
          </h2>
          {!date && (
            <Empty>Selecciona una fecha en el calendario.</Empty>
          )}
          {date && loadingSlots && <Empty>Buscando horarios…</Empty>}
          {date && !loadingSlots && slots && (
            <>
              {slots.length === 0 ? (
                <Empty>No hay horarios disponibles este día.</Empty>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {slots.map((s) =>
                    s.taken ? (
                      <button
                        key={s.startISO}
                        disabled
                        className="cursor-not-allowed rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-bg-soft)]/40 py-2.5 text-sm text-[var(--color-faint)] line-through"
                      >
                        {s.label}
                      </button>
                    ) : (
                      <button
                        key={s.startISO}
                        onClick={() => setSlot(s)}
                        className={`rounded-xl border py-2.5 text-sm font-medium transition ${
                          slot?.startISO === s.startISO
                            ? "border-[var(--color-accent)] bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] text-white"
                            : "border-[var(--color-border)] bg-[var(--color-bg-soft)] text-[var(--color-text)] hover:border-[var(--color-accent)]/60"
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
        </section>

        {slot && (
          <section className="card p-6">
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
              3 · Confirmar
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              {professionalName} ·{" "}
              <span className="capitalize text-[var(--color-text)]">
                {new Date(date + "T00:00:00").toLocaleDateString("es-MX", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </span>{" "}
              · {slot.label} h
            </p>

            {isAuthed && (
              <div className="mt-3">
                <label htmlFor="notes" className="label">
                  Notas (opcional)
                </label>
                <textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Motivo de la cita…"
                  className="input resize-none"
                />
              </div>
            )}

            {error && (
              <p className="mt-3 rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-sm text-[var(--color-danger)]">
                {error}
              </p>
            )}

            <button
              onClick={confirm}
              disabled={booking}
              className="btn-primary mt-4 w-full"
            >
              {booking
                ? "Confirmando…"
                : isAuthed
                  ? "Confirmar cita"
                  : "Inicia sesión para reservar"}
            </button>
            {!isAuthed && (
              <p className="mt-2 text-center text-xs text-[var(--color-faint)]">
                Te llevamos al inicio de sesión y vuelves aquí.
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid h-32 place-items-center text-center text-sm text-[var(--color-faint)]">
      {children}
    </div>
  );
}
