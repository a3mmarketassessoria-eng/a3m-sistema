import { clientePorToken } from '@/lib/cliente'

export const dynamic = 'force-dynamic'

// App (PWA) próprio de cada cliente: o atalho abre direto no link dela, sem login.
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const cliente = await clientePorToken(token)
  if (!cliente) return new Response('Não encontrado', { status: 404 })
  const base = `/c/${token}`
  const manifesto = {
    id: base,
    name: `${cliente.nome} · A3M`,
    short_name: cliente.nome.length > 12 ? 'A3M' : cliente.nome,
    description: `Acompanhamento de conteúdo de ${cliente.nome} com a A3M Market`,
    start_url: base,
    scope: base,
    display: 'standalone',
    background_color: '#0F2519',
    theme_color: '#0F2519',
    lang: 'pt-BR',
    icons: [
      { src: '/icones/icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icones/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icones/icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
  return new Response(JSON.stringify(manifesto), {
    headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  })
}
