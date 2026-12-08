import { copia, db, esperar, guardar } from './datos'

const conSegundos = (hora) => (hora.length === 5 ? hora + ':00' : hora)

export const horariosDemo = {
  async obtenerTodos() {
    await esperar()
    return copia([...db().horarios].sort((a, b) => a.dia_semana - b.dia_semana))
  },

  async actualizar(id, { hora_inicio, hora_fin, activo }) {
    await esperar()
    const horario = db().horarios.find((h) => h.id === id)
    if (!horario) throw new Error('No se encontró el horario')
    Object.assign(horario, { hora_inicio: conSegundos(hora_inicio), hora_fin: conSegundos(hora_fin), activo })
    guardar()
    return copia(horario)
  },

  async toggleActivo(id, activo) {
    await esperar()
    const horario = db().horarios.find((h) => h.id === id)
    if (!horario) throw new Error('No se encontró el horario')
    horario.activo = activo
    guardar()
    return copia(horario)
  },
}
