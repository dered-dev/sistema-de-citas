/**
 * Zona horaria del negocio. Todos los slots se generan y se interpretan en esta
 * zona, de forma independiente a la zona del servidor (que en producción suele
 * ser UTC). Configurable vía env; por defecto Ciudad de México.
 */
export const BUSINESS_TZ =
  process.env.BUSINESS_TIMEZONE ||
  process.env.NEXT_PUBLIC_BUSINESS_TIMEZONE ||
  "America/Mexico_City";

/** Offset (ms) de una zona respecto a UTC en el instante `date`. */
function tzOffsetMs(date: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hour12: false,
  }).formatToParts(date);

  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const hour = get("hour") === 24 ? 0 : get("hour");
  const asUTC = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    hour,
    get("minute"),
    get("second"),
  );
  return asUTC - date.getTime();
}

/**
 * Convierte una hora de pared (año/mes/día/hora/min, mes 1-based) en la zona
 * del negocio al instante UTC correspondiente. Maneja DST.
 */
export function businessWallToUtc(
  year: number,
  month1: number,
  day: number,
  hour: number,
  minute: number,
): Date {
  const guess = Date.UTC(year, month1 - 1, day, hour, minute, 0, 0);
  const offset = tzOffsetMs(new Date(guess), BUSINESS_TZ);
  return new Date(guess - offset);
}

/** Fecha "YYYY-MM-DD" de un instante, en la zona del negocio. */
export function instantToBusinessDateStr(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  // en-CA produce el formato YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** Etiqueta "HH:MM" (24h) de un instante, en la zona del negocio. */
export function businessTimeLabel(d: Date): string {
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: BUSINESS_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

/** Hora y minuto de un instante en la zona del negocio (para posicionar). */
export function businessHourMinute(d: Date): { h: number; m: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const h = Number(parts.find((p) => p.type === "hour")?.value);
  const m = Number(parts.find((p) => p.type === "minute")?.value);
  return { h: h === 24 ? 0 : h, m };
}
