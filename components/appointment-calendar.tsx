"use client";

import { useMemo, useState } from "react";
import type { Appointment, Professional, Profile } from "@/lib/types";
import {
  WEEKDAYS_SHORT as DOW,
  MONTHS,
  STATUS_LABELS,
  fmtDateLong,
} from "@/lib/dates";
import {
  businessTimeLabel,
  businessHourMinute,
  instantToBusinessDateStr,
} from "@/lib/timezone";
import { SegmentedToggle } from "@/components/segmented-toggle";
import { fmtPrice } from "@/lib/money";

/** Cita con datos relacionados que necesita el calendario. */
export type CalAppointment = Appointment & {
  professionals: Pick<Professional, "name" | "specialty"> | null;
  profiles?: Pick<Profile, "full_name" | "email" | "phone"> | null;
  services?: { name: string; price: number | null } | null;
};

type Mode = "month" | "week" | "day";

// Paleta por profesional (legible sobre fondo oscuro)
const PALETTE = [
  { bg: "rgba(139,92,246,0.20)", border: "#8b5cf6", text: "#c4b5fd" },
  { bg: "rgba(20,184,166,0.20)", border: "#14b8a6", text: "#5eead4" },
  { bg: "rgba(96,165,250,0.20)", border: "#60a5fa", text: "#93c5fd" },
  { bg: "rgba(244,114,182,0.18)", border: "#f472b6", text: "#f9a8d4" },
  { bg: "rgba(251,191,36,0.18)", border: "#fbbf24", text: "#fcd34d" },
  { bg: "rgba(52,211,153,0.18)", border: "#34d399", text: "#6ee7b7" },
  { bg: "rgba(248,113,113,0.18)", border: "#f87171", text: "#fca5a5" },
];
type Color = (typeof PALETTE)[number];

