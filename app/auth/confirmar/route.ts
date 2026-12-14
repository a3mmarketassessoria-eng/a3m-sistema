import { NextResponse, type NextRequest } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { supabaseServidor } from '@/lib/supabase/server'

// Recebe o link do e-mail (recuperação de senha), cria a sessão e segue para a próxima tela.
export async function GET(request: NextRequest) {
  const url = request.nextUrl
  const code = url.searchParams.get('code')
  const tokenHash = url.searchParams.get('token_hash')
  const tipo = url.searchParams.get('type') as EmailOtpType | null
  const proxima = url.searchParams.get('next')?.startsWith('/') ? url.searchParams.get('next')! : '/redefinir-senha'
  const supabase = await supabaseServidor()
  let erro: unknown = null
  if (code) erro = (await supabase.auth.exchangeCodeForSession(code)).error
  else if (tokenHash && tipo) erro = (await supabase.auth.verifyOtp({ token_hash: tokenHash, type: tipo })).error
  else erro = 'sem código'
  const destino = url.clone()
  destino.search = ''
  destino.pathname = erro ? '/esqueci' : proxima
  if (erro) destino.searchParams.set('expirou', '1')
  return NextResponse.redirect(destino)
}
