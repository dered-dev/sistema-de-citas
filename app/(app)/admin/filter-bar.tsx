"use client";

import { useRouter, useSearchParams } from "next/navigation";

interface Props {
  professionals: { id: string; name: string }[];
}

export function FilterBar({ professionals }: Props) {
  const router = useRouter();
  const params = useSearchParams();

  const professional = params.get("professional") ?? "";
  const date = params.get("date") ?? "";
  const status = params.get("status") ?? "";

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const qs = next.toString();
    router.push(qs ? `/admin?${qs}` : "/admin");
  }

  const hasFilters = professional || date || status;

  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <div>
        <label className="label">Profesional</label>
        <select
          value={professional}
          onChange={(e) => update("professional", e.target.value)}
          className="input w-auto py-2"
        >
          <option value="">Todos</option>
          {professionals.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label">Día</label>
        <input
          type="date"
          value={date}
          onChange={(e) => update("date", e.target.value)}
          className="input w-auto py-2"
        />
      </div>

      <div>
        <label className="label">Estado</label>
        <select
          value={status}
          onChange={(e) => update("status", e.target.value)}
          className="input w-auto py-2"
        >
          <option value="">Todos</option>
          <option value="confirmed">Confirmada</option>
          <option value="completed">Completada</option>
          <option value="cancelled">Cancelada</option>
        </select>
      </div>

      {hasFilters && (
        <button
          onClick={() => router.push("/admin")}
          className="btn-ghost py-2 text-sm"
        >
          Limpiar filtros
        </button>
      )}
    </div>
  );
}
