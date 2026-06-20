import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminTabs } from "./admin-tabs";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const isAdmin = profile?.role === "admin" || profile?.role === "superadmin";

  if (!isAdmin) {
    return (
      <div className="card p-10 text-center">
        <h1 className="text-lg font-semibold">Acceso restringido</h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Esta sección es solo para administradores.
        </p>
        <Link href="/reservar" className="btn-ghost mt-6">
          Volver
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Administración</h1>
        <p className="mt-1 text-[var(--color-muted)]">
          Gestiona reservas, profesionales y horarios.
        </p>
      </div>
      <AdminTabs />
      <div className="mt-6">{children}</div>
    </div>
  );
}
