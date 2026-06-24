# CLAUDE.md

Guía para trabajar en este repositorio. **Sistema de reservas de citas** en línea
(Next.js 16 + Supabase), estilo dark premium, en español.

## Comandos

```bash
npm run dev     # servidor de desarrollo (Turbopack)
npm run build   # build de producción — úsalo para verificar tipos/compilación
npm run lint    # eslint
```

- **Verifica siempre con `npm run build`** tras cambios (corre TypeScript + ESLint).
- Si `npm install` falla con `EACCES` en `~/.npm`, instala con cache local:
  `npm install --cache /tmp/npm-cache <pkg>` (hay archivos root-owned en el cache global).
- Tras **renombrar carpetas de rutas** (`app/p/[id]` → `[slug]`), reinicia el dev
  server: Next dev cachea las rutas y devuelve 404 hasta reiniciar.

## Stack y convenciones

- **Next.js 16** App Router, **React 19**, **TypeScript**, **Tailwind v4**.
- **Supabase**: Auth + Postgres + RLS. Clientes en `lib/supabase/`:
  - `client.ts` (browser), `server.ts` (server components / actions, usa cookies),
    `middleware.ts` → `updateSession` (refresca sesión, protege rutas).
- **`proxy.ts`** (raíz) es el middleware (Next 16 lo renombró de `middleware` a
  `proxy`). Protege `/reservar`, `/mis-citas`, `/admin`, `/mi-agenda`.
- **Mutaciones = server actions** (`"use server"`), una `actions.ts` por feature.
  Patrón: `assertAdmin()` / `assertDoctor()` validan rol antes de mutar; RLS es la
  segunda capa. Devuelven `{ ok: true } | { ok: false, error }`.
- **Estilo**: variables CSS en `app/globals.css` (`--color-bg`, `--color-accent`,
  etc.) + clases utilitarias `.card .btn-primary .btn-ghost .input .label .chip`.
  Reutiliza esas clases; no hardcodees colores.
- **Idioma**: todo el texto de UI y comentarios en español.
- `next.config.ts` fija `turbopack.root = __dirname` (hay otro lockfile en el home
  del usuario que confunde la raíz).

## Roles y permisos (clave del proyecto)

4 roles en `profiles.role`: **client · doctor · admin · superadmin**.

- **superadmin** es el ÚNICO rol protegido. Es el único que puede asignar/quitar
  `superadmin` y editar a otro superadmin. Allowlist permanente en
  `superadmin_emails()` (incluye `jlcc170@gmail.com`).
- **admin** gestiona todo lo demás: agregar/editar clientes, doctores y admins;
  reservas, profesionales, horarios, bloqueos, usuarios.
- **doctor** = una `professionals` vinculada a una cuenta (`professionals.profile_id`).
  Ve solo SU agenda en `/mi-agenda` (citas, completar/cancelar, su horario y bloqueos).
- **client** reserva y gestiona sus citas.

Refuerzo en BD (triggers, no solo app):
- `enforce_role_change` (en `profiles`): un cambio de rol que involucre `superadmin`
  requiere superadmin; cualquier otro requiere admin. Bloquea auto-escalada de clients.
- `enforce_invite_role` (en `user_invites`): mismo criterio para pre-autorizaciones.
- `handle_new_user`: al registrarse asigna rol por prioridad
  superadmin_emails > admin_emails > `user_invites` > `professionals.login_email`(doctor) > client.

## Modelo de datos / RLS

Tablas: `profiles`, `professionals`, `working_hours`, `time_off`, `appointments`,
`user_invites`. Helpers SECURITY DEFINER: `is_admin()` (admin+superadmin),
`is_superadmin()`, `is_doctor()`, `my_professional_id()`.

Patrones importantes:
- **Disponibilidad sin filtrar privacidad**: `get_taken_slots(prof, from, to)` es
  SECURITY DEFINER y devuelve SOLO los `starts_at` ocupados (sin datos personales),
  porque RLS oculta las citas ajenas. La generación de slots vive en `lib/slots.ts`.
- **Anti doble-reserva**: índice único parcial `appointments_no_double_booking`.
- **Página pública** `/p/[slug]`: políticas `to anon` permiten leer profesionales
  activos + horarios + bloqueos sin sesión; reservar sí requiere login.
- **Slugs**: `professionals.slug` único, autogenerado por trigger `set_professional_slug`
  (sin acentos); editable por admin (`updateSlug`).

## Migraciones (psql vía `supabase/migrate.sh`)

✅ **Puedo correr SQL** con `psql` usando `SUPABASE_DB_URL` (conexión directa a
Postgres) en `.env.local` (gitignored). Helper:

