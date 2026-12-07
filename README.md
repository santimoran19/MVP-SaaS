# TurnoApp

Sistema de reserva de turnos para negocios que trabajan con agenda: peluquerías, consultorios, estudios. El cliente reserva solo desde el celular y el dueño maneja todo desde un panel.

## Qué hace

**Reserva (pública)** en cuatro pasos: servicio, profesional, fecha y hora, y confirmación con nombre, WhatsApp y email. Solo se ofrecen los horarios libres según el horario de atención de ese día, la duración del servicio, los turnos que ya tiene el profesional y los bloqueos que haya cargado el admin.

**Panel de administración** (con login):

- Calendario semanal con todos los turnos y su estado (pendiente, confirmado, cancelado, completado).
- Crear, editar y cancelar turnos a mano, por ejemplo los que entran por teléfono.
- ABM de servicios (duración y precio) y de profesionales.
- Horario de atención del negocio por día de la semana, con días que se pueden desactivar.
- Bloqueos por profesional (vacaciones, una tarde libre) que sacan esos horarios de la reserva.

Los formularios se validan con Zod, incluido el formato de teléfonos argentinos. En la base, un índice único por profesional, fecha y hora impide que dos turnos activos caigan en el mismo horario aunque dos personas reserven a la vez.

## Stack

React 19, Vite, Tailwind CSS 4, componentes con Radix UI, React Hook Form + Zod, date-fns y Supabase (PostgreSQL, Auth y Row Level Security). Deploy en Vercel.

## Correrlo en local

1. Crear un proyecto en Supabase y correr `supabase/schema.sql` en el SQL editor.
2. En Authentication, crear el usuario que va a entrar al panel.
3. Copiar `.env.example` a `.env` y completar la URL y la clave pública del proyecto.
4. Instalar y levantar:

```bash
npm install
npm run dev
```

La reserva queda en `/` y el panel en `/admin` (pide login en `/login`).

## Estructura

```
src/
├── pages/          ReservaPage, AdminPage, LoginPage
├── components/
│   ├── booking/    los cuatro pasos de la reserva
│   ├── admin/      calendario, modales de turnos y gestión de servicios, profesionales y horarios
│   └── ui/         componentes base
├── services/       acceso a Supabase por entidad (turnos, servicios, horarios, bloqueos)
├── hooks/          useTurnos, useServicios
└── lib/            cliente de Supabase, validaciones y utilidades
supabase/
└── schema.sql      tablas, índices, políticas y horario inicial (lunes a sábado de 9 a 18)
```

## Estado

La demo está pausada porque el proyecto de Supabase está en el plan gratuito, que pausa las bases sin uso. El código está completo y se puede levantar con los pasos de arriba.
