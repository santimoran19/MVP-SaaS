import { serviciosService, profesionalesService } from '@/services/servicios'
import { useConsulta } from './useConsulta'

export function useServicios(soloActivos = true) {
  const { datos, loading, error, recargar } = useConsulta(
    () => serviciosService.listar(soloActivos),
    `servicios-${soloActivos}`,
  )
  return { servicios: datos ?? [], loading, error: error?.message ?? null, recargar }
}

export function useProfesionales(soloActivos = true) {
  const { datos, loading, error, recargar } = useConsulta(
    () => profesionalesService.listar(soloActivos),
    `profesionales-${soloActivos}`,
  )
  return { profesionales: datos ?? [], loading, error: error?.message ?? null, recargar }
}
