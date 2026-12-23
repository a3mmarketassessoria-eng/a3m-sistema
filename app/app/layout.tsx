import Link from 'next/link'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { iniciais } from '@/lib/tipos'
import { sair } from './actions'
import MenuMovel from '@/components/MenuMovel'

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

  const contador = (novas ?? 0) > 0 ? ((novas ?? 0) > 99 ? '99+' : String(novas)) : null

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
      <header className="movel-topo">
        <Link href="/app" className="movel-marca">A³M Market</Link>
        <Link href="/app/notificacoes" className="movel-sino" aria-label="Notificações">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
          {contador && <span className="sino-contador">{contador}</span>}
        </Link>
        <MenuMovel>
          <span className="movel-titulo">Visões</span>
          <div className="movel-visoes">
            <Link href="/app/notificacoes" className="movel-bloco"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg><span>Notificações</span>{contador && <span className="sino-contador">{contador}</span>}</Link>
            <Link href="/app/geral" className="movel-bloco"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" /></svg><span>Visão geral</span></Link>
            <Link href="/app/minhas" className="movel-bloco"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" /></svg><span>Minhas demandas</span></Link>
          </div>
          <span className="movel-titulo">Clientes</span>
          <div className="movel-clientes">
            {(clientes ?? []).map((c) => (
              <Link key={c.id} href={`/app/clientes/${c.id}`} className="movel-cliente">{c.nome}</Link>
            ))}
          </div>
          <div className="movel-usuario">
            <span className="avatar">{iniciais(perfil.nome)}</span>
            <span className="movel-nome">{perfil.nome}<br /><small>{perfil.papel === 'admin' ? 'Admin' : 'Equipe'}</small></span>
            <Link href="/redefinir-senha" className="link-discreto">Trocar senha</Link>
            <form action={sair}><button className="link-discreto">Sair</button></form>
          </div>
        </MenuMovel>
      </header>
      <main className="conteudo">{children}</main>
    </div>
  )
}
