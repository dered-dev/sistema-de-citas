import { createClient } from "@/lib/supabase/server";
import type { AppointmentWithRelations, Professional } from "@/lib/types";
import { AppointmentActions } from "./appointment-actions";
import { FilterBar } from "./filter-bar";
import { ReservasView } from "./reservas-view";

/** Fecha local "YYYY-MM-DD" de un instante. */
function localDateStr(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmt(iso: string) {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("es-MX", {
      weekday: "short",
      day: "numeric",
      month: "short",
    }),
    time: d.toLocaleTimeString("es-MX", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
  };
}

const STATUS_STYLES: Record<string, string> = {
  confirmed: "text-[var(--color-accent-soft)]",
  completed: "text-[var(--color-success)]",
  cancelled: "text-[var(--color-danger)]",
};
const STATUS_LABELS: Record<string, string> = {
  confirmed: "Confirmada",
  completed: "Completada",
  cancelled: "Cancelada",
};

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{
    professional?: string;
    date?: string;
    status?: string;
  }>;
}) {
  const { professional, date, status } = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase
    .from("appointments")
    .select("*, professionals(name, specialty), profiles(full_name, email)")
    .order("starts_at", { ascending: false });

  const { data: prosData } = await supabase
    .from("professionals")
    .select("id, name")
    .order("name");
  const professionals = (prosData ?? []) as Pick<Professional, "id" | "name">[];

  const appointments = (data ?? []) as AppointmentWithRelations[];
  const now = Date.now();
  const todayStr = new Date().toDateString();

  // Estadísticas globales (no afectadas por los filtros)
  const stats = {
    total: appointments.length,
    confirmed: appointments.filter((a) => a.status === "confirmed").length,
    today: appointments.filter(
      (a) =>
        a.status === "confirmed" &&
        new Date(a.starts_at).toDateString() === todayStr,
    ).length,
    upcoming: appointments.filter(
      (a) =>
        a.status === "confirmed" && new Date(a.starts_at).getTime() >= now,
    ).length,
  };

  // Lista filtrada según los parámetros de la URL
  const filtered = appointments.filter((a) => {
    if (professional && a.professional_id !== professional) return false;
    if (status && a.status !== status) return false;
    if (date && localDateStr(a.starts_at) !== date) return false;
    return true;
  });
  const hasFilters = Boolean(professional || date || status);

  const listSlot = (
    <>
      <FilterBar professionals={professionals} />

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--color-border-soft)] px-5 py-4">
          <h2 className="font-medium">
            {hasFilters ? "Reservas filtradas" : "Todas las reservas"}
          </h2>
          <span className="chip">{filtered.length}</span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center text-[var(--color-muted)]">
            {appointments.length === 0
              ? "Aún no hay reservas."
              : "Ninguna reserva coincide con los filtros."}
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border-soft)]">
            {filtered.map((a) => {
              const f = fmt(a.starts_at);
              return (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="grid h-12 w-16 shrink-0 place-items-center rounded-xl bg-[var(--color-surface-2)] text-center leading-tight">
                      <span className="text-xs capitalize text-[var(--color-muted)]">
                        {f.date}
                      </span>
                      <span className="text-sm font-semibold text-[var(--color-text)]">
                        {f.time}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium">
                        {a.professionals?.name ?? "—"}
                      </p>
                      <p className="text-sm text-[var(--color-muted)]">
                        {a.profiles?.full_name || a.profiles?.email || "Cliente"}
                      </p>
                      {a.notes && (
                        <p className="mt-0.5 text-xs text-[var(--color-faint)]">
                          {a.notes}
                        </p>
                      )}
                      {a.status === "cancelled" && a.cancellation_reason && (
                        <p className="mt-0.5 text-xs text-[var(--color-danger)]/80">
                          Cancelada: {a.cancellation_reason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span
                      className={`text-xs font-medium ${STATUS_STYLES[a.status]}`}
                    >
                      {STATUS_LABELS[a.status]}
                    </span>
                    <AppointmentActions id={a.id} status={a.status} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );

  return (
    <div>
      {/* Stats globales */}
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Stat label="Hoy" value={stats.today} accent />
        <Stat label="Próximas" value={stats.upcoming} />
        <Stat label="Confirmadas" value={stats.confirmed} />
        <Stat label="Total" value={stats.total} />
      </div>

      <ReservasView
        listSlot={listSlot}
        appointments={appointments}
        professionals={professionals}
      />
    </div>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <div className="card p-5">
      <p className="text-xs uppercase tracking-wide text-[var(--color-muted)]">
        {label}
      </p>
      <p
        className={`mt-1 text-3xl font-semibold ${
          accent ? "text-[var(--color-accent-soft)]" : ""
        }`}
      >
        {value}
      </p>
    </div>
  );
}
