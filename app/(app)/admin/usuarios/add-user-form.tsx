"use client";

import { useState, useTransition } from "react";
import { inviteUser } from "./actions";
import type { Role } from "@/lib/types";

export function AddUserForm({ isSuperadmin }: { isSuperadmin: boolean }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("client");
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const roleOptions: { value: Role; label: string }[] = isSuperadmin
    ? [
        { value: "client", label: "Cliente" },
        { value: "admin", label: "Admin" },
        { value: "superadmin", label: "Superadmin" },
      ]
    : [
        { value: "client", label: "Cliente" },
        { value: "admin", label: "Admin" },
      ];

  function submit() {
    setMsg(null);
    start(async () => {
      const res = await inviteUser(email, role);
      if (res.ok) {
        setMsg({
          ok: true,
          text: "Listo. El usuario quedará con ese rol al registrarse (o ya se aplicó si la cuenta existía).",
        });
        setEmail("");
        setRole("client");
      } else {
        setMsg({ ok: false, text: res.error });
      }
    });
  }

  return (
    <div className="card p-5">
      <h2 className="font-medium">Agregar usuario</h2>
      <p className="mt-0.5 text-sm text-[var(--color-muted)]">
        Pre-autoriza un correo. La cuenta se crea con ese rol cuando esa persona
        se registre.
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <div className="min-w-[14rem] flex-1">
          <label className="label">Correo</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="persona@correo.com"
            className="input"
          />
        </div>
        <div>
          <label className="label">Rol</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className="input w-auto"
          >
            {roleOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={submit}
          disabled={pending || !email}
          className="btn-primary disabled:opacity-50"
        >
          {pending ? "Agregando…" : "Agregar"}
        </button>
      </div>

      {!isSuperadmin && (
        <p className="mt-2 text-xs text-[var(--color-faint)]">
          Puedes agregar clientes y admins. Solo el superadmin puede crear
          superadmins.
        </p>
      )}
      {msg && (
        <p
          className={`mt-3 rounded-lg border px-3 py-2 text-sm ${
            msg.ok
              ? "border-[var(--color-success)]/30 bg-[var(--color-success)]/10 text-[var(--color-success)]"
              : "border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 text-[var(--color-danger)]"
          }`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}
