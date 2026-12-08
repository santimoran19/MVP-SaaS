import { supabase } from '@/lib/supabase'
import { MODO_DEMO } from '@/lib/demo'
import { horariosDemo } from './demo/horarios'

export const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

const horariosSupabase = {
  async obtenerTodos() {
    const { data, error } = await supabase
      .from('configuracion_horarios')
      .select('*')
      .order('dia_semana')
    if (error) throw new Error(error.message)
    return data
  },

  async actualizar(id, { hora_inicio, hora_fin, activo }) {
    const { data, error } = await supabase
      .from('configuracion_horarios')
      .update({ hora_inicio, hora_fin, activo })
      .eq('id', id)
      .select()
      .single()
    if (error) throw new Error(error.message)
    return data
  },

  async toggleActivo(id, activo) {
    const { data, error } = await supabase
      .from('configuracion_horarios')
      .update({ activo })
      .eq('id', id)
      .select()
      .single()
    if (error) throw new Error(error.message)
    return data
  },
}

export const horariosService = MODO_DEMO ? horariosDemo : horariosSupabase
