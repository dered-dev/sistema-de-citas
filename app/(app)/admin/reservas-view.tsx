"use client";

import { useState } from "react";
import type { AppointmentWithRelations } from "@/lib/types";
import { SegmentedToggle } from "@/components/segmented-toggle";
import { VIEW_OPTIONS, type ViewMode } from "@/components/segmented-toggle";
import { AdminCalendar } from "./admin-calendar";

export function ReservasView({
  listSlot,
  appointments,
  professionals,
}: {
  listSlot: React.ReactNode;
  appointments: AppointmentWithRelations[];
  professionals: { id: string; name: string }[];
}) {
  const [view, setView] = useState<ViewMode>("list");

  return (
    <div>
      <div className="mb-4">
        <SegmentedToggle options={VIEW_OPTIONS} value={view} onChange={setView} />
      </div>

      {view === "list" ? (
        listSlot
      ) : (
        <AdminCalendar
          appointments={appointments}
          professionals={professionals}
        />
      )}
    </div>
  );
}
