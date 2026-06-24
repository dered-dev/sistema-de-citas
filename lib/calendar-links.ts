/** Utilidades para "Agregar a calendario" (Google Calendar + archivo .ics). */

export interface CalEvent {
  title: string;
  startISO: string;
  endISO: string;
  description?: string;
  location?: string;
}

/** ISO -> formato ICS en UTC: 20260625T150000Z */
function toIcsUtc(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

function esc(s: string): string {
  return s.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
}

/** URL para crear el evento en Google Calendar. */
export function googleCalendarUrl(e: CalEvent): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${toIcsUtc(e.startISO)}/${toIcsUtc(e.endISO)}`,
  });
  if (e.description) params.set("details", e.description);
  if (e.location) params.set("location", e.location);
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** Contenido de un archivo .ics (Apple Calendar, Outlook, etc.). */
export function buildIcs(e: CalEvent): string {
  const uid = `${toIcsUtc(e.startISO)}-cita@sistemadecitas`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sistema de Citas//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    // Determinista (igual en servidor y cliente) para evitar mismatches.
    `DTSTAMP:${toIcsUtc(e.startISO)}`,
    `DTSTART:${toIcsUtc(e.startISO)}`,
    `DTEND:${toIcsUtc(e.endISO)}`,
    `SUMMARY:${esc(e.title)}`,
    e.description ? `DESCRIPTION:${esc(e.description)}` : "",
    e.location ? `LOCATION:${esc(e.location)}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
}
