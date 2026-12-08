import { copia, db, esperar, guardar, nuevoId } from './datos'

function crud(tabla) {
  const buscar = (id) => {
    const fila = db()[tabla].find((f) => f.id === id)
    if (!fila) throw new Error('No se encontró el registro')
    return fila
  }

  return {
    async listar(soloActivos = true) {
      await esperar()
      return copia(
        db()[tabla]
          .filter((f) => !soloActivos || f.activo)
          .sort((a, b) => a.nombre.localeCompare(b.nombre)),
      )
    },

    async crear(datos) {
      await esperar()
      const fila = { id: nuevoId(), activo: true, created_at: new Date().toISOString(), ...datos }
      db()[tabla].push(fila)
      guardar()
      return copia(fila)
    },

    async actualizar(id, datos) {
      await esperar()
      const fila = Object.assign(buscar(id), datos)
      guardar()
      return copia(fila)
    },

    async desactivar(id) {
      return this.actualizar(id, { activo: false })
    },

    async activar(id) {
      return this.actualizar(id, { activo: true })
    },
  }
}

export const serviciosDemo = crud('servicios')
export const profesionalesDemo = crud('profesionales')
