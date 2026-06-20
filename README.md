# Sistema de Citas

Reservas de citas en línea con **Next.js 16** + **Supabase**. Autenticación con
enlace mágico (passwordless), calendario interactivo, varios profesionales y
panel de administración. Estilo dark premium.

## Funcionalidades

- 🔐 **Auth con magic link** (Supabase Auth, sin contraseñas)
- 👥 **Varios profesionales**, cada uno con su horario semanal y duración de cita
- 📅 **Calendario interactivo** que solo muestra días y horas disponibles
- 🚫 **Anti doble-reserva** garantizado a nivel de base de datos
- 🗂️ **Mis citas**: ver próximas, historial y cancelar
- 🛠️ **Panel admin**: ver todas las reservas, gestionar profesionales y horarios
- 🔒 **Row Level Security** en todas las tablas

## Puesta en marcha

### 1. Crear el proyecto de Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Abre **SQL Editor** y ejecuta el contenido de [`supabase/schema.sql`](supabase/schema.sql).
   Esto crea las tablas, políticas RLS, triggers y datos de ejemplo (3 profesionales).

### 2. Configurar variables de entorno

Copia `.env.local.example` a `.env.local` y rellena con los datos de
**Project Settings → API**:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 3. Configurar la URL de redirección

En Supabase → **Authentication → URL Configuration**, agrega a *Redirect URLs*:

```
http://localhost:3000/auth/callback
```

(En producción, añade también la URL de tu dominio.)

### 4. Ejecutar

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## Convertirte en administrador

Regístrate en la app con tu correo. Luego, en el SQL Editor de Supabase:

```sql
update public.profiles set role = 'admin'
where email = 'tu-correo@ejemplo.com';
```

Vuelve a cargar la app y verás la pestaña **Admin**.

## Estructura

```
app/
  page.tsx                 Landing
  login/                   Login con magic link
  auth/                    Callback, confirm y signout
  (app)/                   Rutas protegidas (requieren sesión)
    reservar/              Flujo de reserva (profesional → fecha → hora)
    mis-citas/             Citas del cliente
    admin/                 Panel admin (reservas + profesionales)
components/                Calendario, navegación, controles
lib/
  supabase/                Clientes browser / server / proxy
  slots.ts                 Generación de horarios disponibles
  types.ts                 Tipos compartidos
supabase/schema.sql        Esquema + RLS + seed
proxy.ts                   Refresca sesión y protege rutas
```

## Notas técnicas

- Las horas se generan a partir del `working_hours` del profesional y su
  `slot_minutes`, descartando huecos pasados y ya reservados.
- El índice único parcial `appointments_no_double_booking` impide reservar dos
  veces el mismo horario con un profesional.
- Las plantillas de correo por defecto de Supabase funcionan con el flujo PKCE
  (`/auth/callback`). Si usas plantillas con `{{ .TokenHash }}`, la ruta
  `/auth/confirm` también está lista.
