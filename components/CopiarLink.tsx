'use client'
import { useState } from 'react'

export default function CopiarLink({ link, rotulo = 'Copiar link da cliente' }: { link: string; rotulo?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        try { await navigator.clipboard.writeText(link); setOk(true); setTimeout(() => setOk(false), 2000) } catch { window.prompt('Copie o link:', link) }
      }}
    >
      {ok ? 'Copiado' : rotulo}
    </button>
  )
}
