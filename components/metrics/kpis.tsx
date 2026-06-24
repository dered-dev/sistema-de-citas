import type { Kpis } from "@/lib/metrics";
import { fmtPrice } from "@/lib/money";

function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

function Card({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: boolean;
}) {
  return (
    <div className="card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
        {label}
      </p>
      <p
        className={`mt-1 text-2xl font-semibold tracking-tight ${
          accent ? "text-[var(--color-accent-soft)]" : ""
        }`}
      >
        {value}
      </p>
      {sub && <p className="mt-0.5 text-xs text-[var(--color-faint)]">{sub}</p>}
    </div>
  );
}

/** Tarjetas resumen del dashboard. Reutilizable por admin y doctor. */
export function KpiCards({ kpis }: { kpis: Kpis }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <Card
        label="Ingresos estimados"
        value={fmtPrice(kpis.revenue)}
        sub="citas completadas"
        accent
      />
      <Card
        label="Ticket promedio"
        value={fmtPrice(kpis.avgTicket)}
        sub="por cita con precio"
      />
      <Card label="Citas totales" value={String(kpis.total)} sub="en el periodo" />
      <Card
        label="Completadas"
        value={String(kpis.completed)}
        sub={`${kpis.upcoming} próximas`}
      />
      <Card
        label="Canceladas"
        value={String(kpis.cancelled)}
        sub="en el periodo"
      />
      <Card
        label="Tasa de cancelación"
        value={pct(kpis.cancellationRate)}
        sub="canceladas / total"
      />
    </div>
  );
}
