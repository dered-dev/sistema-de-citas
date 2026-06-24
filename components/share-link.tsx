"use client";

import { useState } from "react";

export function ShareLink({ path, name }: { path: string; name?: string }) {
  const [copied, setCopied] = useState(false);

  const base =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (typeof window !== "undefined" ? window.location.origin : "");
  const url = `${base}${path}`;

  const waText = name
    ? `Agenda tu cita con ${name} aquí: ${url}`
    : `Agenda tu cita aquí: ${url}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(waText)}`;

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
    <div className="flex flex-wrap items-center gap-2">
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
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        className="shrink-0 rounded-lg border border-[#25D366]/40 bg-[#25D366]/15 px-3 py-1.5 text-xs font-medium text-[#25D366] transition hover:bg-[#25D366]/25"
      >
        WhatsApp
      </a>
    </div>
  );
}
