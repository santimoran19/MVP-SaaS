// Cálculos de agenda sin dependencias: los usa la reserva, el modo demo y los tests.

export function aMinutos(hora) {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m
}

export function aHora(minutos) {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function seSuperponen(inicioA, finA, inicioB, finB) {
  return inicioA < finB && finA > inicioB
}

/**
 * Horarios libres de un día, en pasos del largo del servicio.
 * ocupados: [{ hora, duracion_minutos }]   bloqueos: [{ hora_inicio, hora_fin }]
 */
export function calcularHorariosLibres(horaInicio, horaFin, ocupados, duracionMinutos, bloqueos = []) {
  const slots = []
  const fin = aMinutos(horaFin)

  for (let inicio = aMinutos(horaInicio); inicio + duracionMinutos <= fin; inicio += duracionMinutos) {
    const finSlot = inicio + duracionMinutos

    const ocupado = ocupados.some((t) => {
      const desde = aMinutos(t.hora)
      return seSuperponen(inicio, finSlot, desde, desde + (t.duracion_minutos || 30))
    })
    const bloqueado = bloqueos.some((b) =>
      seSuperponen(inicio, finSlot, aMinutos(b.hora_inicio), aMinutos(b.hora_fin))
    )

    if (!ocupado && !bloqueado) slots.push(aHora(inicio))
  }

  return slots
}

/**
 * Las mismas reglas que la función reservar_turno de la base. Devuelve el motivo
 * del rechazo o null si la reserva es válida.
 */
export function motivoRechazo({ fecha, hora, duracion, horario, ocupados, bloqueos, ahora }) {
  const hoy = ahora.fecha
  if (fecha < hoy || (fecha === hoy && aMinutos(hora) <= aMinutos(ahora.hora))) {
    return 'No se puede reservar en un horario pasado'
  }
  if (!horario || !horario.activo) return 'Fuera del horario de atención'

  const inicio = aMinutos(hora)
  const fin = inicio + duracion
  if (inicio < aMinutos(horario.hora_inicio) || fin > aMinutos(horario.hora_fin)) {
    return 'Fuera del horario de atención'
  }
  if (bloqueos.some((b) => seSuperponen(inicio, fin, aMinutos(b.hora_inicio), aMinutos(b.hora_fin)))) {
    return 'Conflicto de horario: el profesional no atiende en ese horario'
  }
  if (ocupados.some((t) => seSuperponen(inicio, fin, aMinutos(t.hora), aMinutos(t.hora) + t.duracion_minutos))) {
    return 'Conflicto de horario: el slot ya no está disponible'
  }
  return null
}
