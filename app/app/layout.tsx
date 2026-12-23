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
  const { data: visto } = await supabase.from('notificacoes_vistas').select('visto_em').eq('perfil_id', auth.user.id).maybeSingle()
  const { count: novas } = await supabase.from('notificacoes').select('id', { count: 'exact', head: true }).gt('criado_em', visto?.visto_em ?? '1970-01-01')

  return (
    <div className="interno">
      <nav className="lateral">
        <Link href="/app" className="lateral-marca">A³M Market</Link>
        <span className="lateral-titulo">Visões</span>
        <Link href="/app/notificacoes" className="lateral-item lateral-sino">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
          Notificações
          {(novas ?? 0) > 0 && <span className="sino-contador" aria-label={`${novas} novas`}>{(novas ?? 0) > 99 ? '99+' : novas}</span>}
        </Link>
        <Link href="/app/geral" className="lateral-item">Visão geral</Link>
        <Link href="/app/minhas" className="lateral-item">Minhas demandas</Link>
        <span className="lateral-titulo">Clientes</span>
        {(clientes ?? []).map((c) => (
          <Link key={c.id} href={`/app/clientes/${c.id}`} className="lateral-item">{c.nome}</Link>
        ))}
        <div className="lateral-usuario">
          <span className="avatar">{iniciais(perfil.nome)}</span>
          <span>{perfil.nome}<br /><small>{perfil.papel === 'admin' ? 'Admin' : 'Equipe'}</small></span>
          <Link href="/redefinir-senha" className="link-discreto">Trocar senha</Link>
          <form action={sair}><button className="link-discreto">Sair</button></form>
        </div>
      </nav>
      <main className="conteudo">{children}</main>
    </div>
  )
}
