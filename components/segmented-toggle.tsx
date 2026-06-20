"use client";

/** Opciones compartidas para el toggle Lista/Calendario. */
export type ViewMode = "list" | "calendar";
export const VIEW_OPTIONS: { value: ViewMode; label: string }[] = [
  { value: "list", label: "Lista" },
  { value: "calendar", label: "Calendario" },
];

/** Toggle segmentado reutilizable (Lista/Calendario, Mes/Semana/Día, …). */
export function SegmentedToggle<T extends string>({
  options,
  value,
  onChange,
  size = "md",
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  size?: "sm" | "md";
}) {
  const pad = size === "sm" ? "px-3 py-1 text-sm" : "px-4 py-1.5 text-sm";
  return (
    <div className="inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]/60 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`rounded-lg font-medium transition ${pad} ${
            value === o.value
              ? "bg-[var(--color-surface-2)] text-[var(--color-text)]"
              : "text-[var(--color-muted)] hover:text-[var(--color-text)]"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
