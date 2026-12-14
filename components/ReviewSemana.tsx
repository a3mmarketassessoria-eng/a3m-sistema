'use client'
import { useState } from 'react'

// O rascunho é refeito no servidor a cada status clicado. A chave faz o campo
// trocar de texto junto, e "Copiar" pega o que está escrito na hora.
export default function ReviewSemana({ rascunho, nomeCampo = 'mensagem' }: { rascunho: string; nomeCampo?: string }) {
  const [copiado, setCopiado] = useState(false)
  const [texto, setTexto] = useState(rascunho)
  const [base, setBase] = useState(rascunho)
  if (base !== rascunho) { setBase(rascunho); setTexto(rascunho) }
  return (
    <>
      <textarea name={nomeCampo} rows={14} value={texto} onChange={(e) => setTexto(e.target.value)} />
      <button
        type="button"
        className="btn"
        onClick={async () => {
          try { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch { window.prompt('Copie a mensagem:', texto) }
        }}
      >
        {copiado ? 'Copiado' : 'Copiar mensagem'}
      </button>
    </>
  )
}
