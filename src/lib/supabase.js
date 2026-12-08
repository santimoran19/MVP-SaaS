import { createClient } from '@supabase/supabase-js'
import { MODO_DEMO } from '@/lib/demo'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!MODO_DEMO && (!supabaseUrl || !supabaseAnonKey)) {
  console.warn('Supabase credentials not found. Check your .env file.')
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
)
