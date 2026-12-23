'use client'
import { useState } from 'react'

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://a3m-sistema.vercel.app'

export default function CopiarLink({ link, rotulo = 'Copiar link da cliente' }: { link: string; rotulo?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        // Link relativo (/c/...) vira o endereço público de produção. Os outros endereços da Vercel
        // (com o nome da equipe ou de uma versão) pedem login da Vercel, e a cliente cai em "solicitar acesso".
        const texto = link.startsWith('/c/') ? SITE + link : link
        try { await navigator.clipboard.writeText(texto); setOk(true); setTimeout(() => setOk(false), 2000) } catch { window.prompt('Copie o link:', texto) }
      }}
    >
      {ok ? 'Copiado' : rotulo}
    </button>
  )
}
