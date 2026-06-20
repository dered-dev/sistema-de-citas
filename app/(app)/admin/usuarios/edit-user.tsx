"use client";

import { useState, useTransition } from "react";
import { Modal } from "@/components/modal";
import { updateUser } from "./actions";
import type { Role } from "@/lib/types";

const BASE_ROLES: { value: Role; label: string }[] = [
  { value: "client", label: "Cliente" },
  { value: "doctor", label: "Doctor" },
  { value: "admin", label: "Admin" },
];
const SUPERADMIN_OPTION: { value: Role; label: string } = {
  value: "superadmin",
  label: "Superadmin",
};

export function EditUserButton({
  targetId,
  fullName,
  email,
  role,
  isSuperadmin,
  isSelf,
}: {
  targetId: string;
  fullName: string | null;
  email: string | null;
  role: Role;
  isSuperadmin: boolean;
  isSelf: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(fullName ?? "");
  const [newRole, setNewRole] = useState<Role>(role);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  // Admin y superadmin pueden cambiar el rol, pero nadie el suyo propio.
  // Solo el superadmin ve la opción 'superadmin'.
  const canEditRole = !isSelf;
  const roleOptions = isSuperadmin
    ? [...BASE_ROLES, SUPERADMIN_OPTION]
    : BASE_ROLES;

  // Un admin no puede editar a un superadmin
  const blocked = !isSuperadmin && role === "superadmin";
  if (blocked) {
    return (
      <button
        disabled
        title="Solo un superadmin puede editar a un superadmin"
        className="btn-ghost cursor-not-allowed px-3 py-1.5 text-xs opacity-40"
      >
        Editar
      </button>
    );
  }

  function save() {
    setError("");
    start(async () => {
      const res = await updateUser(
        targetId,
        name,
        canEditRole ? newRole : undefined,
      );
      if (res.ok) setOpen(false);
      else setError(res.error);
    });
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="btn-ghost px-3 py-1.5 text-xs"
      >
        Editar
      </button>

      <Modal
        open={open}
        onClose={() => !pending && setOpen(false)}
        title="Editar usuario"
        description={email ?? undefined}
      >
        <div className="space-y-4">
          <div>
            <label htmlFor={`name-${targetId}`} className="label">
              Nombre
            </label>
            <input
              id={`name-${targetId}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nombre del usuario"
              className="input"
              autoFocus
            />
          </div>

          <div>
            <label className="label">Rol</label>
            {canEditRole ? (
              <>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as Role)}
                  className="input"
                >
                  {roleOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                {newRole === "doctor" && (
                  <p className="mt-1 text-xs text-[var(--color-faint)]">
                    Para que el doctor tenga agenda, vincúlalo a una ficha en
                    Profesionales.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-[var(--color-muted)]">
                <span className="chip capitalize">{role}</span> — no puedes
                cambiar tu propio rol.
              </p>
            )}
          </div>

          {error && (
            <p className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-sm text-[var(--color-danger)]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setOpen(false)}
              disabled={pending}
              className="btn-ghost"
            >
              Cancelar
            </button>
            <button
              onClick={save}
              disabled={pending}
              className="btn-primary"
            >
              {pending ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
