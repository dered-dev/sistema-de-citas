import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserInvite } from "@/lib/types";
import { AddUserForm } from "./add-user-form";
import { DeleteInvite } from "./invite-controls";
import { EditUserButton } from "./edit-user";

const ROLE_BADGE: Record<string, string> = {
  superadmin: "text-[var(--color-accent-soft)]",
  admin: "text-[var(--color-success)]",
  doctor: "text-[var(--color-warning)]",
  client: "text-[var(--color-muted)]",
};

export default async function UsuariosPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: me } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user!.id)
    .single();

  const isAdmin = me?.role === "admin" || me?.role === "superadmin";
  const isSuperadmin = me?.role === "superadmin";

  if (!isAdmin) {
    return (
      <div className="card p-10 text-center">
        <h1 className="text-lg font-semibold">Acceso restringido</h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Esta sección es solo para administradores.
        </p>
        <Link href="/admin" className="btn-ghost mt-6">
          Volver
        </Link>
      </div>
    );
  }

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .order("role")
    .order("created_at");
  const profiles = (data ?? []) as Profile[];

  const { data: inviteData } = await supabase
    .from("user_invites")
    .select("*")
    .order("created_at", { ascending: false });
  const invites = (inviteData ?? []) as UserInvite[];

  return (
    <div className="space-y-6">
      <AddUserForm isSuperadmin={isSuperadmin} />

      {/* Invitaciones pendientes */}
      {invites.length > 0 && (
        <div className="card overflow-hidden">
          <div className="border-b border-[var(--color-border-soft)] px-5 py-4">
            <h2 className="font-medium">Pendientes de registro</h2>
            <p className="mt-0.5 text-sm text-[var(--color-muted)]">
              Aún no inician sesión. Tomarán su rol al registrarse.
            </p>
          </div>
          <div className="divide-y divide-[var(--color-border-soft)]">
            {invites.map((inv) => (
              <div
                key={inv.email}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3"
              >
                <span className="text-sm">{inv.email}</span>
                <div className="flex items-center gap-4">
                  <span
                    className={`text-xs font-medium capitalize ${ROLE_BADGE[inv.role]}`}
                  >
                    {inv.role}
                  </span>
                  <DeleteInvite email={inv.email} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Usuarios registrados */}
      <div className="card overflow-hidden">
        <div className="border-b border-[var(--color-border-soft)] px-5 py-4">
          <h2 className="font-medium">Usuarios</h2>
          <p className="mt-0.5 text-sm text-[var(--color-muted)]">
            {isSuperadmin
              ? "Cambia el rol de cualquier usuario."
              : "Solo el superadmin puede cambiar roles."}
          </p>
        </div>

        {profiles.length === 0 ? (
          <div className="p-10 text-center text-[var(--color-muted)]">
            Aún no hay usuarios registrados.
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border-soft)]">
            {profiles.map((p) => {
              const isSelf = p.id === user!.id;
              return (
              <div
                key={p.id}
                className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 ${
                  isSelf
                    ? "border-l-2 border-[var(--color-accent)] bg-[var(--color-accent)]/5"
                    : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--color-surface-2)] text-sm font-semibold text-[var(--color-accent-soft)]">
                    {(p.full_name || p.email || "?").charAt(0).toUpperCase()}
                  </span>
                  <div>
                    <p className="flex items-center gap-2 font-medium">
                      {p.full_name || "—"}
                      {isSelf && (
                        <span className="rounded-full bg-[var(--color-accent)]/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-accent-soft)]">
                          Tú
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-[var(--color-muted)]">{p.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span
                    className={`text-xs font-medium capitalize ${ROLE_BADGE[p.role]}`}
                  >
                    {p.role}
                  </span>
                  <EditUserButton
                    targetId={p.id}
                    fullName={p.full_name}
                    email={p.email}
                    role={p.role}
                    isSuperadmin={isSuperadmin}
                    isSelf={isSelf}
                  />
                </div>
              </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
