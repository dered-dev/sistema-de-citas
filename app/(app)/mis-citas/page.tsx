import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { AppointmentWithProfessional } from "@/lib/types";
import { CancelButton } from "./cancel-button";
import { RescheduleButton } from "./reschedule-button";
import { MisCitasView } from "./mis-citas-view";
import { AddToCalendar } from "@/components/add-to-calendar";
import { fmtAppointment as fmt, STATUS_LABELS } from "@/lib/dates";
import { fmtPrice } from "@/lib/money";
import { canClientModify, CANCEL_CUTOFF_HOURS } from "@/lib/config";

type MyAppt = AppointmentWithProfessional & {
  services?: { name: string; price: number | null } | null;
};

export default async function MisCitasPage({
  searchParams,
}: {
  searchParams: Promise<{ nueva?: string }>;
}) {
  const { nueva } = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase
    .from("appointments")
    .select("*, professionals(name, specialty), services(name, price)")
    .order("starts_at", { ascending: true });

  const appointments = (data ?? []) as MyAppt[];
  const now = Date.now();

  const upcoming = appointments.filter(
    (a) => a.status === "confirmed" && new Date(a.starts_at).getTime() >= now,
  );
  const past = appointments
    .filter(
      (a) =>
        a.status !== "confirmed" || new Date(a.starts_at).getTime() < now,
    )
    .reverse();

  // Leyenda de profesionales (únicos) a partir de las citas del usuario
  const professionals = Array.from(
    new Map(
      appointments
        .filter((a) => a.professional_id && a.professionals?.name)
        .map((a) => [a.professional_id, a.professionals!.name]),
    ),
  ).map(([id, name]) => ({ id, name }));

  const listSlot = (
    <>
      {/* Próximas */}
      <section>
        <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
          Próximas
        </h2>
        {upcoming.length === 0 ? (
          <div className="card p-10 text-center text-[var(--color-muted)]">
            No tienes citas próximas.{" "}
            <Link href="/reservar" className="text-[var(--color-accent-soft)] hover:underline">
              Reserva una →
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {upcoming.map((a) => {
              const f = fmt(a.starts_at);
              return (
                <li
                  key={a.id}
                  className="card flex items-center justify-between gap-4 p-5"
                >
                  <div className="flex items-center gap-4">
                    <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-[var(--color-surface-2)] text-center">
                      <span className="text-lg font-semibold leading-none text-[var(--color-accent-soft)]">
                        {f.time}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium">
                        {a.professionals?.name ?? "Profesional"}
                      </p>
                      <p className="text-sm capitalize text-[var(--color-muted)]">
                        {f.date}
                        {a.professionals?.specialty
                          ? ` · ${a.professionals.specialty}`
                          : ""}
                      </p>
                      {a.services?.name && (
                        <p className="text-xs text-[var(--color-accent-soft)]">
                          {a.services.name} · {fmtPrice(a.services.price)}
                        </p>
                      )}
                      {a.notes && (
                        <p className="mt-1 text-xs text-[var(--color-faint)]">
                          {a.notes}
                        </p>
                      )}
                      <div className="mt-2">
                        <AddToCalendar
                          title={`Cita con ${a.professionals?.name ?? "profesional"}`}
                          startISO={a.starts_at}
                          endISO={a.ends_at}
                          description={a.notes ?? undefined}
                        />
                      </div>
                    </div>
                  </div>
                  {canClientModify(a.starts_at) ? (
                    <div className="flex items-center gap-2">
                      <RescheduleButton
                        id={a.id}
                        professionalId={a.professional_id}
                        professionalName={a.professionals?.name ?? "el profesional"}
                        serviceId={a.service_id}
                      />
                      <CancelButton id={a.id} />
                    </div>
                  ) : (
                    <span className="max-w-[12rem] text-right text-xs text-[var(--color-faint)]">
                      No se puede cambiar con menos de {CANCEL_CUTOFF_HOURS} h de
                      anticipación.
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Historial */}
      {past.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Historial
          </h2>
          <ul className="space-y-2">
            {past.map((a) => {
              const f = fmt(a.starts_at);
              return (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[var(--color-border-soft)] px-5 py-3 text-sm"
                >
                  <span className="text-[var(--color-muted)]">
                    <span className="capitalize text-[var(--color-text)]">
                      {f.date}
                    </span>{" "}
                    · {f.time} · {a.professionals?.name ?? "Profesional"}
                  </span>
                  <span className="flex items-center gap-2">
                    {a.status === "cancelled" && a.cancellation_reason && (
                      <span
                        className="hidden max-w-[16rem] truncate text-xs text-[var(--color-faint)] sm:inline"
                        title={a.cancellation_reason}
                      >
                        “{a.cancellation_reason}”
                      </span>
                    )}
                    <span
                      className={`chip ${
                        a.status === "cancelled"
                          ? "text-[var(--color-danger)]"
                          : ""
                      }`}
                    >
                      {STATUS_LABELS[a.status]}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );

  return (
    <div>
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Mis citas</h1>
          <p className="mt-1 text-[var(--color-muted)]">
            Gestiona tus próximas reservas.
          </p>
        </div>
        <Link href="/reservar" className="btn-primary">
          Nueva cita
        </Link>
      </div>

      {nueva && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-[var(--color-success)]/30 bg-[var(--color-success)]/10 px-4 py-3 text-sm text-[var(--color-success)]">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--color-success)]/20">
            ✓
          </span>
          ¡Tu cita quedó confirmada!
        </div>
      )}

      <MisCitasView
        listSlot={listSlot}
        appointments={appointments}
        professionals={professionals}
      />
    </div>
  );
}
