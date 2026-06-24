import { createClient } from "@/lib/supabase/server";
import type {
  Professional,
  Service,
  TimeOff,
  WorkingHour,
} from "@/lib/types";
import {
  addWorkingHour,
  addTimeOff,
  addService,
  updateProfessionalSettings,
} from "../actions";
import {
  ToggleActive,
  DeleteWorkingHour,
  DeleteTimeOff,
  DeleteService,
  DoctorAssign,
  SlugEditor,
} from "./controls";
import { ShareLink } from "@/components/share-link";
import { NewProfessionalButton } from "./new-professional";
import { WEEKDAYS_SHORT, fmtDateOnly as fmtDate } from "@/lib/dates";
import { fmtPrice } from "@/lib/money";

export default async function ProfesionalesPage() {
  const supabase = await createClient();

  const [{ data: pros }, { data: hours }, { data: blocks }, { data: svcs }] =
    await Promise.all([
      supabase.from("professionals").select("*").order("created_at"),
      supabase.from("working_hours").select("*").order("weekday").order("start_time"),
      supabase.from("time_off").select("*").order("start_date"),
      supabase.from("services").select("*").order("created_at"),
    ]);

  const professionals = (pros ?? []) as Professional[];
  const workingHours = (hours ?? []) as WorkingHour[];
  const timeOff = (blocks ?? []) as TimeOff[];
  const services = (svcs ?? []) as Service[];

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="text-sm text-[var(--color-muted)]">
          {professionals.length}{" "}
          {professionals.length === 1 ? "profesional" : "profesionales"}
        </p>
        <NewProfessionalButton />
      </div>

      {/* Lista de profesionales */}
      <div className="space-y-4">
        {professionals.length === 0 && (
          <div className="card p-10 text-center text-[var(--color-muted)]">
            No hay profesionales todavía. Usa “+ Nuevo profesional”.
          </div>
        )}

        {professionals.map((p) => {
          const phs = workingHours.filter((w) => w.professional_id === p.id);
          const pbs = timeOff.filter((t) => t.professional_id === p.id);
          const psvc = services.filter((s) => s.professional_id === p.id);
          return (
            <div key={p.id} className="card p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium">{p.name}</h3>
                    <span className="chip">{p.slot_minutes} min</span>
                  </div>
                  <p className="text-sm text-[var(--color-muted)]">
                    {p.specialty || "Sin especialidad"}
                  </p>
                </div>
                <ToggleActive id={p.id} active={p.active} />
              </div>

              {/* Ajustes de reserva */}
              <div className="mt-4 border-t border-[var(--color-border-soft)] pt-4">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
                  Ajustes de reserva
                </p>
                <form
                  action={updateProfessionalSettings}
                  className="flex flex-wrap items-end gap-2"
                >
                  <input type="hidden" name="professional_id" value={p.id} />
                  <div>
                    <label className="label">Duración (min)</label>
                    <input
                      type="number"
                      name="slot_minutes"
                      defaultValue={p.slot_minutes}
                      min={5}
                      max={240}
                      step={5}
                      className="input w-24 py-2"
                    />
                  </div>
                  <div>
                    <label className="label">Descanso (min)</label>
                    <input
                      type="number"
                      name="buffer_minutes"
                      defaultValue={p.buffer_minutes}
                      min={0}
                      max={120}
                      step={5}
                      className="input w-24 py-2"
                    />
                  </div>
                  <div>
                    <label className="label">Máx. por día</label>
                    <input
                      type="number"
                      name="max_per_day"
                      defaultValue={p.max_per_day ?? ""}
                      min={1}
                      placeholder="∞"
                      className="input w-24 py-2"
                    />
                  </div>
                  <button className="btn-ghost py-2">Guardar</button>
                </form>
              </div>

              {/* Servicios */}
              <div className="mt-4 border-t border-[var(--color-border-soft)] pt-4">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
                  Servicios
                </p>
                {psvc.length === 0 ? (
                  <p className="text-sm text-[var(--color-faint)]">
                    Sin servicios. Sin ellos se reserva con la duración por
                    defecto.
                  </p>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {psvc.map((s) => (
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
                <form
                  action={addService}
                  className="mt-3 flex flex-wrap items-end gap-2"
                >
                  <input type="hidden" name="professional_id" value={p.id} />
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
                      defaultValue={p.slot_minutes}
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

              {/* Link público para compartir */}
              <div className="mt-4 space-y-2 border-t border-[var(--color-border-soft)] pt-4">
                <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
                  Link público de reserva
                </p>
                <SlugEditor professionalId={p.id} currentSlug={p.slug ?? ""} />
                <ShareLink path={`/p/${p.slug ?? p.id}`} name={p.name} />
              </div>

              {/* Horarios */}
              <div className="mt-4 border-t border-[var(--color-border-soft)] pt-4">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
                  Horario semanal
                </p>
                {phs.length === 0 ? (
                  <p className="text-sm text-[var(--color-faint)]">
                    Sin horarios. Agrega bloques para que sea reservable.
                  </p>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {phs.map((w) => (
                      <li
                        key={w.id}
                        className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-3 py-1.5 text-xs"
                      >
                        <span className="font-medium">
                          {WEEKDAYS_SHORT[w.weekday]}
                        </span>
                        <span className="text-[var(--color-muted)]">
                          {w.start_time.slice(0, 5)}–{w.end_time.slice(0, 5)}
                        </span>
                        <DeleteWorkingHour id={w.id} />
                      </li>
                    ))}
                  </ul>
                )}

                {/* Agregar bloque de horario */}
                <form
                  action={addWorkingHour}
                  className="mt-3 flex flex-wrap items-end gap-2"
                >
                  <input type="hidden" name="professional_id" value={p.id} />
                  <div>
                    <label className="label">Día</label>
                    <select
                      name="weekday"
                      defaultValue="1"
                      className="input py-2"
                    >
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

              {/* Bloqueos (festivos / vacaciones) */}
              <div className="mt-4 border-t border-[var(--color-border-soft)] pt-4">
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
                  Fechas bloqueadas
                </p>
                {pbs.length === 0 ? (
                  <p className="text-sm text-[var(--color-faint)]">
                    Sin bloqueos. Agrega festivos o vacaciones.
                  </p>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {pbs.map((t) => (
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
                          <span className="text-[var(--color-muted)]">
                            · {t.reason}
                          </span>
                        )}
                        <DeleteTimeOff id={t.id} />
                      </li>
                    ))}
                  </ul>
                )}

                {/* Agregar bloqueo */}
                <form
                  action={addTimeOff}
                  className="mt-3 flex flex-wrap items-end gap-2"
                >
                  <input type="hidden" name="professional_id" value={p.id} />
                  <div>
                    <label className="label">Desde</label>
                    <input
                      type="date"
                      name="start_date"
                      required
                      className="input py-2"
                    />
                  </div>
                  <div>
                    <label className="label">Hasta (opcional)</label>
                    <input type="date" name="end_date" className="input py-2" />
                  </div>
                  <div className="min-w-[8rem] flex-1">
                    <label className="label">Motivo (opcional)</label>
                    <input
                      name="reason"
                      placeholder="Vacaciones, festivo…"
                      className="input py-2"
                    />
                  </div>
                  <button className="btn-ghost py-2">+ Bloquear</button>
                </form>
              </div>

              <DoctorAssign
                professionalId={p.id}
                loginEmail={p.login_email}
                linked={Boolean(p.profile_id)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
