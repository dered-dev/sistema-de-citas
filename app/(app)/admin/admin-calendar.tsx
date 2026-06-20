"use client";

import {
  AppointmentCalendar,
  type CalAppointment,
} from "@/components/appointment-calendar";
import { AppointmentActions } from "./appointment-actions";

export function AdminCalendar({
  appointments,
  professionals,
}: {
  appointments: CalAppointment[];
  professionals: { id: string; name: string }[];
}) {
  return (
    <AppointmentCalendar
      appointments={appointments}
      professionals={professionals}
      showClient
      renderActions={(a) => (
        <AppointmentActions id={a.id} status={a.status} />
      )}
    />
  );
}
