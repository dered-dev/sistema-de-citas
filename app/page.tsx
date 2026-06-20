import Link from "next/link";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export default async function Home() {
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="relative">
      {/* Header */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] text-white shadow-lg">
            ◷
          </span>
          Citas
        </Link>
        <nav className="flex items-center gap-3">
          {user ? (
            <Link href="/reservar" className="btn-primary">
              Ir a la app
            </Link>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">
                Iniciar sesión
              </Link>
              <Link href="/login" className="btn-primary">
                Reservar
              </Link>
            </>
          )}
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pt-16 pb-24 text-center">
        <span className="chip mx-auto">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-success)]" />
          Reserva en tiempo real
        </span>
        <h1 className="mx-auto mt-6 max-w-3xl text-balance text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
          Agenda tu cita en{" "}
          <span className="bg-gradient-to-r from-[var(--color-accent-soft)] to-[var(--color-accent-2)] bg-clip-text text-transparent">
            segundos
          </span>
          , sin llamadas.
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-[var(--color-muted)]">
          Elige tu profesional, encuentra el horario perfecto en el calendario y
          confirma. Todo en línea, disponible 24/7.
        </p>
        <div className="mt-10 flex items-center justify-center gap-4">
          <Link href={user ? "/reservar" : "/login"} className="btn-primary px-6 py-3 text-base">
            Reservar ahora
          </Link>
          <Link href="#como-funciona" className="btn-ghost px-6 py-3 text-base">
            Cómo funciona
          </Link>
        </div>

        {/* Tarjetas */}
        <div id="como-funciona" className="mt-24 grid gap-5 sm:grid-cols-3">
          {[
            {
              icon: "①",
              title: "Elige profesional",
              desc: "Explora especialistas y su disponibilidad real.",
            },
            {
              icon: "②",
              title: "Selecciona horario",
              desc: "Calendario interactivo con los huecos libres del día.",
            },
            {
              icon: "③",
              title: "Confirma y listo",
              desc: "Recibe tu reserva al instante y gestiónala cuando quieras.",
            },
          ].map((f) => (
            <div key={f.title} className="card p-6 text-left">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--color-surface-2)] text-lg text-[var(--color-accent-soft)]">
                {f.icon}
              </div>
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm text-[var(--color-muted)]">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-[var(--color-border-soft)] py-8 text-center text-sm text-[var(--color-faint)]">
        Sistema de Citas · Hecho con Next.js + Supabase
      </footer>
    </main>
  );
}

function SetupNotice() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="card w-full max-w-xl p-8">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-[var(--color-accent)] to-[var(--color-accent-2)] text-white shadow-lg">
          ◷
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">
          Casi listo — falta conectar Supabase
        </h1>
        <p className="mt-2 text-[var(--color-muted)]">
          Configura tus credenciales para activar la app:
        </p>
        <ol className="mt-5 space-y-3 text-sm">
          <li className="flex gap-3">
            <span className="chip shrink-0">1</span>
            <span>
              Crea un proyecto en{" "}
              <span className="text-[var(--color-text)]">supabase.com</span> y
              ejecuta{" "}
              <code className="rounded bg-[var(--color-bg-soft)] px-1.5 py-0.5 text-[var(--color-accent-soft)]">
                supabase/schema.sql
              </code>{" "}
              en el SQL Editor.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="chip shrink-0">2</span>
            <span>
              Copia tus claves a{" "}
              <code className="rounded bg-[var(--color-bg-soft)] px-1.5 py-0.5 text-[var(--color-accent-soft)]">
                .env.local
              </code>{" "}
              (ver{" "}
              <code className="rounded bg-[var(--color-bg-soft)] px-1.5 py-0.5 text-[var(--color-accent-soft)]">
                .env.local.example
              </code>
              ).
            </span>
          </li>
          <li className="flex gap-3">
            <span className="chip shrink-0">3</span>
            <span>
              Reinicia el servidor con{" "}
              <code className="rounded bg-[var(--color-bg-soft)] px-1.5 py-0.5 text-[var(--color-accent-soft)]">
                npm run dev
              </code>
              .
            </span>
          </li>
        </ol>
      </div>
    </main>
  );
}
