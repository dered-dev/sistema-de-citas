import { createClient } from "@/lib/supabase/server";
import {
  computeKpis,
  dailySeries,
  byProfessional,
  byService,
  type MetricAppointment,
} from "@/lib/metrics";
import { resolveRange, isRangeKey } from "@/lib/metrics-range";
import { KpiCards } from "@/components/metrics/kpis";
import {
  TrendChart,
  ProfessionalChart,
  ServiceChart,
} from "@/components/metrics/charts";
import { RangePicker } from "./range-picker";

/** Devuelve el primer objeto de una relación de Supabase (objeto o arreglo). */
function relObj<T>(rel: T | T[] | null | undefined): T | null {
  return Array.isArray(rel) ? (rel[0] ?? null) : (rel ?? null);
}

interface ApptRow {
  starts_at: string;
  status: MetricAppointment["status"];
  professional_id: string;
  service_id: string | null;
  professionals: { name: string } | { name: string }[] | null;
  services: { name: string; price: number | null } | { name: string; price: number | null }[] | null;
}

export default async function MetricasPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const { range: rangeParam } = await searchParams;
  const range = resolveRange(isRangeKey(rangeParam) ? rangeParam : "30d");

  const supabase = await createClient();
  const { data } = await supabase
    .from("appointments")
    .select(
      "starts_at, status, professional_id, service_id, professionals(name), services(name, price)",
    )
    .gte("starts_at", range.fromUtc.toISOString())
    .lte("starts_at", range.toUtc.toISOString());

  const appts: MetricAppointment[] = ((data ?? []) as ApptRow[]).map((a) => {
    const svc = relObj(a.services);
    return {
      starts_at: a.starts_at,
      status: a.status,
      professional_id: a.professional_id,
      professionalName: relObj(a.professionals)?.name ?? "—",
      service_id: a.service_id,
      serviceName: svc?.name ?? null,
      price: svc?.price ?? null,
    };
  });

  const kpis = computeKpis(appts, Date.now());
  const series = dailySeries(appts, range.fromStr, range.toStr);
  const pros = byProfessional(appts);
  const svcs = byService(appts);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--color-muted)]">
          Métricas del negocio · ingresos estimados según servicios con precio.
        </p>
        <RangePicker current={range.key} />
      </div>

      <KpiCards kpis={kpis} />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Citas por día
          </h2>
          <TrendChart data={series} />
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Ingresos por profesional
          </h2>
          <ProfessionalChart data={pros} />
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Servicios más solicitados
          </h2>
          <ServiceChart data={svcs} />
        </section>
      </div>
    </div>
  );
}
