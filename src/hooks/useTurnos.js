import { useState, useEffect, useCallback } from 'react'
import { useConsulta } from './useConsulta'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { turnosService } from '@/services/turnos'
import { esFechaFutura, filtrarSlotsPasados } from '@/lib/fechas'

// ─────────────────────────────────────────────
// Hooks
// ─────────────────────────────────────────────

export function useTurnosDia(fecha) {
  const fechaKey = fecha ? format(fecha, 'yyyy-MM-dd') : null
  const { datos, loading, error, recargar } = useConsulta(
    () => turnosService.obtenerTurnosDia(new Date(fechaKey + 'T00:00:00')),
    fechaKey,
  )

  useEffect(() => {
    if (error) toast.error('No se pudieron cargar los turnos', { description: error.message })
  }, [error])

  return { turnos: datos ?? [], loading, error: error?.message ?? null, recargar }
}

export function useTurnosSemana(fechaInicio, fechaFin) {
  const inicioKey = fechaInicio ? format(fechaInicio, 'yyyy-MM-dd') : null
  const finKey = fechaFin ? format(fechaFin, 'yyyy-MM-dd') : null
  const { datos, loading, error } = useConsulta(
    () =>
      turnosService.obtenerTurnosSemana(
        new Date(inicioKey + 'T00:00:00'),
        new Date(finKey + 'T00:00:00'),
      ),
    inicioKey && finKey ? `${inicioKey}_${finKey}` : null,
  )

  useEffect(() => {
    if (error) toast.error('Error al cargar el calendario')
  }, [error])

  return { turnos: datos ?? [], loading, error: error?.message ?? null }
}

export function useHorariosDisponibles(profesionalId, servicioId, fecha) {
  const fechaKey = fecha ? format(fecha, 'yyyy-MM-dd') : null
  // Sin los tres datos, o con una fecha pasada, no se consulta y no hay horarios.
  const clave =
    profesionalId && servicioId && fechaKey && esFechaFutura(fecha)
      ? `${profesionalId}_${servicioId}_${fechaKey}`
      : null

  const { datos, loading } = useConsulta(
    () =>
      turnosService
        .obtenerHorariosDisponibles(profesionalId, servicioId, new Date(fechaKey + 'T00:00:00'))
        .then((slots) => filtrarSlotsPasados(slots, fecha))
        .catch(() => []),
    clave,
  )

  return { horarios: clave && !loading ? (datos ?? []) : [], loading }
}

/**
 * Hook para crear un turno con:
 * - Loading state interno
 * - Toast en cada estado del ciclo de vida
 * - Manejo específico del error de conflicto (race condition / DB constraint 23505)
 */
export function useCrearTurno() {
  const [loading, setLoading] = useState(false)

  const crear = useCallback(async (datos) => {
    setLoading(true)
    const toastId = toast.loading('Confirmando tu turno...')

    try {
      // Validación de fecha futura antes de enviar a la DB
      if (datos.fecha && !esFechaFutura(datos.fecha)) {
        throw new Error('No podés reservar en una fecha pasada')
      }

      const turno = await turnosService.reservarTurno(datos)

      toast.success('¡Turno confirmado!', {
        id: toastId,
        description: `Te esperamos el ${format(datos.fecha, 'dd/MM')} a las ${datos.hora} hs`,
      })

      return turno
    } catch (e) {
      const esConflicto =
        e.message?.includes('23505') ||
        e.message?.includes('Conflicto') ||
        e.message?.includes('disponible')

      toast.error(esConflicto ? 'Ese horario ya fue tomado' : 'No se pudo confirmar el turno', {
        id: toastId,
        description: esConflicto
          ? 'Alguien se adelantó. Elegí otro horario.'
          : e.message,
      })
      throw e
    } finally {
      setLoading(false)
    }
  }, [])

  return { crear, loading }
}
