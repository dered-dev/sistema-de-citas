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
import { DoctorAppointmentActions } from "./appointment-actions";

export function MiAgendaView({
  listSlot,
  appointments,
  professional,
}: {
  listSlot: React.ReactNode;
  appointments: CalAppointment[];
  professional: { id: string; name: string };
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
          professionals={[professional]}
          showClient
          renderActions={(a) => (
            <DoctorAppointmentActions id={a.id} status={a.status} />
          )}
        />
      )}
    </div>
  );
}
