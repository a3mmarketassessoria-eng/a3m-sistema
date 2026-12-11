import 'server-only'
import { createClient } from '@supabase/supabase-js'

// Chave de serviço: só no servidor, só depois de validar o token do link da cliente.
export function supabaseAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
