"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calendar } from "@/components/calendar";
import { Modal } from "@/components/modal";
import { WEEKDAYS_SHORT } from "@/lib/dates";
import { fmtPrice } from "@/lib/money";
import type { Professional, Service } from "@/lib/types";
import type { Slot } from "@/lib/slots";
import { getSlots, createAppointment } from "./actions";

export interface ProfessionalWithDays extends Professional {
  weekdays: number[];
  blocked: { start: string; end: string }[];
  services: Service[];
}

function formatDateLabel(dateStr: string) {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function BookingFlow({
  professionals,
  defaultPhone = "",
}: {
  professionals: ProfessionalWithDays[];
  defaultPhone?: string;
}) {
  const router = useRouter();
  const [pro, setPro] = useState<ProfessionalWithDays | null>(null);
  const [service, setService] = useState<Service | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [notes, setNotes] = useState("");
  const [phone, setPhone] = useState(defaultPhone);
  const [error, setError] = useState("");
  const [infoPro, setInfoPro] = useState<ProfessionalWithDays | null>(null);
  const [loadingSlots, startSlots] = useTransition();
  const [booking, startBooking] = useTransition();

  function selectPro(p: ProfessionalWithDays) {
    setPro(p);
    // Si solo tiene un servicio, lo elige automáticamente.
    setService(p.services.length === 1 ? p.services[0] : null);
    setDate(null);
    setSlots(null);
    setSlot(null);
    setError("");
  }

  function selectService(s: Service) {
    setService(s);
    setDate(null);
    setSlots(null);
    setSlot(null);
    setError("");
  }

  function selectDate(d: string) {
    if (!pro) return;
    setDate(d);
    setSlot(null);
    setError("");
    startSlots(async () => {
      const result = await getSlots(pro.id, d, service?.id);
      setSlots(result);
    });
  }

  function confirm() {
    if (!pro || !slot) return;
    setError("");
    startBooking(async () => {
      const res = await createAppointment(
        pro.id,
        slot.startISO,
        slot.endISO,
        notes,
        phone,
        service?.id,
      );
      if (res.ok) {
        router.push("/mis-citas?nueva=1");
      } else {
        setError(res.error);
        // Recargar slots por si el horario se ocupó
        if (date) {
          setSlots(await getSlots(pro.id, date, service?.id));
          setSlot(null);
        }
      }
    });
  }

  return (
    <>
    <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
      {/* Columna izquierda: profesional + calendario */}
      <div className="space-y-6">
        <section>
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Profesional
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {professionals.map((p) => {
              const active = pro?.id === p.id;
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-3 rounded-2xl border p-4 transition ${
                    active
                      ? "border-[var(--color-accent)] bg-[var(--color-surface-2)]"
                      : "border-[var(--color-border)] bg-[var(--color-surface)]/60 hover:border-[var(--color-accent)]/50"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectPro(p)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] text-sm font-semibold text-white">
                      {initials(p.name)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block truncate text-xs text-[var(--color-muted)]">
                        {p.specialty} · {p.slot_minutes} min
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInfoPro(p)}
                    title="Ver perfil del profesional"
                    className="shrink-0 rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs text-[var(--color-muted)] transition hover:border-[var(--color-accent)]/50 hover:text-[var(--color-text)]"
                  >
                    Ver perfil
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {pro && pro.services.length > 0 && (
          <section>
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
              Servicio
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {pro.services.map((s) => {
                const active = service?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => selectService(s)}
                    className={`rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-[var(--color-accent)] bg-[var(--color-surface-2)]"
                        : "border-[var(--color-border)] bg-[var(--color-surface)]/60 hover:border-[var(--color-accent)]/50"
                    }`}
                  >
                    <span className="block font-medium">{s.name}</span>
                    <span className="block text-xs text-[var(--color-muted)]">
                      {s.duration_minutes} min · {fmtPrice(s.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {pro && (pro.services.length === 0 || service) && (
          <section>
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
              Fecha
            </h2>
            <Calendar
              value={date}
              onSelect={selectDate}
              enabledWeekdays={pro.weekdays}
              disabledRanges={pro.blocked}
            />
          </section>
        )}
      </div>

      {/* Columna derecha: horarios + confirmación */}
      <div className="space-y-6">
        <section className="card min-h-[20rem] p-6">
          <h2 className="mb-4 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Horario
          </h2>

          {!pro && (
            <Empty>Selecciona un profesional para empezar.</Empty>
          )}
          {pro && !date && <Empty>Elige una fecha en el calendario.</Empty>}
          {pro && date && loadingSlots && <Empty>Buscando horarios…</Empty>}

          {pro && date && !loadingSlots && slots && (
            <>
              <p className="mb-4 text-sm capitalize text-[var(--color-text)]">
                {formatDateLabel(date)}
              </p>
              {slots.length === 0 ? (
                <Empty>No hay horarios disponibles este día.</Empty>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {slots.map((s) => {
                      const active = slot?.startISO === s.startISO;
                      if (s.taken) {
                        return (
                          <button
                            key={s.startISO}
                            type="button"
                            disabled
                            title="Horario ocupado"
                            className="cursor-not-allowed rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-bg-soft)]/40 py-2.5 text-sm font-medium text-[var(--color-faint)] line-through"
                          >
                            {s.label}
                          </button>
                        );
                      }
                      return (
                        <button
                          key={s.startISO}
                          type="button"
                          onClick={() => setSlot(s)}
                          className={`rounded-xl border py-2.5 text-sm font-medium transition ${
                            active
                              ? "border-[var(--color-accent)] bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] text-white"
                              : "border-[var(--color-border)] bg-[var(--color-bg-soft)] text-[var(--color-text)] hover:border-[var(--color-accent)]/60"
                          }`}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                  {slots.every((s) => s.taken) && (
                    <p className="mt-4 text-center text-sm text-[var(--color-faint)]">
                      Todos los horarios de este día están ocupados.
                    </p>
                  )}
                  <p className="mt-4 flex items-center gap-2 text-xs text-[var(--color-faint)]">
                    <span className="inline-block h-3 w-5 rounded border border-dashed border-[var(--color-border)]" />
                    Tachado = ocupado
                  </p>
                </>
              )}
            </>
          )}
        </section>

        {slot && pro && date && (
          <section className="card p-6">
            <h2 className="mb-4 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
              Confirmar
            </h2>

            <dl className="space-y-2 text-sm">
              <Row label="Profesional" value={pro.name} />
              {service && (
                <Row
                  label="Servicio"
                  value={`${service.name} · ${fmtPrice(service.price)}`}
                />
              )}
              <Row label="Fecha" value={formatDateLabel(date)} capitalize />
              <Row label="Hora" value={`${slot.label} h`} />
            </dl>

            <div className="mt-4">
              <label htmlFor="phone" className="label">
                Teléfono de contacto
              </label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="55 1234 5678"
                className="input"
              />
            </div>

            <div className="mt-3">
              <label htmlFor="notes" className="label">
                Motivo de la cita (opcional)
              </label>
              <textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Cuéntanos el motivo o detalles…"
                className="input resize-none"
              />
            </div>

            {error && (
              <p className="mt-3 rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-sm text-[var(--color-danger)]">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={confirm}
              disabled={booking}
              className="btn-primary mt-5 w-full"
            >
              {booking ? "Confirmando…" : "Confirmar cita"}
            </button>
          </section>
        )}
      </div>
    </div>

      {/* Modal de perfil del profesional (referencia, sin calendario) */}
      <Modal
        open={!!infoPro}
        onClose={() => setInfoPro(null)}
        title={infoPro?.name ?? ""}
        description={infoPro?.specialty ?? undefined}
      >
        {infoPro && (
          <div>
            <div className="flex items-center gap-4">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] text-xl font-semibold text-white">
                {initials(infoPro.name)}
              </span>
              <div className="flex flex-wrap gap-2">
                <span className="chip">{infoPro.slot_minutes} min por cita</span>
                {infoPro.weekdays.length > 0 && (
                  <span className="chip">
                    {[...infoPro.weekdays]
                      .sort((a, b) => a - b)
                      .map((d) => WEEKDAYS_SHORT[d])
                      .join(" · ")}
                  </span>
                )}
              </div>
            </div>
            {infoPro.bio ? (
              <p className="mt-4 text-sm text-[var(--color-muted)]">
                {infoPro.bio}
              </p>
            ) : (
              <p className="mt-4 text-sm text-[var(--color-faint)]">
                Sin descripción.
              </p>
            )}
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  selectPro(infoPro);
                  setInfoPro(null);
                }}
                className="btn-primary"
              >
                Reservar con {infoPro.name}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid h-40 place-items-center text-center text-sm text-[var(--color-faint)]">
      {children}
    </div>
  );
}

function Row({
  label,
  value,
  capitalize,
}: {
  label: string;
  value: string;
  capitalize?: boolean;
}) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-[var(--color-muted)]">{label}</dt>
      <dd className={`text-right font-medium ${capitalize ? "capitalize" : ""}`}>
        {value}
      </dd>
    </div>
  );
}
