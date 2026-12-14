'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabaseNavegador } from '@/lib/supabase/browser'

// Serve para quem veio do link do e-mail e para quem está logado e quer trocar a senha.
export default function RedefinirSenha() {
  const router = useRouter()
  const [pronto, setPronto] = useState(false)
  const [logado, setLogado] = useState(false)
  const [senha, setSenha] = useState('')
  const [repetir, setRepetir] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    const supabase = supabaseNavegador()
    // Links antigos trazem a sessão no endereço (#access_token=...); o cliente lê sozinho.
    const { data: sub } = supabase.auth.onAuthStateChange((_e, sessao) => {
      if (sessao) setLogado(true)
    })
    supabase.auth.getSession().then(({ data }) => {
      setLogado(Boolean(data.session))
      setPronto(true)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    if (senha.length < 8) return setErro('Use pelo menos 8 caracteres.')
    if (senha !== repetir) return setErro('As duas senhas não estão iguais.')
    setSalvando(true)
    const { error } = await supabaseNavegador().auth.updateUser({ password: senha })
    setSalvando(false)
    if (error) return setErro(error.message.includes('different') ? 'Escolha uma senha diferente da atual.' : 'Não consegui salvar. Tente de novo.')
    router.replace('/app')
    router.refresh()
  }

  return (
    <main className="login">
      <form onSubmit={salvar} className="login-card">
        <span className="marca">A³M Market</span>
        <h1>Nova senha</h1>
        {pronto && !logado ? (
          <>
            <p className="erro">Esse link não abriu sua sessão. Peça um link novo.</p>
            <Link href="/esqueci" className="btn btn-escuro">Pedir link novo</Link>
          </>
        ) : (
          <>
            <label>
              Nova senha
              <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required autoComplete="new-password" minLength={8} />
            </label>
            <label>
              Repita a nova senha
              <input type="password" value={repetir} onChange={(e) => setRepetir(e.target.value)} required autoComplete="new-password" minLength={8} />
            </label>
            {erro && <p className="erro">{erro}</p>}
            <button className="btn btn-escuro" disabled={salvando || !pronto}>{salvando ? 'Salvando...' : 'Salvar e entrar'}</button>
          </>
        )}
        <Link href="/app" className="link-discreto">Voltar</Link>
      </form>
    </main>
  )
}
