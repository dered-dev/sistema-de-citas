"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/types";

export function NavLinks({ role }: { role: Role }) {
  const pathname = usePathname();

  let links: { href: string; label: string }[];
  if (role === "doctor") {
    links = [{ href: "/mi-agenda", label: "Mi agenda" }];
  } else if (role === "admin" || role === "superadmin") {
    links = [
      { href: "/reservar", label: "Reservar" },
      { href: "/mis-citas", label: "Mis citas" },
      { href: "/admin", label: "Admin" },
    ];
  } else {
    links = [
      { href: "/reservar", label: "Reservar" },
      { href: "/mis-citas", label: "Mis citas" },
    ];
  }

  return (
    <nav className="flex items-center gap-1">
      {links.map((l) => {
        const active =
          pathname === l.href || pathname.startsWith(l.href + "/");
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              active
                ? "bg-[var(--color-surface-2)] text-[var(--color-text)]"
                : "text-[var(--color-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
