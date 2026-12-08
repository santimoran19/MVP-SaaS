import { format } from 'date-fns'
import { calcularHorariosLibres, motivoRechazo } from '@/lib/agenda'
import { copia, db, esperar, guardar, hoy, nuevoId } from './datos'

// Misma API que el servicio real. Las reglas de la reserva pública son las de la
// función reservar_turno de la base, así la demo se comporta igual que la app de verdad.

const aTexto = (fecha) => (typeof fecha === 'string' ? fecha : format(fecha, 'yyyy-MM-dd'))
const conSegundos = (hora) => (hora.length === 5 ? hora + ':00' : hora)

function conRelaciones(turno) {
  const { servicios, profesionales } = db()
  const servicio = servicios.find((s) => s.id === turno.servicio_id)
  const profesional = profesionales.find((p) => p.id === turno.profesional_id)
  return {
    ...turno,
    servicios: servicio
      ? { nombre: servicio.nombre, duracion_minutos: servicio.duracion_minutos, precio: servicio.precio }
      : null,
    profesionales: profesional ? { nombre: profesional.nombre } : null,
  }
}

const ordenar = (a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora)

function horariosOcupados(profesionalId, fecha, excluir = null) {
  const { turnos, servicios } = db()
  return turnos
    .filter((t) => t.profesional_id === profesionalId && t.fecha === fecha && t.estado !== 'cancelado' && t.id !== excluir)
    .map((t) => ({
      hora: t.hora,
      duracion_minutos: servicios.find((s) => s.id === t.servicio_id)?.duracion_minutos ?? 30,
    }))
}

function hayTurnoALaMismaHora(profesionalId, fecha, hora, excluir = null) {
  return db().turnos.some(
    (t) =>
      t.profesional_id === profesionalId &&
      t.fecha === fecha &&
      t.hora === conSegundos(hora) &&
      t.estado !== 'cancelado' &&
      t.id !== excluir,
  )
}

function buscar(id) {
  const turno = db().turnos.find((t) => t.id === id)
  if (!turno) throw new Error('No se encontró el turno')
  return turno
}

export const turnosDemo = {
  async obtenerTurnosDia(fecha) {
    await esperar()
    const dia = aTexto(fecha)
    return copia(db().turnos.filter((t) => t.fecha === dia).sort(ordenar).map(conRelaciones))
  },

  async obtenerTurnosSemana(fechaInicio, fechaFin) {
    await esperar()
    const desde = aTexto(fechaInicio)
    const hasta = aTexto(fechaFin)
    return copia(
      db()
        .turnos.filter((t) => t.fecha >= desde && t.fecha <= hasta)
        .sort(ordenar)
        .map(conRelaciones),
    )
  },

  async obtenerHorariosDisponibles(profesionalId, servicioId, fecha, excludeTurnoId = null) {
    await esperar()
    const dia = aTexto(fecha)
    const { servicios, horarios, bloqueos } = db()
    const servicio = servicios.find((s) => s.id === servicioId)
    const horario = horarios.find((h) => h.dia_semana === fecha.getDay() && h.activo)
    if (!servicio || !horario) return []

    return calcularHorariosLibres(
      horario.hora_inicio,
      horario.hora_fin,
      horariosOcupados(profesionalId, dia, excludeTurnoId),
      servicio.duracion_minutos,
      bloqueos.filter((b) => b.profesional_id === profesionalId && b.fecha === dia),
    )
  },

  async reservarTurno({ servicio_id, profesional_id, fecha, hora, nombre, whatsapp, email, notas }) {
    await esperar(400)
    const dia = aTexto(fecha)
    const { servicios, profesionales, horarios, bloqueos, turnos } = db()
    const servicio = servicios.find((s) => s.id === servicio_id && s.activo)
    if (!servicio) throw new Error('Servicio no disponible')
    if (!profesionales.some((p) => p.id === profesional_id && p.activo)) {
      throw new Error('Profesional no disponible')
    }

    const motivo = motivoRechazo({
      fecha: dia,
      hora,
      duracion: servicio.duracion_minutos,
      horario: horarios.find((h) => h.dia_semana === new Date(dia + 'T00:00:00').getDay()),
      ocupados: horariosOcupados(profesional_id, dia),
      bloqueos: bloqueos.filter((b) => b.profesional_id === profesional_id && b.fecha === dia),
      ahora: hoy(),
    })
    if (motivo) throw new Error(motivo)

    const turno = {
      id: nuevoId(),
      servicio_id,
      profesional_id,
      fecha: dia,
      hora: conSegundos(hora),
      nombre: nombre.trim(),
      whatsapp,
      email,
      notas: notas?.trim() || null,
      estado: 'pendiente',
      created_at: new Date().toISOString(),
    }
    turnos.push(turno)
    guardar()
    return { id: turno.id }
  },

  async crearTurno(turnoData) {
    await esperar()
    const dia = aTexto(turnoData.fecha)
    if (hayTurnoALaMismaHora(turnoData.profesional_id, dia, turnoData.hora)) {
      throw new Error('Conflicto de horario: el slot ya no está disponible')
    }
    const turno = {
      id: nuevoId(),
      email: null,
      ...turnoData,
      fecha: dia,
      hora: conSegundos(turnoData.hora),
      estado: 'pendiente',
      created_at: new Date().toISOString(),
    }
    db().turnos.push(turno)
    guardar()
    return copia(turno)
  },

  async moverTurno(turnoId, { profesional_id, fecha, hora }) {
    await esperar()
    const dia = aTexto(fecha)
    if (hayTurnoALaMismaHora(profesional_id, dia, hora, turnoId)) {
      throw new Error('Ese horario ya está ocupado por otro turno')
    }
    const turno = Object.assign(buscar(turnoId), { profesional_id, fecha: dia, hora: conSegundos(hora) })
    guardar()
    return copia(turno)
  },

  async actualizarEstado(turnoId, estado) {
    await esperar()
    const turno = Object.assign(buscar(turnoId), { estado })
    guardar()
    return copia(turno)
  },

  async cancelarTurno(turnoId) {
    return this.actualizarEstado(turnoId, 'cancelado')
  },

  async eliminarTurno(turnoId) {
    await esperar()
    const base = db()
    base.turnos = base.turnos.filter((t) => t.id !== turnoId)
    guardar()
  },
}
