import type { AppointmentStatus } from "@/lib/types";
import { instantToBusinessDateStr } from "@/lib/timezone";

/**
 * Métricas del dashboard. Funciones PURAS: reciben las citas ya filtradas por
 * rango y devuelven agregados. Sin acceso a BD ni efectos secundarios — así se
 * comparten entre el dashboard del admin (global) y el del doctor (solo suyas).
 *
 * Los "ingresos" son ESTIMADOS: suman el precio del servicio de las citas
 * completadas. Las citas sin servicio (p. ej. las anteriores a los servicios)
 * cuentan como $0 y no entran en el ticket promedio.
 */

/** Forma mínima que necesita el cálculo (el caller aplana las relaciones). */
export interface MetricAppointment {
  starts_at: string;
  status: AppointmentStatus;
  professional_id: string;
  professionalName: string;
  service_id: string | null;
  serviceName: string | null;
  price: number | null;
}

export interface Kpis {
  total: number;
  completed: number;
  cancelled: number;
  upcoming: number;
  /** canceladas / total, en 0..1 (0 si no hay citas). */
  cancellationRate: number;
  /** Suma de precios de citas completadas con servicio con precio. */
  revenue: number;
  /** revenue / (completadas con precio); 0 si no hay. */
  avgTicket: number;
}

export function computeKpis(appts: MetricAppointment[], now: number): Kpis {
  let completed = 0;
  let cancelled = 0;
  let upcoming = 0;
  let revenue = 0;
  let revenueCount = 0;

  for (const a of appts) {
    if (a.status === "completed") {
      completed++;
      if (a.price != null) {
        revenue += a.price;
        revenueCount++;
      }
    } else if (a.status === "cancelled") {
      cancelled++;
    } else if (
      a.status === "confirmed" &&
      new Date(a.starts_at).getTime() >= now
    ) {
      upcoming++;
    }
  }

  const total = appts.length;
  return {
    total,
    completed,
    cancelled,
    upcoming,
    cancellationRate: total > 0 ? cancelled / total : 0,
    revenue,
    avgTicket: revenueCount > 0 ? revenue / revenueCount : 0,
  };
}

export interface DayBucket {
  date: string; // "YYYY-MM-DD" en la zona del negocio
  total: number;
  completed: number;
  cancelled: number;
}

/**
 * Serie diaria de citas en [fromStr, toStr] (inclusive). Rellena con 0 los días
 * sin citas para que la gráfica sea continua. Agrupa por día en la zona del
 * negocio. fromStr/toStr son "YYYY-MM-DD".
 */
export function dailySeries(
  appts: MetricAppointment[],
  fromStr: string,
  toStr: string,
): DayBucket[] {
  const buckets = new Map<string, DayBucket>();
  for (const day of enumerateDays(fromStr, toStr)) {
    buckets.set(day, { date: day, total: 0, completed: 0, cancelled: 0 });
  }

  for (const a of appts) {
    const day = instantToBusinessDateStr(a.starts_at);
    const b = buckets.get(day);
    if (!b) continue; // fuera del rango enumerado
    b.total++;
    if (a.status === "completed") b.completed++;
    else if (a.status === "cancelled") b.cancelled++;
  }

  return [...buckets.values()];
}

export interface ProfessionalStat {
  professionalId: string;
  name: string;
  total: number;
  completed: number;
  cancelled: number;
  revenue: number;
}

/** Agregado por profesional, ordenado por ingresos desc y luego total desc. */
export function byProfessional(appts: MetricAppointment[]): ProfessionalStat[] {
  const map = new Map<string, ProfessionalStat>();
  for (const a of appts) {
    let s = map.get(a.professional_id);
    if (!s) {
      s = {
        professionalId: a.professional_id,
        name: a.professionalName,
        total: 0,
        completed: 0,
        cancelled: 0,
        revenue: 0,
      };
      map.set(a.professional_id, s);
    }
    s.total++;
    if (a.status === "completed") {
      s.completed++;
      if (a.price != null) s.revenue += a.price;
    } else if (a.status === "cancelled") {
      s.cancelled++;
    }
  }
  return [...map.values()].sort(
    (a, b) => b.revenue - a.revenue || b.total - a.total,
  );
}

export interface ServiceStat {
  serviceId: string;
  name: string;
  count: number;
  revenue: number;
}

/**
 * Ranking de servicios por número de reservas (todas las no canceladas) e
 * ingresos (solo completadas). Omite las citas sin servicio asignado.
 */
export function byService(appts: MetricAppointment[]): ServiceStat[] {
  const map = new Map<string, ServiceStat>();
  for (const a of appts) {
    if (!a.service_id) continue;
    if (a.status === "cancelled") continue; // no cuenta una reserva cancelada
    let s = map.get(a.service_id);
    if (!s) {
      s = {
        serviceId: a.service_id,
        name: a.serviceName ?? "Servicio",
        count: 0,
        revenue: 0,
      };
      map.set(a.service_id, s);
    }
    s.count++;
    if (a.status === "completed" && a.price != null) s.revenue += a.price;
  }
  return [...map.values()].sort(
    (a, b) => b.count - a.count || b.revenue - a.revenue,
  );
}

/** Enumera los días "YYYY-MM-DD" de fromStr a toStr inclusive. */
function enumerateDays(fromStr: string, toStr: string): string[] {
  const out: string[] = [];
  const [fy, fm, fd] = fromStr.split("-").map(Number);
  const [ty, tm, td] = toStr.split("-").map(Number);
  // Mediodía UTC: evita que el corte de día salte por desfase horario.
  const cur = new Date(Date.UTC(fy, fm - 1, fd, 12));
  const end = new Date(Date.UTC(ty, tm - 1, td, 12));
  while (cur.getTime() <= end.getTime()) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}
