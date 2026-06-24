import { businessWallToUtc, instantToBusinessDateStr } from "@/lib/timezone";

/** Rangos predefinidos del dashboard. */
export type RangeKey = "today" | "7d" | "30d" | "month";

export const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Hoy" },
  { key: "7d", label: "7 días" },
  { key: "30d", label: "30 días" },
  { key: "month", label: "Este mes" },
];

export function isRangeKey(v: string | undefined): v is RangeKey {
  return v === "today" || v === "7d" || v === "30d" || v === "month";
}

export interface ResolvedRange {
  key: RangeKey;
  fromStr: string; // "YYYY-MM-DD" en la zona del negocio (inclusive)
  toStr: string; // idem (inclusive, = hoy)
  fromUtc: Date; // inicio del primer día (para filtrar por starts_at)
  toUtc: Date; // fin del último día (inclusive)
}

/** Resuelve un rango a fechas del negocio + límites UTC para consultar la BD. */
export function resolveRange(key: RangeKey, now: Date = new Date()): ResolvedRange {
  const toStr = instantToBusinessDateStr(now); // hoy en la zona del negocio
  const [ty, tm, td] = toStr.split("-").map(Number);

  let fromStr: string;
  if (key === "today") fromStr = toStr;
  else if (key === "7d") fromStr = shiftDays(toStr, -6);
  else if (key === "month") fromStr = `${ty}-${String(tm).padStart(2, "0")}-01`;
  else fromStr = shiftDays(toStr, -29); // 30d

  const [fy, fm, fd] = fromStr.split("-").map(Number);
  const fromUtc = businessWallToUtc(fy, fm, fd, 0, 0);
  // Fin inclusivo del día "to": inicio del día siguiente menos 1 ms.
  const toUtc = new Date(businessWallToUtc(ty, tm, td + 1, 0, 0).getTime() - 1);

  return { key, fromStr, toStr, fromUtc, toUtc };
}

/** Suma n días a una fecha "YYYY-MM-DD" (mediodía UTC evita saltos por tz). */
function shiftDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}