```bash
bash supabase/migrate.sh                 # corre migrate-all.sql (todo, idempotente)
bash supabase/migrate.sh services.sql    # un archivo específico
```

`psql` se instala con `brew install libpq` (es keg-only; el script lo localiza por
`brew --prefix libpq`). Nunca imprimas la cadena de conexión (lleva la contraseña).
Alternativa manual: pegar el SQL en el **SQL Editor** de Supabase. Todas las
migraciones son **idempotentes** salvo `schema.sql` (tiene `DROP TABLE` — solo
para instalación inicial).

Orden de dependencias (`supabase/`):
1. `schema.sql` — tablas base, RLS, seed (SOLO setup inicial; borra datos)
2. `roles.sql` — roles, superadmin/admin allowlists, triggers
3. `availability.sql` — `get_taken_slots`
4. `cancellation.sql` — `appointments.cancellation_reason`
5. `time_off.sql` — bloqueos
6. `doctors.sql` — rol doctor, vínculo, RLS
7. `user-invites.sql` — pre-autorización de usuarios
8. `public-booking.sql` — lectura pública (anon)
9. `slugs.sql` — slugs amigables
10. `edit-users.sql` — admin edita perfiles
11. `admin-add-admin.sql` — admin pre-autoriza admins
12. `admin-add-doctor.sql` — admin gestiona doctores (relaja `enforce_role_change`)

Pasos posteriores (ya incluidos en `migrate-all.sql`): `protect-profile.sql`,
`reminders.sql`, `client-phone.sql`, `booking-settings.sql` (buffer + tope diario),
`services.sql` (servicios por profesional + `get_taken_ranges`).

- `make-admin.sql`: OBSOLETO (reemplazado por `roles.sql`).
- `migrate-all.sql`: **consolidado idempotente de todos los pasos 2→N** (16 bloques,
  regenerado jun 2026). Para una BD nueva: corre `schema.sql`, luego `migrate-all.sql`.
  Si agregas una migración nueva, regenera `migrate-all.sql` y corre el archivo nuevo.
- Si editas una política/función, vuelve a correr ese archivo (idempotente).

## Estructura de rutas

```
app/
  page.tsx                       Landing (o aviso de setup si falta env)
  login/                         Login: magic link + email/contraseña
  auth/{callback,confirm,signout}
  p/[slug]/                      Página pública de reserva por profesional
  (app)/                         Protegidas (requieren sesión)
    reservar/                    Flujo de reserva del cliente
    mis-citas/                   Citas del cliente (lista + calendario)
    mi-agenda/                   Doctor: su agenda + horario + bloqueos
    admin/                       Reservas (lista/calendario+filtros),
                                 profesionales, usuarios
components/
  appointment-calendar.tsx       Calendario reutilizable (admin, cliente, doctor)
                                 vía props showClient + renderActions
  calendar.tsx modal.tsx nav-links.tsx share-link.tsx
lib/  slots.ts  types.ts  supabase/
```

## Auth (notas de operación)

- Métodos: **magic link** (passwordless) y **email + contraseña**.
- El correo integrado de Supabase tiene rate limit bajo; el magic link **no
  funciona con remitente @gmail** por reglas DKIM/DMARC. Para dev se usa
  **contraseña** con **"Confirm email" DESACTIVADO** en Supabase
  (Authentication → Providers → Email).
- Redirect URLs en Supabase deben incluir `http://localhost:3000/**`.
- **Recuperación de contraseña** (`/recuperar` → correo → `/auth/nueva-contrasena`):
  usa el flujo **`token_hash`** vía `/auth/confirm` (NO PKCE/`/auth/callback`, que
  falla porque el correo se abre sin el `code_verifier`). Requiere que la plantilla
  **"Reset Password"** en Supabase apunte a:
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/nueva-contrasena`
  (no `{{ .ConfirmationURL }}`). `/auth/nueva-contrasena` valida la sesión de
  recuperación en el servidor y cambia la clave con una server action.
- El correo de auth lo envía **Supabase**, no nodemailer. Si falla con
  "Error sending recovery email" (HTTP 500), configura **SMTP propio** en Supabase
  (Authentication → Settings → SMTP) con las credenciales de Gmail (`smtp.gmail.com`,
  puerto 465, `GMAIL_USER` + `GMAIL_APP_PASSWORD`). Eso arregla reset y magic link.

## Variables de entorno (`.env.local`)

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3000   # usado para links públicos / magic link
```

Si faltan, la landing muestra una guía de setup en vez de fallar
(`isSupabaseConfigured()` en `lib/supabase/server.ts`).
