# Roadmap / Backlog — Sistema de Citas

Lista de mejoras pendientes, para trabajarlas una a una. Marca el checkbox al
completar y mueve el ítem a **Hecho** si quieres mantener el historial.

**Leyenda de esfuerzo:** `S` pequeño · `M` medio · `L` grande.
**Dep.:** dependencia externa o requisito previo.

---

## 📣 Comunicación

- [x] **Notificaciones por correo** (confirmación / cancelación / reagendado) — vía Gmail SMTP (`lib/email.ts` + `lib/emails/templates.ts`), envío con `after()`. Falta: probar en vivo el flujo completo.
- [x] **Recordatorio 24 h antes** — endpoint `/api/cron/reminders` (protegido por `CRON_SECRET`, usa service_role) + workflow de GitHub Actions. Falta config: `CRON_SECRET` + `SUPABASE_SERVICE_ROLE_KEY` en env, correr `reminders.sql`, y conectar el disparador en producción.
- [x] **Botón "Agregar a calendario"** (.ics / Google Calendar) — en el correo de confirmación (botón Google + adjunto cita.ics) y en Mis citas (Google + descarga .ics).
- [x] **Compartir por WhatsApp** el link público del profesional — botón en ShareLink (Admin → Profesionales y Doctor → Mi agenda) que abre WhatsApp con mensaje + link.

## 🗓️ Reserva (core) — ✅ completo

- [x] **Servicios/tratamientos por profesional** (precio en MXN + duración variable) — tabla `services`, paso "Servicio" en reserva (in-app y `/p/[slug]`), `get_taken_ranges` para ocupados con duración variable, gestión admin y doctor. `lib/money.ts`.
- [x] **Política de cancelación** (no cancelar/reagendar dentro de X horas) — `lib/config.ts` (`CANCEL_CUTOFF_HOURS`=24, env-config). Aplica al cliente; admin/doctor sin límite.
- [x] **Buffer entre citas** + **tope de citas por día** por profesional — `professionals.buffer_minutes` + `max_per_day`; refuerzo en slots y en `createAppointment`.
- [x] **Datos del cliente** (teléfono, motivo) en su perfil y en la reserva — `profiles.phone`; visible en admin/doctor/calendario.

## 💳 Negocio / operación

- [ ] **Dashboard de métricas** (ocupación, citas por profesional, tasa de cancelación, no-shows) — `M` · sin SQL ni servicios externos
- [ ] **Exportar reservas a CSV/Excel** desde el admin — `S`
- [ ] **Estado "no-show"** (además de completada/cancelada) — `S`
- [ ] **Pagos o depósito al reservar** (Stripe) — `L` · Dep.: cuenta Stripe

## ⭐ Cliente / crecimiento

- [ ] **Reseñas/calificación** tras una cita completada — `M`
- [ ] **Perfil de cliente con historial** y re-reserva en 1 clic — `S/M`
- [ ] **SEO** de la página pública (sitemap + OG image; ya hay `generateMetadata`) — `S`

## 🧪 Calidad / robustez

- [ ] **Suite de pruebas real (Vitest)** para slots/zona horaria y lógica de roles — `M` · hoy son tests ad-hoc
- [ ] **Rate limiting** en creación de citas (anti-abuso) — `S/M`
- [ ] **Bitácora de acciones admin** (quién cambió qué rol / canceló) — `M`
- [ ] **Reactivar "Confirm email"** en Supabase para producción + SMTP propio — `S` · Dep.: SMTP

---

## 🔢 Orden sugerido (próximos)

1. **Dashboard de métricas** — impacto alto, sin dependencias ni SQL. Siguiente paso.
2. **Exportar a CSV/Excel** — rápido y útil para operación.
3. **Estado "no-show"** — `S`, complementa métricas y operación.
4. El resto según prioridad del negocio.

---

## ✅ Hecho (referencia)

- [x] Reservas con calendario interactivo + anti doble-reserva
- [x] Auth (magic link + contraseña), 4 roles: client / doctor / admin / superadmin
- [x] Panel admin: reservas (lista + calendario Mes/Semana/Día con filtros), profesionales, usuarios
- [x] Agenda del doctor (`/mi-agenda`) con su horario y bloqueos
- [x] Bloqueo de fechas (festivos/vacaciones) por profesional
- [x] Reagendar y cancelar (con motivo, en modal)
- [x] Página pública por profesional con slug amigable (`/p/[slug]`)
- [x] Gestión de usuarios (agregar/editar/roles) con jerarquía superadmin
- [x] Zona horaria del negocio consistente (generación + visualización)
- [x] Code-review + simplify aplicados (seguridad, RLS, limpieza)
- [x] Reserva (core) completa: servicios con precio, política de cancelación, buffer + tope diario, teléfono/motivo del cliente
- [x] Notificaciones por correo + recordatorio 24 h + "Agregar a calendario" + compartir por WhatsApp
- [x] Migraciones aplicables con `psql` (`supabase/migrate.sh` + `SUPABASE_DB_URL`)

---

> Notas: ver [CLAUDE.md](CLAUDE.md) para arquitectura y migraciones. Las
> migraciones SQL se corren con `bash supabase/migrate.sh` (psql + `SUPABASE_DB_URL`
> en `.env.local`); también se pueden pegar en el SQL Editor. Son idempotentes.
