import { describe, expect, it } from 'vitest'
import { bloqueoSchema, bookingClienteSchema, servicioSchema } from './validations'

const cliente = { nombre: 'Juan Pérez', whatsapp: '+54 9 351 123-4567', email: 'juan@mail.com', notas: '' }

describe('bookingClienteSchema', () => {
  it('acepta los formatos de celular argentino más comunes', () => {
    for (const whatsapp of ['+54 9 351 123-4567', '+54 9 11 1234-5678', '011 15 1234-5678', '0351 15 123-4567', '351 15 123-4567', '3511234567', '549 11 12345678']) {
      expect(bookingClienteSchema.safeParse({ ...cliente, whatsapp }).success, whatsapp).toBe(true)
    }
  })

  it('rechaza teléfonos incompletos y nombres con números', () => {
    expect(bookingClienteSchema.safeParse({ ...cliente, whatsapp: '351 123' }).success).toBe(false)
    expect(bookingClienteSchema.safeParse({ ...cliente, nombre: 'Juan 2' }).success).toBe(false)
    expect(bookingClienteSchema.safeParse({ ...cliente, email: 'juan@' }).success).toBe(false)
  })
})

describe('servicioSchema', () => {
  it('pide al menos 15 minutos, igual que la base', () => {
    const servicio = { nombre: 'Corte', duracion_minutos: 15, precio: 1000 }
    expect(servicioSchema.safeParse(servicio).success).toBe(true)
    expect(servicioSchema.safeParse({ ...servicio, duracion_minutos: 10 }).success).toBe(false)
  })
})

describe('bloqueoSchema', () => {
  it('exige que el fin sea después del inicio', () => {
    const bloqueo = {
      profesional_id: '0b1f6c3e-8a4d-4f2b-9c1e-2d3f4a5b6c7d',
      fecha: '2026-12-10',
      hora_inicio: '14:00',
      hora_fin: '13:00',
    }
    expect(bloqueoSchema.safeParse(bloqueo).success).toBe(false)
    expect(bloqueoSchema.safeParse({ ...bloqueo, hora_fin: '16:00' }).success).toBe(true)
  })
})
