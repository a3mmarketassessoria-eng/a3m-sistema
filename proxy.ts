import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Renova a sessão da equipe e protege /app. O link da cliente (/c/...) não passa por aqui.
export async function proxy(request: NextRequest) {
  const faltando = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'].filter((k) => !process.env[k])
  if (faltando.length) {
    return new NextResponse(
      `Configuração pendente na Vercel: cadastre ${faltando.join(', ')} em Settings > Environment Variables e faça Redeploy.`,
      { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } },
    )
  }
  let resposta = NextResponse.next({ request })
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value))
        resposta = NextResponse.next({ request })
        lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options))
      },
    },
  })
  const { data } = await supabase.auth.getUser()
  if (!data.user && request.nextUrl.pathname.startsWith('/app')) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }
  return resposta
}

export const config = { matcher: ['/app/:path*', '/login'] }
