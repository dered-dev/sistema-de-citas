"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DayBucket, ProfessionalStat, ServiceStat } from "@/lib/metrics";
import { fmtPrice } from "@/lib/money";

// Recharts dibuja SVG: necesita colores concretos, no variables CSS. Reflejan
// la paleta de app/globals.css (única excepción aceptada a "no hardcodear").
const THEME = {
  accent: "#8b5cf6",
  accent2: "#6366f1",
  success: "#34d399",
  danger: "#f87171",
  grid: "#26263a",
  axis: "#6b6b85",
  tooltipBg: "#14141f",
  tooltipBorder: "#26263a",
  text: "#e6e6f0",
};

const tooltipStyle = {
  backgroundColor: THEME.tooltipBg,
  border: `1px solid ${THEME.tooltipBorder}`,
  borderRadius: 12,
  color: THEME.text,
  fontSize: 13,
};

/** "2026-06-10" -> "10 jun" para los ejes. */
function dayLabel(date: string): string {
  const [, m, d] = date.split("-");
  const meses = [
    "ene", "feb", "mar", "abr", "may", "jun",
    "jul", "ago", "sep", "oct", "nov", "dic",
  ];
  return `${Number(d)} ${meses[Number(m) - 1]}`;
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid h-full min-h-[12rem] place-items-center text-center text-sm text-[var(--color-faint)]">
      {children}
    </div>
  );
}

/** Citas por día. Barras de total; el tooltip desglosa completadas/canceladas. */
export function TrendChart({ data }: { data: DayBucket[] }) {
  if (data.every((d) => d.total === 0)) {
    return <Empty>Sin citas en este periodo.</Empty>;
  }
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid stroke={THEME.grid} strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={dayLabel}
          tick={{ fill: THEME.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: THEME.grid }}
          minTickGap={16}
        />
        <YAxis
          allowDecimals={false}
          tick={{ fill: THEME.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          cursor={{ fill: "#ffffff0d" }}
          labelFormatter={(v) => dayLabel(String(v))}
          formatter={(value, name) => [
            value,
            name === "total"
              ? "Total"
              : name === "completed"
                ? "Completadas"
                : "Canceladas",
          ]}
        />
        <Bar isAnimationActive={false} dataKey="total" fill={THEME.accent} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Ingresos por profesional (barras horizontales). */
export function ProfessionalChart({ data }: { data: ProfessionalStat[] }) {
  if (data.length === 0) return <Empty>Sin datos por profesional.</Empty>;
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, data.length * 48)}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
      >
        <CartesianGrid stroke={THEME.grid} strokeDasharray="3 3" horizontal={false} />
        <XAxis
          type="number"
          tick={{ fill: THEME.axis, fontSize: 11 }}
          tickFormatter={(v) => fmtPrice(Number(v))}
          tickLine={false}
          axisLine={{ stroke: THEME.grid }}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={110}
          tick={{ fill: THEME.axis, fontSize: 12 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          cursor={{ fill: "#ffffff0d" }}
          formatter={(value) => [fmtPrice(Number(value)), "Ingresos"]}
        />
        <Bar isAnimationActive={false} dataKey="revenue" radius={[0, 4, 4, 0]}>
          {data.map((_, i) => (
            <Cell key={i} fill={i % 2 === 0 ? THEME.accent : THEME.accent2} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Ranking de servicios por número de reservas (barras horizontales). */
export function ServiceChart({ data }: { data: ServiceStat[] }) {
  if (data.length === 0) return <Empty>Sin servicios reservados.</Empty>;
  const top = data.slice(0, 8);
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, top.length * 44)}>
      <BarChart
        data={top}
        layout="vertical"
        margin={{ top: 4, right: 16, bottom: 4, left: 8 }}
      >
        <CartesianGrid stroke={THEME.grid} strokeDasharray="3 3" horizontal={false} />
        <XAxis
          type="number"
          allowDecimals={false}
          tick={{ fill: THEME.axis, fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: THEME.grid }}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={120}
          tick={{ fill: THEME.axis, fontSize: 12 }}
          tickLine={false}
          axisLine={false}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          cursor={{ fill: "#ffffff0d" }}
          formatter={(value, _n, item) => [
            `${value} reservas · ${fmtPrice(
              (item?.payload as ServiceStat)?.revenue ?? 0,
            )}`,
            (item?.payload as ServiceStat)?.name ?? "",
          ]}
        />
        <Bar isAnimationActive={false} dataKey="count" fill={THEME.success} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
