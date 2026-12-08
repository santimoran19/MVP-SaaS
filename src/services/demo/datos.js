import { addDays, format } from 'date-fns'
import { calcularHorariosLibres } from '@/lib/agenda'
import { fechaHoyBA, horaAhoraBA } from '@/lib/fechas'

// Base de datos de la demo: vive en el localStorage del navegador y se arma de nuevo
// cada día, con turnos alrededor de la fecha de hoy para que el panel siempre tenga movimiento.

const CLAVE = 'turnoapp-demo'
const VERSION = 1

let memoria = null

export function hoy() {
  return { fecha: fechaHoyBA(), hora: horaAhoraBA() }
}

export function nuevoId() {
  return crypto.randomUUID()
}

export function esperar(ms = 180) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function copia(valor) {
  return structuredClone(valor)
}

export function db() {
  if (memoria && memoria.creada === hoy().fecha) return memoria

  try {
    const guardada = JSON.parse(localStorage.getItem(CLAVE))
    if (guardada?.version === VERSION && guardada.creada === hoy().fecha) {
      memoria = guardada
      return memoria
    }
  } catch {
    // localStorage no disponible o con datos rotos: se arma una base nueva
  }

  memoria = crearBase()
  guardar()
  return memoria
}

export function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(memoria))
  } catch {
    // sin localStorage la demo sigue funcionando en memoria
  }
}

export function reiniciarDemo() {
  memoria = crearBase()
  guardar()
}

// Números pseudoaleatorios con semilla fija: la demo de un mismo día siempre arranca igual.
function generador(semilla) {
  let estado = semilla
  return () => {
    estado = (estado * 1664525 + 1013904223) % 4294967296
    return estado / 4294967296
  }
}

const CLIENTES = [
  ['Valentina Ríos', '3514567890'],
  ['Tomás Aguirre', '3515123456'],
  ['Camila Herrera', '3516234567'],
  ['Joaquín Molina', '3517345678'],
  ['Florencia Paz', '3518456789'],
  ['Mateo Sosa', '3519567890'],
  ['Agustina Luna', '3514678901'],
  ['Nicolás Vera', '3515789012'],
  ['Sofía Castro', '3516890123'],
  ['Bruno Díaz', '3517901234'],
  ['Lucía Romero', '3518012345'],
  ['Franco Medina', '3519123456'],
]

function crearBase() {
  const fechaHoy = hoy().fecha
  const azar = generador(Number(fechaHoy.replaceAll('-', '')))
  const elegir = (lista) => lista[Math.floor(azar() * lista.length)]

  const servicios = [
    { nombre: 'Corte de pelo', descripcion: 'Lavado, corte y peinado', duracion_minutos: 30, precio: 12000 },
    { nombre: 'Corte y barba', descripcion: 'Corte completo y perfilado de barba', duracion_minutos: 60, precio: 18000 },
    { nombre: 'Barba', descripcion: 'Perfilado con navaja y toalla caliente', duracion_minutos: 30, precio: 8000 },
    { nombre: 'Color', descripcion: 'Coloración completa', duracion_minutos: 90, precio: 28000 },
  ].map((s) => ({ id: nuevoId(), activo: true, ...s }))

  const profesionales = [
    { nombre: 'Lucas Ferreyra', especialidad: 'Barbero' },
    { nombre: 'Martina Gómez', especialidad: 'Colorista' },
    { nombre: 'Diego Paz', especialidad: 'Barbero' },
  ].map((p) => ({ id: nuevoId(), activo: true, ...p }))

  const horarios = [0, 1, 2, 3, 4, 5, 6].map((dia) => ({
    id: nuevoId(),
    dia_semana: dia,
    hora_inicio: '09:00:00',
    hora_fin: dia === 6 ? '14:00:00' : '19:00:00',
    activo: dia !== 0,
  }))

  const base = new Date(fechaHoy + 'T00:00:00')
  const bloqueos = [
    {
      id: nuevoId(),
      profesional_id: profesionales[2].id,
      fecha: format(addDays(base, 2), 'yyyy-MM-dd'),
      hora_inicio: '14:00:00',
      hora_fin: '19:00:00',
      motivo: 'Capacitación',
    },
  ]

  const turnos = []
  for (let d = -3; d <= 10; d++) {
    const dia = addDays(base, d)
    const fecha = format(dia, 'yyyy-MM-dd')
    const horario = horarios.find((h) => h.dia_semana === dia.getDay())
    if (!horario.activo) continue

    for (const profesional of profesionales) {
      const cantidad = 2 + Math.floor(azar() * 4)
      for (let i = 0; i < cantidad; i++) {
        const servicio = profesional.especialidad === 'Colorista' && azar() < 0.6 ? servicios[3] : elegir(servicios.slice(0, 3))
        const ocupados = turnos
          .filter((t) => t.fecha === fecha && t.profesional_id === profesional.id && t.estado !== 'cancelado')
          .map((t) => ({ hora: t.hora, duracion_minutos: servicios.find((s) => s.id === t.servicio_id).duracion_minutos }))
        const bloqueosDia = bloqueos.filter((b) => b.fecha === fecha && b.profesional_id === profesional.id)
        const libres = calcularHorariosLibres(horario.hora_inicio, horario.hora_fin, ocupados, servicio.duracion_minutos, bloqueosDia)
        if (libres.length === 0) break

        const disponibles = CLIENTES.filter(([n]) => !turnos.some((t) => t.fecha === fecha && t.nombre === n))
        const [nombre, whatsapp] = elegir(disponibles.length ? disponibles : CLIENTES)
        const estado =
          d < 0
            ? azar() < 0.85 ? 'completado' : 'cancelado'
            : azar() < 0.55 ? 'confirmado' : 'pendiente'

        turnos.push({
          id: nuevoId(),
          profesional_id: profesional.id,
          servicio_id: servicio.id,
          nombre,
          whatsapp,
          email: nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(' ', '.') + '@mail.com',
          notas: null,
          fecha,
          hora: elegir(libres) + ':00',
          estado,
          created_at: new Date().toISOString(),
        })
      }
    }
  }

  return { version: VERSION, creada: fechaHoy, servicios, profesionales, horarios, bloqueos, turnos }
}
