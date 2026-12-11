import Link from 'next/link'

// Botões de filtro que mudam a URL (?periodo=semana&cliente=...). Funcionam sem JavaScript.
export function Segmento({ base, atual, opcoes, chave, params }: {
  base: string; atual: string; chave: string; opcoes: { id: string; nome: string }[]; params: Record<string, string | undefined>
}) {
  return (
    <div className="segmento" role="group">
      {opcoes.map((o) => {
        const q = new URLSearchParams(Object.entries({ ...params, [chave]: o.id }).filter(([, v]) => v) as [string, string][])
        return <Link key={o.id} href={`${base}?${q}`} className={o.id === atual ? 'on' : ''} aria-current={o.id === atual}>{o.nome}</Link>
      })}
    </div>
  )
}

export function Chips({ base, atual, opcoes, chave, params, todos = 'Todos' }: {
  base: string; atual: string | undefined; chave: string; opcoes: { id: string; nome: string; cor?: string }[]
  params: Record<string, string | undefined>; todos?: string
}) {
  const link = (v: string | undefined) => {
    const q = new URLSearchParams(Object.entries({ ...params, [chave]: v }).filter(([, x]) => x) as [string, string][])
    return `${base}?${q}`
  }
  return (
    <div className="chips">
      <Link href={link(undefined)} className={!atual ? 'chip on' : 'chip'}>{todos}</Link>
      {opcoes.map((o) => (
        <Link key={o.id} href={link(o.id)} className={atual === o.id ? 'chip on' : 'chip'}>
          {o.cor && <span className="bolinha" style={{ background: o.cor }} />}{o.nome}
        </Link>
      ))}
    </div>
  )
}
