import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendMail } from "@/lib/email";
import { reminderEmail, relValue } from "@/lib/emails/templates";

export const dynamic = "force-dynamic";

/**
 * Envía recordatorios de las citas confirmadas que empiezan dentro de las
 * próximas 24 h y a las que aún no se les ha enviado recordatorio.
 *
 * Protegido por CRON_SECRET. Usa la service_role key (bypassa RLS) para leer
 * todas las citas y marcarlas. Pensado para llamarse periódicamente (cada hora)
 * desde un disparador externo gratis (GitHub Actions, cron-job.org, Vercel Cron).
 *
 * Autorización: header `Authorization: Bearer <CRON_SECRET>` o `?key=<CRON_SECRET>`.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  const key = new URL(req.url).searchParams.get("key");

  if (!secret || (auth !== `Bearer ${secret}` && key !== secret)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !url) {
    return NextResponse.json(
      { error: "Falta SUPABASE_SERVICE_ROLE_KEY o NEXT_PUBLIC_SUPABASE_URL" },
      { status: 500 },
    );
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false },
  });

  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const { data: due, error } = await admin
    .from("appointments")
    .select("id, starts_at, ends_at, professionals(name), profiles(email)")
    .eq("status", "confirmed")
    .is("reminder_sent_at", null)
    .gt("starts_at", now.toISOString())
    .lte("starts_at", in24h.toISOString());

  if (error) {
    return NextResponse.json({ error: "Error consultando citas" }, { status: 500 });
  }

  let sent = 0;
  for (const a of due ?? []) {
    const email = relValue(a.profiles, "email");
    if (!email) continue;
    const ok = await sendMail({
      to: email,
      ...reminderEmail({
        professionalName: relValue(a.professionals, "name") ?? "el profesional",
        startISO: a.starts_at,
        endISO: a.ends_at,
      }),
    });
    if (ok) {
      await admin
        .from("appointments")
        .update({ reminder_sent_at: new Date().toISOString() })
        .eq("id", a.id);
      sent++;
    }
  }

  return NextResponse.json({ checked: due?.length ?? 0, sent });
}
