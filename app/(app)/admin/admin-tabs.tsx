"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/admin", label: "Reservas" },
  { href: "/admin/metricas", label: "Métricas" },
  { href: "/admin/profesionales", label: "Profesionales" },
  { href: "/admin/usuarios", label: "Usuarios" },
];

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <div className="inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]/60 p-1">
      {tabs.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
              active
                ? "bg-[var(--color-surface-2)] text-[var(--color-text)]"
                : "text-[var(--color-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
