'use client'
import { useState } from 'react'
import Link from 'next/link'
import { supabaseNavegador } from '@/lib/supabase/browser'

export default function Esqueci() {
  const [email, setEmail] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const expirou = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('expirou')

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setErro('')
    const { error } = await supabaseNavegador().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/confirmar?next=/redefinir-senha`,
    })
    setEnviando(false)
    if (error) return setErro('Não consegui enviar agora. Espere um minuto e tente de novo.')
    setEnviado(true)
  }

  return (
    <main className="login">
      <form onSubmit={enviar} className="login-card">
        <span className="marca">A³M Market</span>
        <h1>Esqueci minha senha</h1>
        {expirou && <p className="erro">O link expirou ou já foi usado. Peça um novo abaixo.</p>}
        {enviado ? (
          <p>Pronto. Se esse e-mail tiver acesso, chega em instantes um link para criar uma senha nova. Abra no mesmo navegador.</p>
        ) : (
          <>
            <p className="login-dica">Coloque seu e-mail e enviamos um link para você criar uma senha nova.</p>
            <label>
              E-mail
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            {erro && <p className="erro">{erro}</p>}
            <button className="btn btn-escuro" disabled={enviando}>{enviando ? 'Enviando...' : 'Enviar link'}</button>
          </>
        )}
        <Link href="/login" className="link-discreto">Voltar para o login</Link>
      </form>
    </main>
  )
}
