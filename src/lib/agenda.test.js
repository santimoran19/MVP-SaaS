import { describe, expect, it } from 'vitest'
import { aHora, aMinutos, calcularHorariosLibres, motivoRechazo, seSuperponen } from './agenda'

describe('conversión de horas', () => {
  it('pasa de HH:MM y HH:MM:SS a minutos y vuelve', () => {
    expect(aMinutos('09:30')).toBe(570)
    expect(aMinutos('18:00:00')).toBe(1080)
    expect(aHora(570)).toBe('09:30')
    expect(aHora(65)).toBe('01:05')
  })
})

describe('seSuperponen', () => {
  it('detecta rangos que se pisan', () => {
    expect(seSuperponen(600, 660, 630, 690)).toBe(true)
    expect(seSuperponen(600, 660, 540, 1000)).toBe(true)
  })

  it('no cuenta como superposición un turno que empieza justo cuando termina el otro', () => {
    expect(seSuperponen(600, 660, 660, 720)).toBe(false)
  })
})

describe('calcularHorariosLibres', () => {
  it('arma los turnos del día en pasos del largo del servicio', () => {
    expect(calcularHorariosLibres('09:00', '11:00', [], 30)).toEqual(['09:00', '09:30', '10:00', '10:30'])
  })

  it('no ofrece un turno que no entra antes del cierre', () => {
    expect(calcularHorariosLibres('09:00', '10:30', [], 60)).toEqual(['09:00'])
  })

  it('saca los horarios que se pisan con turnos tomados según su duración', () => {
    const ocupados = [{ hora: '09:30:00', duracion_minutos: 60 }]
    expect(calcularHorariosLibres('09:00', '12:00', ocupados, 30)).toEqual(['09:00', '10:30', '11:00', '11:30'])
  })

  it('saca los horarios bloqueados', () => {
    const bloqueos = [{ hora_inicio: '10:00:00', hora_fin: '11:00:00' }]
    expect(calcularHorariosLibres('09:00', '12:00', [], 60, bloqueos)).toEqual(['09:00', '11:00'])
  })

  it('usa 30 minutos si un turno ocupado no trae duración', () => {
    expect(calcularHorariosLibres('09:00', '10:00', [{ hora: '09:00' }], 30)).toEqual(['09:30'])
  })
})

describe('motivoRechazo', () => {
  const horario = { hora_inicio: '09:00:00', hora_fin: '18:00:00', activo: true }
  const base = {
    fecha: '2026-12-10',
    hora: '10:00',
    duracion: 60,
    horario,
    ocupados: [],
    bloqueos: [],
    ahora: { fecha: '2026-12-08', hora: '12:00' },
  }

  it('acepta una reserva válida', () => {
    expect(motivoRechazo(base)).toBeNull()
  })

  it('rechaza fechas y horas pasadas', () => {
    expect(motivoRechazo({ ...base, fecha: '2026-12-07' })).toMatch(/pasado/)
    expect(motivoRechazo({ ...base, fecha: '2026-12-08', hora: '11:00' })).toMatch(/pasado/)
    expect(motivoRechazo({ ...base, fecha: '2026-12-08', hora: '15:00' })).toBeNull()
  })

  it('rechaza días cerrados y turnos que se salen del horario', () => {
    expect(motivoRechazo({ ...base, horario: { ...horario, activo: false } })).toMatch(/horario de atención/)
    expect(motivoRechazo({ ...base, horario: undefined })).toMatch(/horario de atención/)
    expect(motivoRechazo({ ...base, hora: '08:30' })).toMatch(/horario de atención/)
    expect(motivoRechazo({ ...base, hora: '17:30' })).toMatch(/horario de atención/)
  })

  it('rechaza turnos que se pisan con un bloqueo o con otro turno', () => {
    expect(motivoRechazo({ ...base, bloqueos: [{ hora_inicio: '10:30', hora_fin: '12:00' }] })).toMatch(/no atiende/)
    expect(motivoRechazo({ ...base, ocupados: [{ hora: '09:30:00', duracion_minutos: 45 }] })).toMatch(/Conflicto/)
    expect(motivoRechazo({ ...base, ocupados: [{ hora: '11:00:00', duracion_minutos: 30 }] })).toBeNull()
  })
})
