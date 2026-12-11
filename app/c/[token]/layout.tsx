import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { clientePorToken } from '@/lib/cliente'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' }

export default async function LayoutCliente({ children, params }: { children: React.ReactNode; params: Promise<{ token: string }> }) {
  const { token } = await params
  const cliente = await clientePorToken(token)
  if (!cliente) notFound()
  const tema = { '--c-fundo': cliente.cor_fundo, '--c-texto': cliente.cor_texto, '--c-destaque': cliente.cor_destaque } as React.CSSProperties
  return <div className="cliente" style={tema}>{children}</div>
}
