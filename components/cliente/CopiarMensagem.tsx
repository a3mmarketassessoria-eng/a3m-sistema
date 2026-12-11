'use client'
import { useState } from 'react'

export default function CopiarMensagem({ texto }: { texto: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      type="button"
      className="c-btn c-btn-escuro"
      onClick={async () => {
        try { await navigator.clipboard.writeText(texto); setOk(true) } catch { setOk(false) }
      }}
    >
      {ok ? 'Copiada' : 'Copiar mensagem'}
    </button>
  )
}
