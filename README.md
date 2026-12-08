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

Los formularios se validan con Zod, incluido el formato de teléfonos argentinos, pero la reserva no confía en el navegador: pasa por una función de la base (`reservar_turno`) que vuelve a revisar el horario de atención, los bloqueos y que el turno no se pise con otro según la duración del servicio, con un bloqueo por profesional y día para que dos personas no tomen el mismo hueco a la vez. Los clientes no pueden leer los turnos de otros: para mostrar los horarios libres, la base devuelve solo hora y duración de los ocupados.

## Stack

React 19, Vite, Tailwind CSS 4, componentes con Radix UI, React Hook Form + Zod, date-fns y Supabase (PostgreSQL, Auth y Row Level Security). Deploy en Vercel.

## Modo demo

Si no hay proyecto de Supabase configurado, o con `VITE_DEMO=true`, la app usa una base de ejemplo que vive en el navegador: una barbería con tres profesionales y turnos alrededor de la fecha de hoy. Se puede reservar, entrar al panel con `demo@turnoapp.com` / `demo1234`, confirmar, mover y cancelar turnos. Las reglas de la reserva son las mismas que valida la base de verdad. La demo publicada funciona así (lo activa `.env.production`), para que no dependa de que el proyecto de Supabase esté activo. Para producción con base real, se borra ese archivo.

## Correrlo en local

1. Crear un proyecto en Supabase y correr `supabase/schema.sql` en el SQL editor. En una base que ya existía, alcanza con correr los archivos de `supabase/migrations/`.
2. En Authentication, crear el usuario que va a entrar al panel.
3. Copiar `.env.example` a `.env` y completar la URL y la clave pública del proyecto.
4. Instalar y levantar:

```bash
npm install
npm run dev
```

Sin el paso 3 arranca directo en modo demo.

Tests (reglas de agenda, validaciones y reserva) y lint:

```bash
npm test
npm run lint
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
├── services/demo/  la misma API sobre una base de ejemplo en el navegador
├── hooks/          useTurnos, useServicios y useConsulta (carga de datos)
└── lib/            agenda (cálculo de horarios), validaciones, sesión y cliente de Supabase
supabase/
├── schema.sql      tablas, índices, políticas, funciones y horario inicial (lunes a sábado de 9 a 18)
└── migrations/     cambios para aplicar sobre una base existente
```

