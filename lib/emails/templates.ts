import { fmtDateLong } from "@/lib/dates";
import { businessTimeLabel } from "@/lib/timezone";
import { googleCalendarUrl } from "@/lib/calendar-links";

export interface ApptEmailData {
  professionalName: string;
  startISO: string;
  endISO: string;
  notes?: string | null;
  reason?: string | null;
  serviceLabel?: string | null;
}

export interface BuiltEmail {
  subject: string;
  html: string;
  text: string;
}

/** Extrae un campo string de una relación de Supabase (objeto o arreglo). */
export function relValue(rel: unknown, key: string): string | undefined {
  const r = Array.isArray(rel) ? rel[0] : rel;
  const v = (r as Record<string, unknown> | null | undefined)?.[key];
  return typeof v === "string" ? v : undefined;
}

const ACCENT = "#7c5cff";
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

function timeRange(startISO: string, endISO: string) {
  return `${businessTimeLabel(new Date(startISO))} – ${businessTimeLabel(
    new Date(endISO),
  )}`;
}

/** Layout base (light, inline CSS para compatibilidad con clientes de correo). */
function layout(opts: {
  heading: string;
  accent: string;
  introHtml: string;
  rows: { label: string; value: string }[];
  noteHtml?: string;
  ctaHref?: string;
  ctaLabel?: string;
  secondaryCtaHref?: string;
  secondaryCtaLabel?: string;
}) {
  const ctaHref = opts.ctaHref ?? `${SITE_URL}/mis-citas`;
  const ctaLabel = opts.ctaLabel ?? "Ver mis citas";
  const secondary =
    opts.secondaryCtaHref && opts.secondaryCtaLabel
      ? `<a href="${opts.secondaryCtaHref}" style="display:inline-block;margin-left:8px;border:1px solid #d1d5db;color:#374151;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:10px;">${opts.secondaryCtaLabel}</a>`
      : "";
  const rows = opts.rows
    .map(
      (r) => `
      <tr>
        <td style="padding:6px 0;color:#6b7280;font-size:13px;width:120px;">${r.label}</td>
        <td style="padding:6px 0;color:#111827;font-size:14px;font-weight:600;">${r.value}</td>
      </tr>`,
    )
    .join("");

  return `
  <div style="background:#f3f4f6;padding:24px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;">
      <div style="height:6px;background:${opts.accent};"></div>
      <div style="padding:28px;">
        <div style="font-weight:700;font-size:15px;color:#111827;margin-bottom:18px;">◷ Citas</div>
        <h1 style="margin:0 0 8px;font-size:20px;color:#111827;">${opts.heading}</h1>
        <p style="margin:0 0 18px;color:#4b5563;font-size:14px;line-height:1.5;">${opts.introHtml}</p>
        <table style="width:100%;border-collapse:collapse;border-top:1px solid #f0f0f0;padding-top:8px;">${rows}</table>
        ${opts.noteHtml ?? ""}
        <div style="margin-top:24px;">
          <a href="${ctaHref}" style="display:inline-block;background:${ACCENT};color:#fff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:10px;">${ctaLabel}</a>${secondary}
        </div>
      </div>
      <div style="padding:16px 28px;background:#fafafa;border-top:1px solid #f0f0f0;color:#9ca3af;font-size:12px;">
        Sistema de Citas · Este correo es automático.
      </div>
    </div>
  </div>`;
}

function plain(lines: string[]) {
  return lines.filter(Boolean).join("\n");
}

export function confirmationEmail(d: ApptEmailData): BuiltEmail {
  const date = fmtDateLong(d.startISO);
  const time = timeRange(d.startISO, d.endISO);
  const gcal = googleCalendarUrl({
    title: `Cita con ${d.professionalName}`,
    startISO: d.startISO,
    endISO: d.endISO,
    description: d.notes ?? "Reserva en Sistema de Citas",
  });
  return {
    subject: `Cita confirmada — ${date}`,
    html: layout({
      heading: "¡Tu cita quedó confirmada!",
      accent: "#22c55e",
      introHtml: `Te esperamos con <strong>${d.professionalName}</strong>.`,
      rows: [
        { label: "Profesional", value: d.professionalName },
        ...(d.serviceLabel ? [{ label: "Servicio", value: d.serviceLabel }] : []),
        { label: "Fecha", value: date },
        { label: "Hora", value: time },
      ],
      noteHtml: d.notes
        ? `<p style="margin:14px 0 0;color:#6b7280;font-size:13px;">Nota: ${d.notes}</p>`
        : "",
      secondaryCtaHref: gcal,
      secondaryCtaLabel: "📅 Agregar a Google Calendar",
    }),
    text: plain([
      "¡Tu cita quedó confirmada!",
      `Profesional: ${d.professionalName}`,
      d.serviceLabel ? `Servicio: ${d.serviceLabel}` : "",
      `Fecha: ${date}`,
      `Hora: ${time}`,
      d.notes ? `Nota: ${d.notes}` : "",
      `Ver mis citas: ${SITE_URL}/mis-citas`,
    ]),
  };
}

