"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calendar } from "@/components/calendar";
import { getSlots, createAppointment } from "@/app/(app)/reservar/actions";
import { fmtPrice } from "@/lib/money";
import type { Slot } from "@/lib/slots";
import type { Service } from "@/lib/types";

export function PublicBooking({
  professionalId,
  professionalName,
  weekdays,
  blocked,
  services,
  isAuthed,
  loginHref,
}: {
  professionalId: string;
  professionalName: string;
  weekdays: number[];
  blocked: { start: string; end: string }[];
  services: Service[];
  isAuthed: boolean;
  loginHref: string;
}) {
  const router = useRouter();
  const [service, setService] = useState<Service | null>(
    services.length === 1 ? services[0] : null,
  );
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [loadingSlots, startSlots] = useTransition();
  const [booking, startBooking] = useTransition();

  function selectService(s: Service) {
    setService(s);
    setDate(null);
    setSlots(null);
    setSlot(null);
    setError("");
  }

  function selectDate(d: string) {
    setDate(d);
    setSlot(null);
    setError("");
    startSlots(async () =>
      setSlots(await getSlots(professionalId, d, service?.id)),
    );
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
        undefined,
        service?.id,
      );
      if (res.ok) router.push("/mis-citas?nueva=1");
      else {
        setError(res.error);
        if (date) {
          setSlots(await getSlots(professionalId, date, service?.id));
          setSlot(null);
        }
      }
    });
  }

  const dateUnlocked = services.length === 0 || service;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-6">
        {services.length > 0 && (
          <div>
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
              Elige servicio
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {services.map((s) => (
                <button
                  key={s.id}
                  onClick={() => selectService(s)}
                  className={`rounded-xl border p-3 text-left transition ${
                    service?.id === s.id
                      ? "border-[var(--color-accent)] bg-[var(--color-surface-2)]"
                      : "border-[var(--color-border)] bg-[var(--color-bg-soft)] hover:border-[var(--color-accent)]/50"
                  }`}
                >
                  <span className="block font-medium">{s.name}</span>
                  <span className="block text-xs text-[var(--color-muted)]">
                    {s.duration_minutes} min · {fmtPrice(s.price)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {dateUnlocked && (
          <div>
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
              Elige fecha
            </h2>
            <Calendar
              value={date}
              onSelect={selectDate}
              enabledWeekdays={weekdays}
              disabledRanges={blocked}
            />
          </div>
        )}
      </div>

      <div className="space-y-6">
        <section className="card min-h-[16rem] p-6">
          <h2 className="mb-4 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Elige horario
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
              Confirmar
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              {professionalName}
              {service && (
                <>
                  {" · "}
                  <span className="text-[var(--color-text)]">
                    {service.name} ({fmtPrice(service.price)})
                  </span>
                </>
              )}{" "}
              ·{" "}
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
