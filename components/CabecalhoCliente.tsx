import Link from 'next/link'
import CopiarLink from '@/components/CopiarLink'

// Topo comum das abas do cliente: nome, fase, link e as abas Operação / Gestão do cliente.
export default function CabecalhoCliente({ cliente, aba }: {
  cliente: { id: string; nome: string; fase_trilha: string; link_token: string; link_ativo: boolean }
  aba: 'operacao' | 'gestao' | 'base' | 'semana'
}) {
  const link = `${process.env.NEXT_PUBLIC_SITE_URL ?? ''}/c/${cliente.link_token}`
  return (
    <>
      <header className="pagina-topo">
        <div>
          <span className="sobretitulo">Cliente · Método Trilha: {cliente.fase_trilha}</span>
          <h1>{cliente.nome}</h1>
        </div>
        <div className="acoes">
          {cliente.link_ativo ? (
            <>
              <Link className="btn" href={`/c/${cliente.link_token}`} target="_blank">Ver como a cliente vê</Link>
              <CopiarLink link={link} />
            </>
          ) : (
            <span className="aviso-link">Link da cliente desativado</span>
          )}
        </div>
      </header>
      <nav className="abas">
        <Link href={`/app/clientes/${cliente.id}`} className={aba === 'operacao' ? 'aba on' : 'aba'}>Operação</Link>
        <Link href={`/app/clientes/${cliente.id}/gestao`} className={aba === 'gestao' ? 'aba on' : 'aba'}>Gestão do cliente</Link>
        <Link href={`/app/clientes/${cliente.id}/semana`} className={aba === 'semana' ? 'aba on' : 'aba'}>Acompanhamento semanal</Link>
        <Link href={`/app/clientes/${cliente.id}/base`} className={aba === 'base' ? 'aba on' : 'aba'}>Base do cliente</Link>
      </nav>
    </>
  )
}