const DAY_START_H = 7;
const DAY_END_H = 21;
const HOUR_PX = 48;

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function addDays(d: Date, n: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
function startOfWeek(d: Date) {
  return addDays(startOfDay(d), -d.getDay());
}
/** Hora "HH:MM" del instante, en la zona del negocio. */
function hhmm(d: Date) {
  return businessTimeLabel(d);
}
/** Día calendario (zona del negocio) al que pertenece un instante. */
function apptDayKey(iso: string) {
  return instantToBusinessDateStr(iso);
}

export function AppointmentCalendar({
  appointments,
  professionals,
  showClient = true,
  renderActions,
}: {
  appointments: CalAppointment[];
  professionals: { id: string; name: string }[];
  /** Mostrar el nombre del cliente en el detalle (admin sí, cliente no). */
  showClient?: boolean;
  /** Botones de acción a mostrar en el panel de detalle. */
  renderActions?: (a: CalAppointment) => React.ReactNode;
}) {
  const [mode, setMode] = useState<Mode>("month");
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activePro, setActivePro] = useState<string | null>(null);

  const colorOf = useMemo(() => {
    const map = new Map<string, Color>();
    professionals.forEach((p, i) => map.set(p.id, PALETTE[i % PALETTE.length]));
    return (id: string) => map.get(id) ?? PALETTE[0];
  }, [professionals]);

  const visible = useMemo(
    () =>
      activePro
        ? appointments.filter((a) => a.professional_id === activePro)
        : appointments,
    [appointments, activePro],
  );

  const byDay = useMemo(() => {
    const m = new Map<string, CalAppointment[]>();
    for (const a of visible) {
      const k = apptDayKey(a.starts_at);
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(a);
    }
    for (const list of m.values())
      list.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    return m;
  }, [visible]);

  // Conteo de citas por profesional (para la leyenda), en una sola pasada.
  const countByPro = useMemo(() => {
    const c = new Map<string, number>();
    for (const a of appointments)
      c.set(a.professional_id, (c.get(a.professional_id) ?? 0) + 1);
    return c;
  }, [appointments]);

  const selected = selectedId
    ? appointments.find((a) => a.id === selectedId) ?? null
    : null;

  function navigate(dir: -1 | 1) {
    if (mode === "month")
      setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1));
    else if (mode === "week") setCursor(addDays(cursor, 7 * dir));
    else setCursor(addDays(cursor, dir));
  }

  // Al cambiar de vista, salta siempre al periodo actual (hoy).
  function changeMode(m: Mode) {
    setMode(m);
    setCursor(startOfDay(new Date()));
  }

  const title = useMemo(() => {
    if (mode === "month")
      return `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`;
    if (mode === "week") {
      const s = startOfWeek(cursor);
      const e = addDays(s, 6);
      return `${s.getDate()} ${MONTHS[s.getMonth()].slice(0, 3)} – ${e.getDate()} ${MONTHS[e.getMonth()].slice(0, 3)} ${e.getFullYear()}`;
    }
    return `${DOW[cursor.getDay()]} ${cursor.getDate()} ${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`;
  }, [mode, cursor]);

  return (
    <div className="grid gap-4 lg:grid-cols-[10rem_1fr_auto]">
      {/* Leyenda de profesionales */}
      <aside className="space-y-3">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
          Profesionales
        </p>
        <ul className="space-y-1">
          {professionals.map((p) => {
            const c = colorOf(p.id);
            const count = countByPro.get(p.id) ?? 0;
            const active = activePro === p.id;
            return (
              <li key={p.id}>
                <button
                  onClick={() => setActivePro(active ? null : p.id)}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition ${
                    active
                      ? "border-[var(--color-accent)] bg-[var(--color-surface-2)]"
                      : "border-transparent hover:bg-[var(--color-surface-2)]/60"
                  }`}
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-sm"
                    style={{ backgroundColor: c.border }}
                  />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="text-xs text-[var(--color-faint)]">
                    {count}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {activePro && (
          <button
            onClick={() => setActivePro(null)}
            className="text-xs text-[var(--color-accent-soft)] hover:underline"
          >
            Ver todos
          </button>
        )}
      </aside>

      {/* Calendario */}
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate(-1)}
              className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] transition hover:text-[var(--color-text)]"
              aria-label="Anterior"
            >
              ‹
            </button>
            <button
              onClick={() => navigate(1)}
              className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--color-border)] text-[var(--color-muted)] transition hover:text-[var(--color-text)]"
              aria-label="Siguiente"
            >
              ›
            </button>
            <h2 className="ml-1 font-semibold capitalize">{title}</h2>
            <button
              onClick={() => setCursor(startOfDay(new Date()))}
              className="ml-2 rounded-lg border border-[var(--color-border)] px-2.5 py-1 text-xs text-[var(--color-muted)] transition hover:text-[var(--color-text)]"
            >
              Hoy
            </button>
          </div>

          <SegmentedToggle
            size="sm"
            value={mode}
            onChange={changeMode}
            options={[
              { value: "month", label: "Mes" },
              { value: "week", label: "Semana" },
              { value: "day", label: "Día" },
            ]}
          />
        </div>

        {mode === "month" && (
          <MonthGrid
            cursor={cursor}
            byDay={byDay}
            colorOf={colorOf}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        )}
        {mode === "week" && (
          <TimeGrid
            days={Array.from({ length: 7 }, (_, i) =>
              addDays(startOfWeek(cursor), i),
            )}
            byDay={byDay}
            colorOf={colorOf}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        )}
        {mode === "day" && (
          <TimeGrid
            days={[cursor]}
            byDay={byDay}
            colorOf={colorOf}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        )}
      </div>

      {/* Panel de detalle */}
      {selected && (
        <DetailPanel
          a={selected}
          color={colorOf(selected.professional_id)}
          showClient={showClient}
          actions={renderActions?.(selected)}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}

/* ---------- Vista Mes ---------- */
function MonthGrid({
  cursor,
  byDay,
  colorOf,
  selectedId,
  onSelect,
}: {
  cursor: Date;
  byDay: Map<string, CalAppointment[]>;
  colorOf: (id: string) => Color;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const gridStart = startOfWeek(first);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const todayKey = ymd(new Date());
  const month = cursor.getMonth();

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--color-border)]">
      <div className="grid grid-cols-7 border-b border-[var(--color-border-soft)] bg-[var(--color-surface)]/60">
        {DOW.map((d) => (
          <div
            key={d}
            className="px-2 py-2 text-center text-xs font-medium text-[var(--color-muted)]"
          >
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day, i) => {
          const key = ymd(day);
          const inMonth = day.getMonth() === month;
          const events = byDay.get(key) ?? [];
          const isToday = key === todayKey;
          return (
            <div
              key={i}
              className={`min-h-[7rem] border-b border-r border-[var(--color-border-soft)] p-1.5 ${
                inMonth ? "" : "bg-[var(--color-bg)]/40"
              }`}
            >
              <div
                className={`mb-1 px-1 text-xs ${
                  isToday
                    ? "font-semibold text-[var(--color-accent-soft)]"
                    : inMonth
                      ? "text-[var(--color-muted)]"
                      : "text-[var(--color-faint)]/50"
                }`}
              >
                {day.getDate()}
              </div>
              <div className="space-y-1">
                {events.slice(0, 3).map((a) => {
                  const c = colorOf(a.professional_id);
                  const cancelled = a.status === "cancelled";
                  return (
                    <button
                      key={a.id}
                      onClick={() => onSelect(a.id)}
                      style={{
                        backgroundColor: cancelled ? "transparent" : c.bg,
                        borderLeft: `3px solid ${c.border}`,
                      }}
                      className={`block w-full truncate rounded px-1.5 py-1 text-left text-[11px] leading-tight transition hover:brightness-125 ${
                        selectedId === a.id ? "ring-1 ring-[var(--color-accent)]" : ""
                      } ${cancelled ? "text-[var(--color-faint)] line-through" : "text-[var(--color-text)]"}`}
                    >
                      <span className="opacity-80">{hhmm(new Date(a.starts_at))}</span>{" "}
                      {a.professionals?.name ?? "Cita"}
                    </button>
                  );
                })}
                {events.length > 3 && (
                  <div className="px-1 text-[11px] text-[var(--color-faint)]">
                    +{events.length - 3} más
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Vistas Semana / Día ---------- */
function TimeGrid({
  days,
  byDay,
  colorOf,
  selectedId,
  onSelect,
}: {
  days: Date[];
  byDay: Map<string, CalAppointment[]>;
  colorOf: (id: string) => Color;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  // Rango horario dinámico: parte de 07:00–21:00 pero se expande si hay citas
  // fuera de esa ventana, para no ocultarlas.
  let startH = DAY_START_H;
  let endH = DAY_END_H;
  for (const day of days) {
    for (const a of byDay.get(ymd(day)) ?? []) {
      const s = businessHourMinute(new Date(a.starts_at));
      const e = businessHourMinute(new Date(a.ends_at));
      startH = Math.min(startH, s.h);
      endH = Math.max(endH, e.h + (e.m > 0 ? 1 : 0));
    }
  }
  startH = Math.max(0, startH);
  endH = Math.min(24, Math.max(endH, startH + 1));

  const hours = Array.from({ length: endH - startH + 1 }, (_, i) => startH + i);
  const bodyH = (endH - startH) * HOUR_PX;
  const todayKey = ymd(new Date());

  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)]">
      <div
        className="grid border-b border-[var(--color-border-soft)] bg-[var(--color-surface)]/60"
        style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(8rem, 1fr))` }}
      >
        <div />
        {days.map((d, i) => (
          <div key={i} className="px-2 py-2 text-center text-xs">
            <span className="text-[var(--color-muted)]">{DOW[d.getDay()]}</span>{" "}
            <span
              className={
                ymd(d) === todayKey
                  ? "font-semibold text-[var(--color-accent-soft)]"
                  : "text-[var(--color-text)]"
              }
            >
              {d.getDate()}
            </span>
          </div>
        ))}
      </div>

      <div
        className="grid"
        style={{ gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(8rem, 1fr))` }}
      >
        <div className="relative" style={{ height: bodyH }}>
          {hours.map((h, i) => (
            <div
              key={h}
              className="absolute right-1 text-[10px] text-[var(--color-faint)]"
              style={{ top: i * HOUR_PX - 6 }}
            >
              {String(h).padStart(2, "0")}:00
            </div>
          ))}
        </div>

        {days.map((day, di) => {
          const events = byDay.get(ymd(day)) ?? [];
          return (
            <div
              key={di}
              className="relative border-l border-[var(--color-border-soft)]"
              style={{ height: bodyH }}
            >
              {hours.map((_, i) => (
                <div
                  key={i}
                  className="absolute left-0 right-0 border-t border-[var(--color-border-soft)]"
                  style={{ top: i * HOUR_PX }}
                />
              ))}
              {events.map((a) => {
                const s = businessHourMinute(new Date(a.starts_at));
                const e = businessHourMinute(new Date(a.ends_at));
                const startMin = s.h * 60 + s.m;
                const endMin = e.h * 60 + e.m;
                const top = ((startMin - startH * 60) / 60) * HOUR_PX;
                const height = Math.max(((endMin - startMin) / 60) * HOUR_PX - 2, 20);
                if (top < -HOUR_PX || top > bodyH) return null;
                const c = colorOf(a.professional_id);
                const cancelled = a.status === "cancelled";
                return (
                  <button
                    key={a.id}
                    onClick={() => onSelect(a.id)}
                    style={{
                      top: Math.max(top, 0),
                      height,
                      backgroundColor: cancelled ? "transparent" : c.bg,
                      borderLeft: `3px solid ${c.border}`,
                    }}
                    className={`absolute left-1 right-1 overflow-hidden rounded px-1.5 py-1 text-left text-[11px] leading-tight transition hover:brightness-125 ${
                      selectedId === a.id ? "ring-1 ring-[var(--color-accent)]" : ""
                    } ${cancelled ? "text-[var(--color-faint)] line-through" : "text-[var(--color-text)]"}`}
                  >
                    <div className="font-medium">
                      {hhmm(new Date(a.starts_at))}{" "}
                      {a.professionals?.name ?? "Cita"}
                    </div>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Panel de detalle ---------- */
function DetailPanel({
  a,
  color,
  showClient,
  actions,
  onClose,
}: {
  a: CalAppointment;
  color: Color;
  showClient: boolean;
  actions?: React.ReactNode;
  onClose: () => void;
}) {
  const s = new Date(a.starts_at);
  const e = new Date(a.ends_at);
  return (
    <aside className="w-full lg:w-72">
      <div
        className="card overflow-hidden p-0"
        style={{ borderTop: `3px solid ${color.border}` }}
      >
        <div className="flex items-start justify-between gap-2 p-4 pb-3">
          <h3 className="font-semibold leading-tight">
            {a.professionals?.name ?? "Cita"}
          </h3>
          <button
            onClick={onClose}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>
        <div className="space-y-3 px-4 pb-4 text-sm">
          <Row icon="📅" text={fmtDateLong(a.starts_at)} />
          <Row icon="🕒" text={`${hhmm(s)} – ${hhmm(e)}`} />
          {a.services?.name && (
            <Row
              icon="🩺"
              text={`${a.services.name} · ${fmtPrice(a.services.price)}`}
            />
          )}
          {showClient && (
            <Row icon="👤" text={a.profiles?.full_name || a.profiles?.email || "Cliente"} />
          )}
          {showClient && a.profiles?.phone && (
            <Row icon="📞" text={a.profiles.phone} />
          )}
          {a.professionals?.specialty && (
            <Row icon="🏷️" text={a.professionals.specialty} />
          )}
          {a.notes && (
            <div className="rounded-lg border border-[var(--color-border-soft)] bg-[var(--color-bg-soft)] p-2.5 text-xs text-[var(--color-muted)]">
              {a.notes}
            </div>
          )}
          {a.status === "cancelled" && a.cancellation_reason && (
            <div className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 p-2.5 text-xs text-[var(--color-danger)]">
              Cancelada: {a.cancellation_reason}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-[var(--color-border-soft)] pt-3">
            <span className="text-xs font-medium text-[var(--color-muted)]">
              {STATUS_LABELS[a.status]}
            </span>
            {actions}
          </div>
        </div>
      </div>
    </aside>
  );
}

function Row({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex items-start gap-2 capitalize">
      <span className="text-xs opacity-70">{icon}</span>
      <span className="text-[var(--color-text)]">{text}</span>
    </div>
  );
}
