'use client'
import { useState } from 'react'

export default function CopiarMensagem({ texto, rotulo = 'Copiar mensagem', copiado = 'Copiada', classe = 'c-btn c-btn-escuro' }: {
  texto: string; rotulo?: string; copiado?: string; classe?: string
}) {
  const [ok, setOk] = useState(false)
  return (
    <button
      type="button"
      className={classe}
      onClick={async () => {
        try { await navigator.clipboard.writeText(texto); setOk(true) } catch { setOk(false) }
      }}
    >
      {ok ? copiado : rotulo}
    </button>
  )
}
