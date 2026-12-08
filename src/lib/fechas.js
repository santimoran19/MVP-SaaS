import { format } from 'date-fns'

// ─────────────────────────────────────────────
// Utilidades de timezone Buenos Aires
// Usamos Intl API (nativa) en lugar de date-fns-tz
// para no acoplar otra dependencia al bundle.
// ─────────────────────────────────────────────
export const TZ = 'America/Argentina/Buenos_Aires'

/** Devuelve la fecha actual en BA como string 'yyyy-MM-dd' */
export function fechaHoyBA() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(new Date())
}

/** Devuelve la hora actual en BA como string 'HH:mm' */
export function horaAhoraBA() {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date())
}

/**
 * Valida que una fecha seleccionada no sea pasada según el huso horario BA.
 * Compara sólo la fecha (sin hora) para permitir seleccionar hoy.
 */
export function esFechaFutura(fecha) {
  if (!fecha) return false
  const fechaStr = format(fecha, 'yyyy-MM-dd')
  return fechaStr >= fechaHoyBA()
}

/**
 * Filtra slots que ya pasaron si la fecha seleccionada es hoy en BA.
 * Evita mostrar horarios como "09:00" cuando ya son las 15:00.
 */
export function filtrarSlotsPasados(slots, fecha) {
  if (!fecha) return slots
  const esHoy = format(fecha, 'yyyy-MM-dd') === fechaHoyBA()
  if (!esHoy) return slots
  const ahora = horaAhoraBA()
  return slots.filter((slot) => slot > ahora)
}
