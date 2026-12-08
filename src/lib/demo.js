// La app corre en modo demo cuando no hay proyecto de Supabase configurado
// o cuando se pide a propósito con VITE_DEMO=true (así está publicada la demo del portfolio).
export const MODO_DEMO =
  import.meta.env.VITE_DEMO === 'true' || !import.meta.env.VITE_SUPABASE_URL

export const CREDENCIALES_DEMO = {
  email: 'demo@turnoapp.com',
  password: 'demo1234',
}
