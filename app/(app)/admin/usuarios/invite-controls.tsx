"use client";

import { useTransition } from "react";
import { deleteInvite } from "./actions";

export function DeleteInvite({ email }: { email: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => void deleteInvite(email))}
      className="btn-ghost px-3 py-1.5 text-xs text-[var(--color-danger)] disabled:opacity-50"
    >
      {pending ? "…" : "Quitar"}
    </button>
  );
}
