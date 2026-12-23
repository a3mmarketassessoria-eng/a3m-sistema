'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

// Menu do celular: abre por cima do conteúdo e fecha sozinho ao trocar de página.
export default function MenuMovel({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null)
  const caminho = usePathname()
  useEffect(() => { if (ref.current) ref.current.open = false }, [caminho])
  return (
    <details ref={ref} className="movel-menu">
      <summary aria-label="Abrir menu">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        Menu
      </summary>
      <div className="movel-painel">{children}</div>
    </details>
  )
}
