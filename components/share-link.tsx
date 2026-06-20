"use client";

import { useState } from "react";

export function ShareLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);

  const base =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (typeof window !== "undefined" ? window.location.origin : "");
  const url = `${base}${path}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignorar: el usuario puede copiar manualmente
    }
  }

  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-soft)] px-3 py-1.5 text-xs text-[var(--color-muted)]">
        {url}
      </code>
      <button
        onClick={copy}
        className="btn-ghost shrink-0 px-3 py-1.5 text-xs"
        type="button"
      >
        {copied ? "¡Copiado!" : "Copiar"}
      </button>
      <a
        href={path}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-ghost shrink-0 px-3 py-1.5 text-xs"
      >
        Abrir
      </a>
    </div>
  );
}
