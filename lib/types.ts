export type Role = "client" | "admin" | "superadmin" | "doctor";
export type AppointmentStatus = "confirmed" | "cancelled" | "completed";

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: Role;
  created_at: string;
}

export interface Professional {
  id: string;
  name: string;
  specialty: string | null;
  bio: string | null;
  avatar_url: string | null;
  slot_minutes: number;
  buffer_minutes: number;
  max_per_day: number | null;
  active: boolean;
  slug: string | null;
  profile_id: string | null;
  login_email: string | null;
  created_at: string;
}

export interface Service {
  id: string;
  professional_id: string;
  name: string;
  duration_minutes: number;
  price: number | null;
  active: boolean;
  created_at: string;
}

export interface WorkingHour {
  id: string;
  professional_id: string;
  weekday: number; // 0=domingo ... 6=sábado
  start_time: string; // "HH:MM:SS"
  end_time: string;
}

export interface UserInvite {
  email: string;
  role: Role;
  created_at: string;
}

export interface TimeOff {
  id: string;
  professional_id: string;
  start_date: string; // "YYYY-MM-DD"
  end_date: string; // "YYYY-MM-DD" (inclusivo)
  reason: string | null;
  created_at: string;
}

export interface Appointment {
  id: string;
  professional_id: string;
  client_id: string;
  starts_at: string;
  ends_at: string;
  status: AppointmentStatus;
  notes: string | null;
  cancellation_reason: string | null;
  service_id: string | null;
  created_at: string;
}

export interface AppointmentWithProfessional extends Appointment {
  professionals: Pick<Professional, "name" | "specialty"> | null;
}

export interface AppointmentWithRelations extends Appointment {
  professionals: Pick<Professional, "name" | "specialty"> | null;
  profiles: Pick<Profile, "full_name" | "email" | "phone"> | null;
  services?: Pick<Service, "name" | "price"> | null;
}
