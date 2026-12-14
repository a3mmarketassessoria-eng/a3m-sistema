'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabaseNavegador } from '@/lib/supabase/browser'

export default function Login() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [entrando, setEntrando] = useState(false)

  // Se o link do e-mail de recuperação cair aqui, segue para criar a senha nova.
  useEffect(() => {
    const { hash, search } = window.location
    const code = new URLSearchParams(search).get('code')
    if (code) window.location.replace(`/auth/confirmar?code=${encodeURIComponent(code)}&next=/redefinir-senha`)
    else if (hash.includes('type=recovery')) window.location.replace(`/redefinir-senha${hash}`)
  }, [])

  async function entrar(e: React.FormEvent) {
    e.preventDefault()
    setEntrando(true)
    setErro('')
    const { error } = await supabaseNavegador().auth.signInWithPassword({ email, password: senha })
    setEntrando(false)
    if (error) return setErro('E-mail ou senha não conferem.')
    router.replace('/app')
    router.refresh()
  }

  return (
    <main className="login">
      <form onSubmit={entrar} className="login-card">
        <span className="marca">A³M Market</span>
        <h1>Entrar</h1>
        <label>
          E-mail
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label>
          Senha
          <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required autoComplete="current-password" />
        </label>
        {erro && <p className="erro">{erro}</p>}
        <button className="btn btn-escuro" disabled={entrando}>{entrando ? 'Entrando...' : 'Entrar'}</button>
        <Link href="/esqueci" className="link-discreto">Esqueci minha senha</Link>
      </form>
    </main>
  )
}
