import { createClient } from "@/lib/supabase/server";
import type { Professional, TimeOff, WorkingHour } from "@/lib/types";
import { addWorkingHour, addTimeOff } from "../actions";
import {
  ToggleActive,
  DeleteWorkingHour,
  DeleteTimeOff,
  DoctorAssign,
  SlugEditor,
} from "./controls";
import { ShareLink } from "@/components/share-link";
import { NewProfessionalButton } from "./new-professional";

const WEEKDAYS_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function fmtDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default async function ProfesionalesPage() {
  const supabase = await createClient();

  const { data: pros } = await supabase
    .from("professionals")
    .select("*")
    .order("created_at");

  const { data: hours } = await supabase
    .from("working_hours")
    .select("*")
    .order("weekday")
    .order("start_time");

  const { data: blocks } = await supabase
    .from("time_off")
    .select("*")
    .order("start_date");

  const professionals = (pros ?? []) as Professional[];
  const workingHours = (hours ?? []) as WorkingHour[];
  const timeOff = (blocks ?? []) as TimeOff[];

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

              {/* Link público para compartir */}
              <div className="mt-4 space-y-2 border-t border-[var(--color-border-soft)] pt-4">
                <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
                  Link público de reserva
                </p>
                <SlugEditor professionalId={p.id} currentSlug={p.slug ?? ""} />
                <ShareLink path={`/p/${p.slug ?? p.id}`} />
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
