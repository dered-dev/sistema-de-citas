import { BUSINESS_TZ, businessTimeLabel } from "./timezone";
import type { AppointmentStatus } from "./types";

export const WEEKDAYS_SHORT = [
  "Dom",
  "Lun",
  "Mar",
  "Mié",
  "Jue",
  "Vie",
  "Sáb",
];

export const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  confirmed: "Confirmada",
  cancelled: "Cancelada",
  completed: "Completada",
};

/** Fecha + hora de una cita, formateadas en la zona del negocio. */
export function fmtAppointment(
  iso: string,
  monthStyle: "long" | "short" = "long",
): { date: string; time: string } {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("es-MX", {
      timeZone: BUSINESS_TZ,
      weekday: "short",
      day: "numeric",
      month: monthStyle,
    }),
    time: businessTimeLabel(d),
  };
}

/** Fecha larga (ej. "lunes, 22 de junio de 2026") en la zona del negocio. */
export function fmtDateLong(iso: string): string {
  return new Date(iso).toLocaleDateString("es-MX", {
    timeZone: BUSINESS_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Fecha de calendario "YYYY-MM-DD" a "22 jun 2026" (sin zona; es fecha pura). */
export function fmtDateOnly(dateStr: string): string {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
