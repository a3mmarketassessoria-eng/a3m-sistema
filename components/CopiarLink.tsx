'use client'
import { useState } from 'react'

export default function CopiarLink({ link, rotulo = 'Copiar link da cliente' }: { link: string; rotulo?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        // Link relativo (/c/...) vira o endereço completo do site em que a pessoa está.
        const texto = link.startsWith('/c/') ? window.location.origin + link : link
        try { await navigator.clipboard.writeText(texto); setOk(true); setTimeout(() => setOk(false), 2000) } catch { window.prompt('Copie o link:', texto) }
      }}
    >
      {ok ? 'Copiado' : rotulo}
    </button>
  )
}
