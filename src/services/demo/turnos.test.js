import { addDays, format } from 'date-fns'
import { beforeEach, describe, expect, it } from 'vitest'
import { fechaHoyBA } from '@/lib/fechas'
import { db, reiniciarDemo } from './datos'
import { turnosDemo } from './turnos'

// Próximo día hábil (lunes a viernes) a partir de mañana, para no depender del día en que corren los tests.
function proximoDiaHabil() {
  let dia = addDays(new Date(fechaHoyBA() + 'T00:00:00'), 1)
  while (dia.getDay() === 0 || dia.getDay() === 6) dia = addDays(dia, 1)
  return dia
}

describe('demo: reserva pública', () => {
  let servicio, profesional, dia

  beforeEach(() => {
    localStorage.clear()
    reiniciarDemo()
    const base = db()
    servicio = base.servicios.find((s) => s.duracion_minutos === 60)
    profesional = base.profesionales[0]
    dia = proximoDiaHabil()
    // Día limpio para el profesional elegido
    base.turnos = base.turnos.filter((t) => !(t.profesional_id === profesional.id && t.fecha === format(dia, 'yyyy-MM-dd')))
    base.bloqueos = base.bloqueos.filter((b) => b.profesional_id !== profesional.id)
  })

  const reservar = (hora, extra = {}) =>
    turnosDemo.reservarTurno({
      servicio_id: servicio.id,
      profesional_id: profesional.id,
      fecha: dia,
      hora,
      nombre: 'Cliente Prueba',
      whatsapp: '3511234567',
      email: 'cliente@prueba.com',
      ...extra,
    })

  it('ofrece todos los horarios de un día libre', async () => {
    const slots = await turnosDemo.obtenerHorariosDisponibles(profesional.id, servicio.id, dia)
    expect(slots[0]).toBe('09:00')
    expect(slots).toContain('18:00')
    expect(slots).not.toContain('18:30')
  })

  it('reserva un turno y lo deja pendiente', async () => {
    const { id } = await reservar('10:00')
    const turno = db().turnos.find((t) => t.id === id)
    expect(turno).toMatchObject({ hora: '10:00:00', estado: 'pendiente', nombre: 'Cliente Prueba' })
  })

  it('no deja reservar un horario que se pisa con otro turno', async () => {
    await reservar('10:00')
    await expect(reservar('10:30')).rejects.toThrow(/Conflicto/)
    const slots = await turnosDemo.obtenerHorariosDisponibles(profesional.id, servicio.id, dia)
    expect(slots).not.toContain('10:00')
    expect(slots).toContain('11:00')
  })

  it('un turno cancelado libera el horario', async () => {
    const { id } = await reservar('10:00')
    await turnosDemo.cancelarTurno(id)
    await expect(reservar('10:00')).resolves.toHaveProperty('id')
  })

  it('respeta los bloqueos del profesional', async () => {
    db().bloqueos.push({
      id: 'b1',
      profesional_id: profesional.id,
      fecha: format(dia, 'yyyy-MM-dd'),
      hora_inicio: '14:00:00',
      hora_fin: '16:00:00',
      motivo: '',
    })
    await expect(reservar('15:00')).rejects.toThrow(/no atiende/)
    const slots = await turnosDemo.obtenerHorariosDisponibles(profesional.id, servicio.id, dia)
    expect(slots).not.toContain('14:00')
    expect(slots).not.toContain('15:00')
  })

  it('rechaza servicios desactivados', async () => {
    servicio.activo = false
    await expect(reservar('10:00')).rejects.toThrow(/Servicio no disponible/)
  })

  it('devuelve los turnos con el servicio y el profesional para el panel', async () => {
    await reservar('10:00')
    const turnos = await turnosDemo.obtenerTurnosDia(dia)
    const mio = turnos.find((t) => t.profesional_id === profesional.id)
    expect(mio.servicios).toEqual({ nombre: servicio.nombre, duracion_minutos: 60, precio: servicio.precio })
    expect(mio.profesionales).toEqual({ nombre: profesional.nombre })
  })
})

describe('demo: datos de ejemplo', () => {
  it('genera turnos sin superposiciones para cada profesional', () => {
    localStorage.clear()
    reiniciarDemo()
    const { turnos, servicios } = db()
    expect(turnos.length).toBeGreaterThan(20)

    const activos = turnos.filter((t) => t.estado !== 'cancelado')
    for (const a of activos) {
      const durA = servicios.find((s) => s.id === a.servicio_id).duracion_minutos
      const iniA = Number(a.hora.slice(0, 2)) * 60 + Number(a.hora.slice(3, 5))
      for (const b of activos) {
        if (a === b || a.profesional_id !== b.profesional_id || a.fecha !== b.fecha) continue
        const durB = servicios.find((s) => s.id === b.servicio_id).duracion_minutos
        const iniB = Number(b.hora.slice(0, 2)) * 60 + Number(b.hora.slice(3, 5))
        expect(iniA < iniB + durB && iniA + durA > iniB).toBe(false)
      }
    }
  })
})
