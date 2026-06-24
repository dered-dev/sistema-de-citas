import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Professional, Service, TimeOff, WorkingHour } from "@/lib/types";
import { PublicBooking } from "./public-booking";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/** Busca un profesional activo por slug; respalda a id (links uuid antiguos). */
async function findProfessional(
  supabase: Awaited<ReturnType<typeof createClient>>,
  param: string,
  columns: string,
) {
  let q = supabase.from("professionals").select(columns).eq("active", true);
  q = UUID_RE.test(param) ? q.eq("id", param) : q.eq("slug", param);
  const { data } = await q.maybeSingle();
  return data;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const data = (await findProfessional(
    supabase,
    slug,
    "name, specialty",
  )) as Pick<Professional, "name" | "specialty"> | null;
  return {
    title: data ? `Reserva con ${data.name}` : "Reservar cita",
    description: data?.specialty ?? "Agenda tu cita en línea.",
  };
}

export default async function PublicProfessionalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const professional = (await findProfessional(
    supabase,
    slug,
    "*",
  )) as Professional | null;

  if (!professional) {
    return (
      <main className="grid min-h-screen place-items-center px-4">
        <div className="card max-w-md p-10 text-center">
          <h1 className="text-lg font-semibold">Profesional no disponible</h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Este enlace no es válido o el profesional ya no está disponible.
          </p>
          <Link href="/" className="btn-ghost mt-6">
            Ir al inicio
          </Link>
        </div>
      </main>
    );
  }

  const pro = professional;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: hours } = await supabase
    .from("working_hours")
    .select("weekday")
    .eq("professional_id", pro.id);

  const { data: blocksData } = await supabase
    .from("time_off")
    .select("start_date, end_date")
    .eq("professional_id", pro.id);

  const { data: servicesData } = await supabase
    .from("services")
    .select("*")
    .eq("professional_id", pro.id)
    .eq("active", true)
    .order("created_at");

  const weekdays = Array.from(
    new Set((hours ?? []).map((w) => (w as WorkingHour).weekday)),
  );
  const blocked = (blocksData ?? []).map((t) => ({
    start: (t as TimeOff).start_date,
    end: (t as TimeOff).end_date,
  }));
  const services = (servicesData ?? []) as Service[];

  const publicPath = `/p/${pro.slug ?? pro.id}`;
  const loginHref = `/login?next=${encodeURIComponent(publicPath)}`;

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] text-white">
            ◷
          </span>
          Citas
        </Link>
        {user ? (
          <Link href="/mis-citas" className="btn-ghost px-3 py-1.5 text-xs">
            Mis citas
          </Link>
        ) : (
          <Link href={loginHref} className="btn-ghost px-3 py-1.5 text-xs">
            Iniciar sesión
          </Link>
        )}
      </header>

      <div className="card mb-8 flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] text-xl font-semibold text-white">
          {initials(pro.name)}
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{pro.name}</h1>
          {pro.specialty && (
            <p className="text-[var(--color-muted)]">{pro.specialty}</p>
          )}
          {pro.bio && (
            <p className="mt-2 max-w-2xl text-sm text-[var(--color-faint)]">
              {pro.bio}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="chip">{pro.slot_minutes} min por cita</span>
          </div>
        </div>
      </div>

      <PublicBooking
        professionalId={pro.id}
        professionalName={pro.name}
        weekdays={weekdays}
        blocked={blocked}
        services={services}
        isAuthed={Boolean(user)}
        loginHref={loginHref}
      />

      <footer className="mt-12 border-t border-[var(--color-border-soft)] pt-6 text-center text-xs text-[var(--color-faint)]">
        Reserva en línea · Sistema de Citas
      </footer>
    </main>
  );
}
