import Link from "next/link";
import { RANGE_OPTIONS, type RangeKey } from "@/lib/metrics-range";

/** Selector de rango: links que cambian ?range= (no necesita estado cliente). */
export function RangePicker({
  current,
  basePath = "/admin/metricas",
}: {
  current: RangeKey;
  basePath?: string;
}) {
  return (
    <div className="inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]/60 p-1">
      {RANGE_OPTIONS.map((o) => {
        const active = o.key === current;
        return (
          <Link
            key={o.key}
            href={`${basePath}?range=${o.key}`}
            className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
              active
                ? "bg-[var(--color-surface-2)] text-[var(--color-text)]"
                : "text-[var(--color-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {o.label}
          </Link>
        );
      })}
    </div>
  );
}
