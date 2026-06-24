/**
 * Antelación mínima (horas) para que el CLIENTE cancele o reagende su cita.
 * Configurable con NEXT_PUBLIC_CANCEL_CUTOFF_HOURS; por defecto 24 h.
 * (El admin y el doctor no tienen este límite.)
 */
export const CANCEL_CUTOFF_HOURS =
  Number(process.env.NEXT_PUBLIC_CANCEL_CUTOFF_HOURS) || 24;

/** ¿El cliente todavía puede cancelar/reagendar esta cita? */
export function canClientModify(
  startISO: string,
  now: number = Date.now(),
): boolean {
  return new Date(startISO).getTime() - now >= CANCEL_CUTOFF_HOURS * 3_600_000;
}
