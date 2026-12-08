import { format } from 'date-fns'
import { copia, db, esperar, guardar, nuevoId } from './datos'

const conSegundos = (hora) => (hora.length === 5 ? hora + ':00' : hora)
const porHora = (a, b) => a.hora_inicio.localeCompare(b.hora_inicio)

export const bloqueosDemo = {
  async listarPorProfesionalYFecha(profesionalId, fecha) {
    await esperar()
    const dia = format(fecha, 'yyyy-MM-dd')
    return copia(db().bloqueos.filter((b) => b.profesional_id === profesionalId && b.fecha === dia).sort(porHora))
  },

  async listarPorFecha(fecha) {
    await esperar()
    const dia = format(fecha, 'yyyy-MM-dd')
    const { bloqueos, profesionales } = db()
    return copia(
      bloqueos
        .filter((b) => b.fecha === dia)
        .sort(porHora)
        .map((b) => ({
          ...b,
          profesionales: { nombre: profesionales.find((p) => p.id === b.profesional_id)?.nombre ?? '' },
        })),
    )
  },

  async crear(bloqueo) {
    await esperar()
    const fila = {
      id: nuevoId(),
      motivo: '',
      ...bloqueo,
      hora_inicio: conSegundos(bloqueo.hora_inicio),
      hora_fin: conSegundos(bloqueo.hora_fin),
      created_at: new Date().toISOString(),
    }
    db().bloqueos.push(fila)
    guardar()
    return copia(fila)
  },

  async eliminar(id) {
    await esperar()
    const base = db()
    base.bloqueos = base.bloqueos.filter((b) => b.id !== id)
    guardar()
  },
}
