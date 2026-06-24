import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type {
  AppointmentWithRelations,
  Professional,
  Service,
  TimeOff,
  WorkingHour,
} from "@/lib/types";
import { MiAgendaView } from "./mi-agenda-view";
import { DoctorAppointmentActions } from "./appointment-actions";
import { DeleteWorkingHour, DeleteTimeOff, DeleteService } from "./manage";
import { addMyWorkingHour, addMyTimeOff, addMyService } from "./actions";
import { ShareLink } from "@/components/share-link";
import { fmtPrice } from "@/lib/money";
import {
  fmtAppointment as fmt,
  fmtDateOnly as fmtDate,
  WEEKDAYS_SHORT,
} from "@/lib/dates";

export default async function MiAgendaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: professional } = await supabase
    .from("professionals")
    .select("*")
    .eq("profile_id", user!.id)
    .single();

  if (!professional) {
    return (
      <div className="card p-10 text-center">
        <h1 className="text-lg font-semibold">Aún no tienes agenda</h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Tu cuenta no está vinculada a una ficha de profesional. Pide al
          administrador que te vincule.
        </p>
        <Link href="/reservar" className="btn-ghost mt-6">
          Ir a inicio
        </Link>
      </div>
    );
  }

  const pro = professional as Professional;

  // Las tres lecturas dependen solo de pro.id y son independientes entre sí.
  const [{ data: apptData }, { data: hours }, { data: blocks }, { data: svcs }] =
    await Promise.all([
      supabase
        .from("appointments")
        .select(
          "*, professionals(name, specialty), profiles(full_name, email, phone), services(name, price)",
        )
        .eq("professional_id", pro.id)
        .order("starts_at", { ascending: true }),
      supabase
        .from("working_hours")
        .select("*")
        .eq("professional_id", pro.id)
        .order("weekday")
        .order("start_time"),
      supabase
        .from("time_off")
        .select("*")
        .eq("professional_id", pro.id)
        .order("start_date"),
      supabase
        .from("services")
        .select("*")
        .eq("professional_id", pro.id)
        .order("created_at"),
    ]);

  const appointments = (apptData ?? []) as AppointmentWithRelations[];
  const workingHours = (hours ?? []) as WorkingHour[];
  const timeOff = (blocks ?? []) as TimeOff[];
  const services = (svcs ?? []) as Service[];
  const now = Date.now();

  const upcoming = appointments.filter(
    (a) => a.status === "confirmed" && new Date(a.starts_at).getTime() >= now,
  );
  const past = appointments
    .filter(
      (a) => a.status !== "confirmed" || new Date(a.starts_at).getTime() < now,
    )
    .reverse();

  const listSlot = (
    <>
      <section>
        <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
          Próximas
        </h2>
        {upcoming.length === 0 ? (
          <div className="card p-10 text-center text-[var(--color-muted)]">
            No tienes citas próximas.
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
                    <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-[var(--color-surface-2)]">
                      <span className="text-lg font-semibold text-[var(--color-accent-soft)]">
                        {f.time}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium">
                        {a.profiles?.full_name || a.profiles?.email || "Cliente"}
                      </p>
                      <p className="text-sm capitalize text-[var(--color-muted)]">
                        {f.date}
                      </p>
                      {a.services?.name && (
                        <p className="text-xs text-[var(--color-accent-soft)]">
                          {a.services.name} · {fmtPrice(a.services.price)}
                        </p>
                      )}
                      {a.profiles?.phone && (
                        <p className="text-xs text-[var(--color-faint)]">
                          📞 {a.profiles.phone}
                        </p>
                      )}
                      {a.notes && (
                        <p className="mt-1 text-xs text-[var(--color-faint)]">
                          {a.notes}
                        </p>
                      )}
                    </div>
                  </div>
                  <DoctorAppointmentActions id={a.id} status={a.status} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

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
                    · {f.time} ·{" "}
                    {a.profiles?.full_name || a.profiles?.email || "Cliente"}
                  </span>
                  <span
                    className={`chip ${a.status === "cancelled" ? "text-[var(--color-danger)]" : ""}`}
                  >
                    {a.status === "completed"
                      ? "Completada"
                      : a.status === "cancelled"
                        ? "Cancelada"
                        : "Confirmada"}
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
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Mi agenda</h1>
        <p className="mt-1 text-[var(--color-muted)]">
          {pro.name}
          {pro.specialty ? ` · ${pro.specialty}` : ""}
        </p>
      </div>

      <div className="card mb-8 p-4">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
          Tu link público de reserva — compártelo con tus pacientes
        </p>
        <ShareLink path={`/p/${pro.slug ?? pro.id}`} name={pro.name} />
      </div>

      <MiAgendaView
        listSlot={listSlot}
        appointments={appointments}
        professional={{ id: pro.id, name: pro.name }}
      />

      {/* Gestión de disponibilidad */}
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {/* Horario */}
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Mi horario semanal
          </h2>
          {workingHours.length === 0 ? (
            <p className="text-sm text-[var(--color-faint)]">
              Sin horarios. Agrega bloques para recibir reservas.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {workingHours.map((w) => (
                <li
                  key={w.id}
                  className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-3 py-1.5 text-xs"
                >
                  <span className="font-medium">{WEEKDAYS_SHORT[w.weekday]}</span>
                  <span className="text-[var(--color-muted)]">
                    {w.start_time.slice(0, 5)}–{w.end_time.slice(0, 5)}
                  </span>
                  <DeleteWorkingHour id={w.id} />
                </li>
              ))}
            </ul>
          )}
          <form
            action={addMyWorkingHour}
            className="mt-3 flex flex-wrap items-end gap-2"
          >
            <div>
              <label className="label">Día</label>
              <select name="weekday" defaultValue="1" className="input py-2">
                {WEEKDAYS_SHORT.map((d, i) => (
                  <option key={i} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Inicio</label>
              <input
                type="time"
                name="start_time"
                defaultValue="09:00"
                required
                className="input py-2"
              />
            </div>
            <div>
              <label className="label">Fin</label>
              <input
                type="time"
                name="end_time"
                defaultValue="13:00"
                required
                className="input py-2"
              />
            </div>
            <button className="btn-ghost py-2">+ Agregar</button>
          </form>
        </div>

        {/* Bloqueos */}
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Mis fechas bloqueadas
          </h2>
          {timeOff.length === 0 ? (
            <p className="text-sm text-[var(--color-faint)]">
              Sin bloqueos. Agrega festivos o vacaciones.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {timeOff.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-3 py-1.5 text-xs"
                >
                  <span className="font-medium">
                    {t.start_date === t.end_date
                      ? fmtDate(t.start_date)
                      : `${fmtDate(t.start_date)} – ${fmtDate(t.end_date)}`}
                  </span>
                  {t.reason && (
                    <span className="text-[var(--color-muted)]">· {t.reason}</span>
                  )}
                  <DeleteTimeOff id={t.id} />
                </li>
              ))}
            </ul>
          )}
          <form
            action={addMyTimeOff}
            className="mt-3 flex flex-wrap items-end gap-2"
          >
            <div>
              <label className="label">Desde</label>
              <input type="date" name="start_date" required className="input py-2" />
            </div>
            <div>
              <label className="label">Hasta (opcional)</label>
              <input type="date" name="end_date" className="input py-2" />
            </div>
            <div className="min-w-[7rem] flex-1">
              <label className="label">Motivo</label>
              <input
                name="reason"
                placeholder="Vacaciones…"
                className="input py-2"
              />
            </div>
            <button className="btn-ghost py-2">+ Bloquear</button>
          </form>
        </div>
      </div>

      {/* Servicios */}
      <div className="card mt-6 p-5">
        <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
          Mis servicios
        </h2>
        {services.length === 0 ? (
          <p className="text-sm text-[var(--color-faint)]">
            Sin servicios. Sin ellos se reserva con tu duración por defecto (
            {pro.slot_minutes} min).
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {services.map((s) => (
              <li
                key={s.id}
                className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-3 py-1.5 text-xs"
              >
                <span className="font-medium">{s.name}</span>
                <span className="text-[var(--color-muted)]">
                  {s.duration_minutes} min · {fmtPrice(s.price)}
                </span>
                <DeleteService id={s.id} />
              </li>
            ))}
          </ul>
        )}
        <form action={addMyService} className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-[8rem] flex-1">
            <label className="label">Servicio</label>
            <input
              name="name"
              required
              placeholder="Consulta general"
              className="input py-2"
            />
          </div>
          <div>
            <label className="label">Min</label>
            <input
              type="number"
              name="duration_minutes"
              defaultValue={pro.slot_minutes}
              min={5}
              max={240}
              step={5}
              className="input w-20 py-2"
            />
          </div>
          <div>
            <label className="label">Precio</label>
            <input
              type="number"
              name="price"
              min={0}
              step="0.01"
              placeholder="—"
              className="input w-24 py-2"
            />
          </div>
          <button className="btn-ghost py-2">+ Agregar</button>
        </form>
      </div>
    </div>
  );
}
