import { Info, RotateCcw } from 'lucide-react'
import { MODO_DEMO } from '@/lib/demo'
import { reiniciarDemo } from '@/services/demo/datos'

// Franja que avisa que la app está en modo demo. En el panel suma un botón para volver a los datos de ejemplo.
export function AvisoDemo({ conReinicio = false }) {
  if (!MODO_DEMO) return null

  const reiniciar = () => {
    reiniciarDemo()
    window.location.reload()
  }

  return (
    <div className="flex items-center justify-center gap-2 bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900">
      <Info className="h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
      <p>
        <strong>Demo:</strong> los turnos son de ejemplo y lo que cargues queda solo en este navegador.
      </p>
      {conReinicio && (
        <button
          type="button"
          onClick={reiniciar}
          className="ml-1 inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-amber-600"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Reiniciar
        </button>
      )}
    </div>
  )
}
