import Link from 'next/link'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { iniciais } from '@/lib/tipos'
import { sair } from './actions'

export default async function LayoutEquipe({ children }: { children: React.ReactNode }) {
  const supabase = await supabaseServidor()
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) redirect('/login')
  const { data: perfil } = await supabase.from('perfis').select('nome, papel').eq('id', auth.user.id).single()
  if (!perfil) {
    return (
      <main className="login">
        <div className="login-card">
          <h1>Acesso pendente</h1>
          <p>Seu login existe, mas ainda não foi liberado para a equipe. Peça para um admin cadastrar seu perfil.</p>
          <form action={sair}><button className="btn">Sair</button></form>
        </div>
      </main>
    )
  }
  const { data: clientes } = await supabase.from('clientes').select('id, nome').eq('ativo', true).order('nome')

  return (
    <div className="interno">
      <nav className="lateral">
        <Link href="/app" className="lateral-marca">A³M Market</Link>
        <span className="lateral-titulo">Visões</span>
        <Link href="/app/geral" className="lateral-item">Visão geral</Link>
        <Link href="/app/minhas" className="lateral-item">Minhas demandas</Link>
        <Link href="/app/entrada" className="lateral-item">Entrada de áudio e conversa</Link>
        <span className="lateral-titulo">Clientes</span>
        {(clientes ?? []).map((c) => (
          <Link key={c.id} href={`/app/clientes/${c.id}`} className="lateral-item">{c.nome}</Link>
        ))}
        <div className="lateral-usuario">
          <span className="avatar">{iniciais(perfil.nome)}</span>
          <span>{perfil.nome}<br /><small>{perfil.papel === 'admin' ? 'Admin' : 'Equipe'}</small></span>
          <form action={sair}><button className="link-discreto">Sair</button></form>
        </div>
      </nav>
      <main className="conteudo">{children}</main>
    </div>
  )
}
