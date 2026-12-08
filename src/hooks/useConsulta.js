import { useCallback, useEffect, useEffectEvent, useState } from 'react'

/**
 * Corre `consulta` cada vez que cambia `clave` (o al llamar a recargar).
 * Con clave null no consulta nada. El "cargando" sale de comparar claves,
 * así el efecto no tiene que tocar el estado antes de que llegue la respuesta.
 */
export function useConsulta(consulta, clave) {
  const [vuelta, setVuelta] = useState(0)
  const [resultado, setResultado] = useState({ id: null, datos: undefined, error: null })
  const id = clave === null ? null : `${clave}#${vuelta}`
  const ejecutar = useEffectEvent(() => consulta())

  useEffect(() => {
    if (id === null) return
    let vigente = true
    ejecutar().then(
      (datos) => vigente && setResultado({ id, datos, error: null }),
      (e) => vigente && setResultado({ id, datos: undefined, error: e }),
    )
    return () => {
      vigente = false
    }
  }, [id])

  const recargar = useCallback(() => setVuelta((n) => n + 1), [])

  return {
    datos: resultado.datos,
    error: resultado.error,
    loading: id !== null && resultado.id !== id,
    recargar,
  }
}
