"use client";

import { useState, useTransition } from "react";
import { setUserRole } from "./actions";
import type { Role } from "@/lib/types";

const OPTIONS: { value: Role; label: string }[] = [
  { value: "client", label: "Cliente" },
  { value: "doctor", label: "Doctor" },
  { value: "admin", label: "Admin" },
  { value: "superadmin", label: "Superadmin" },
];

const ROLE_LABELS: Record<Role, string> = {
  client: "Cliente",
  doctor: "Doctor",
  admin: "Admin",
  superadmin: "Superadmin",
};

export function RoleSelect({
  targetId,
  current,
  disabled,
  canEdit = true,
}: {
  targetId: string;
  current: Role;
  disabled?: boolean;
  /** Solo el superadmin puede editar; admin lo ve como etiqueta. */
  canEdit?: boolean;
}) {
  const [value, setValue] = useState<Role>(current);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  function change(next: Role) {
    const prev = value;
    setValue(next);
    setError("");
    start(async () => {
      const res = await setUserRole(targetId, next);
      if (!res.ok) {
        setValue(prev);
        setError(res.error);
      }
    });
  }

  if (!canEdit) {
    return <span className="chip capitalize">{ROLE_LABELS[current]}</span>;
  }

  if (disabled) {
    return (
      <span className="chip text-[var(--color-accent-soft)]">Tú</span>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <select
        value={value}
        disabled={pending}
        onChange={(e) => change(e.target.value as Role)}
        className="input w-auto py-1.5 text-sm disabled:opacity-50"
      >
        {OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {pending && (
        <span className="text-xs text-[var(--color-faint)]">Guardando…</span>
      )}
      {error && (
        <span className="text-xs text-[var(--color-danger)]">{error}</span>
      )}
    </div>
  );
}
