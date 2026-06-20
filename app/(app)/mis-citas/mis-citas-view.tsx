"use client";

import { useState } from "react";
import {
  AppointmentCalendar,
  type CalAppointment,
} from "@/components/appointment-calendar";
import {
  SegmentedToggle,
  VIEW_OPTIONS,
  type ViewMode,
} from "@/components/segmented-toggle";
import { RescheduleButton } from "./reschedule-button";
import { CancelButton } from "./cancel-button";

export function MisCitasView({
  listSlot,
  appointments,
  professionals,
}: {
  listSlot: React.ReactNode;
  appointments: CalAppointment[];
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
        <AppointmentCalendar
          appointments={appointments}
          professionals={professionals}
          showClient={false}
          renderActions={(a) => {
            const upcoming =
              a.status === "confirmed" &&
              new Date(a.starts_at).getTime() >= Date.now();
            if (!upcoming) return null;
            return (
              <div className="flex items-center gap-2">
                <RescheduleButton
                  id={a.id}
                  professionalId={a.professional_id}
                  professionalName={a.professionals?.name ?? "el profesional"}
                />
                <CancelButton id={a.id} />
              </div>
            );
          }}
        />
      )}
    </div>
  );
}