export function cancellationEmail(d: ApptEmailData): BuiltEmail {
  const date = fmtDateLong(d.startISO);
  const time = timeRange(d.startISO, d.endISO);
  return {
    subject: `Cita cancelada — ${date}`,
    html: layout({
      heading: "Tu cita fue cancelada",
      accent: "#ef4444",
      introHtml: `Se canceló tu cita con <strong>${d.professionalName}</strong>. Puedes reservar otra cuando quieras.`,
      rows: [
        { label: "Profesional", value: d.professionalName },
        { label: "Fecha", value: date },
        { label: "Hora", value: time },
      ],
      noteHtml: d.reason
        ? `<p style="margin:14px 0 0;color:#6b7280;font-size:13px;">Motivo: ${d.reason}</p>`
        : "",
    }),
    text: plain([
      "Tu cita fue cancelada.",
      `Profesional: ${d.professionalName}`,
      `Fecha: ${date}`,
      `Hora: ${time}`,
      d.reason ? `Motivo: ${d.reason}` : "",
      `Reservar otra: ${SITE_URL}/reservar`,
    ]),
  };
}

/** Aviso al DOCTOR de que un cliente canceló su cita. */
export function doctorCancelNoticeEmail(d: {
  clientName: string;
  startISO: string;
  endISO: string;
  reason?: string | null;
}): BuiltEmail {
  const date = fmtDateLong(d.startISO);
  const time = timeRange(d.startISO, d.endISO);
  return {
    subject: `Cita cancelada por el cliente — ${date}`,
    html: layout({
      heading: "Un cliente canceló su cita",
      accent: "#ef4444",
      introHtml: `<strong>${d.clientName}</strong> canceló su cita contigo. Ese horario vuelve a estar libre.`,
      rows: [
        { label: "Cliente", value: d.clientName },
        { label: "Fecha", value: date },
        { label: "Hora", value: time },
      ],
      noteHtml: d.reason
        ? `<p style="margin:14px 0 0;color:#6b7280;font-size:13px;">Motivo: ${d.reason}</p>`
        : "",
      ctaHref: `${SITE_URL}/mi-agenda`,
      ctaLabel: "Ver mi agenda",
    }),
    text: plain([
      "Un cliente canceló su cita.",
      `Cliente: ${d.clientName}`,
      `Fecha: ${date}`,
      `Hora: ${time}`,
      d.reason ? `Motivo: ${d.reason}` : "",
      `Ver mi agenda: ${SITE_URL}/mi-agenda`,
    ]),
  };
}

export function reminderEmail(d: ApptEmailData): BuiltEmail {
  const date = fmtDateLong(d.startISO);
  const time = timeRange(d.startISO, d.endISO);
  return {
    subject: `Recordatorio: tu cita es pronto — ${date}`,
    html: layout({
      heading: "Te recordamos tu cita",
      accent: "#f59e0b",
      introHtml: `Tu cita con <strong>${d.professionalName}</strong> es dentro de las próximas 24 horas. ¡Te esperamos!`,
      rows: [
        { label: "Profesional", value: d.professionalName },
        { label: "Fecha", value: date },
        { label: "Hora", value: time },
      ],
    }),
    text: plain([
      "Te recordamos tu cita.",
      `Profesional: ${d.professionalName}`,
      `Fecha: ${date}`,
      `Hora: ${time}`,
      `Ver mis citas: ${SITE_URL}/mis-citas`,
    ]),
  };
}

export function rescheduleEmail(d: ApptEmailData): BuiltEmail {
  const date = fmtDateLong(d.startISO);
  const time = timeRange(d.startISO, d.endISO);
  return {
    subject: `Cita reagendada — ${date}`,
    html: layout({
      heading: "Tu cita fue reagendada",
      accent: "#7c5cff",
      introHtml: `Tu cita con <strong>${d.professionalName}</strong> tiene nuevo horario.`,
      rows: [
        { label: "Profesional", value: d.professionalName },
        { label: "Nueva fecha", value: date },
        { label: "Nueva hora", value: time },
      ],
    }),
    text: plain([
      "Tu cita fue reagendada.",
      `Profesional: ${d.professionalName}`,
      `Nueva fecha: ${date}`,
      `Nueva hora: ${time}`,
      `Ver mis citas: ${SITE_URL}/mis-citas`,
    ]),
  };
}
