import type { WorkingHour } from "./types";

export interface Slot {
  /** ISO string del inicio del slot */
  startISO: string;
  /** ISO string del fin del slot */
  endISO: string;
  /** Etiqueta legible, ej "09:30" */
  label: string;
  /** true si ya está reservado por alguien (se muestra atenuado) */
  taken: boolean;
}

function parseTime(t: string): { h: number; m: number } {
  const [h, m] = t.split(":").map(Number);
  return { h, m: m || 0 };
}

/**
 * Genera los slots disponibles para una fecha concreta.
 *
 * @param dateStr      Fecha "YYYY-MM-DD" seleccionada
 * @param workingHours Horarios de trabajo del profesional (todos los días)
 * @param slotMinutes  Duración de cada cita en minutos
 * @param bookedStarts Set de ISO strings de citas ya reservadas (inicio)
 * @param now          Fecha/hora actual (para descartar slots pasados)
 */
export function generateSlots(
  dateStr: string,
  workingHours: WorkingHour[],
  slotMinutes: number,
  bookedStarts: Set<string>,
  now: Date = new Date(),
): Slot[] {
  const [year, month, day] = dateStr.split("-").map(Number);
  // weekday del día seleccionado (en hora local)
  const weekday = new Date(year, month - 1, day).getDay();

  const blocks = workingHours
    .filter((w) => w.weekday === weekday)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  const slots: Slot[] = [];

  for (const block of blocks) {
    const { h: sh, m: sm } = parseTime(block.start_time);
    const { h: eh, m: em } = parseTime(block.end_time);

    let cursor = new Date(year, month - 1, day, sh, sm, 0, 0);
    const blockEnd = new Date(year, month - 1, day, eh, em, 0, 0);

    while (cursor.getTime() + slotMinutes * 60000 <= blockEnd.getTime()) {
      const end = new Date(cursor.getTime() + slotMinutes * 60000);
      const startISO = cursor.toISOString();

      const isPast = cursor.getTime() <= now.getTime();
      const isBooked = bookedStarts.has(startISO);

      // Los pasados se ocultan; los ocupados se muestran atenuados (taken).
      if (!isPast) {
        slots.push({
          startISO,
          endISO: end.toISOString(),
          label: cursor.toLocaleTimeString("es-MX", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }),
          taken: isBooked,
        });
      }
      cursor = end;
    }
  }

  return slots;
}

export const WEEKDAY_LABELS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];
