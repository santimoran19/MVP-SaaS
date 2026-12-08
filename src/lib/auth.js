import { supabase } from '@/lib/supabase'
import { CREDENCIALES_DEMO, MODO_DEMO } from '@/lib/demo'

// Sesión del panel. En modo demo vive en sessionStorage y alcanza con las credenciales de prueba.

const CLAVE_SESION = 'turnoapp-demo-sesion'
const oyentes = new Set()

function sesionDemo() {
  try {
    return sessionStorage.getItem(CLAVE_SESION) ? { user: { email: CREDENCIALES_DEMO.email } } : null
  } catch {
    return null
  }
}

function avisar(sesion) {
  oyentes.forEach((fn) => fn(sesion))
}

const authDemo = {
  async obtenerSesion() {
    return sesionDemo()
  },
  escucharCambios(fn) {
    oyentes.add(fn)
    return () => oyentes.delete(fn)
  },
  async ingresar(email, password) {
    if (email.trim().toLowerCase() !== CREDENCIALES_DEMO.email || password !== CREDENCIALES_DEMO.password) {
      throw new Error('Credenciales incorrectas')
    }
    sessionStorage.setItem(CLAVE_SESION, '1')
    avisar(sesionDemo())
  },
  async salir() {
    sessionStorage.removeItem(CLAVE_SESION)
    avisar(null)
  },
}

const authSupabase = {
  async obtenerSesion() {
    const { data } = await supabase.auth.getSession()
    return data.session
  },
  escucharCambios(fn) {
    const { data } = supabase.auth.onAuthStateChange((_, sesion) => fn(sesion))
    return () => data.subscription.unsubscribe()
  },
  async ingresar(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error('Credenciales incorrectas')
  },
  async salir() {
    await supabase.auth.signOut()
  },
}

export const auth = MODO_DEMO ? authDemo : authSupabase
