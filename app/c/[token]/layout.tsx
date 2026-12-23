import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { clientePorToken } from '@/lib/cliente'

export const dynamic = 'force-dynamic'
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params
  const cliente = await clientePorToken(token)
  return {
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
    // Atalho no celular abre direto na visão da cliente, não no login da equipe.
    manifest: `/c/${token}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: cliente?.nome ?? 'A3M', statusBarStyle: 'black-translucent' },
  }
}

export default async function LayoutCliente({ children, params }: { children: React.ReactNode; params: Promise<{ token: string }> }) {
  const { token } = await params
  const cliente = await clientePorToken(token)
  if (!cliente) notFound()
  const tema = { '--c-fundo': cliente.cor_fundo, '--c-texto': cliente.cor_texto, '--c-destaque': cliente.cor_destaque } as React.CSSProperties
  return <div className="cliente" style={tema}>{children}</div>
}
