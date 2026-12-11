import Link from 'next/link'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { dataCurta, formatoNome, prioridadeInfo, statusInfo, type Demanda } from '@/lib/tipos'
import { PERIODOS, diasDoIntervalo, hojeISO, intervalo, type Periodo } from '@/lib/datas'
import { corDoCliente } from '@/lib/cores-clientes'
import { Chips, Segmento } from '@/components/Filtros'

type Busca = { periodo?: string; cliente?: string; pessoa?: string }
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const PESO = { alta: 0, media: 1, baixa: 2 } as const

export default async function MinhasDemandas({ searchParams }: { searchParams: Promise<Busca> }) {
  const busca = await searchParams
  const periodo = (['hoje', 'semana', 'mes'].includes(busca.periodo ?? '') ? busca.periodo : 'semana') as Periodo
  const db = await supabaseServidor()
  const { data: auth } = await db.auth.getUser()
  if (!auth.user) redirect('/login')
  const pessoa = busca.pessoa || auth.user.id
  const faixa = intervalo(periodo)!
  const hoje = hojeISO()

  let q = db.from('demandas').select('*').eq('responsavel_id', pessoa).not('status', 'in', '(aprovado,publicado)')
  // No "Hoje" também entram as atrasadas, para nada ficar esquecido.
  q = periodo === 'hoje' ? q.lte('entrega', hoje) : q.gte('entrega', faixa[0]).lte('entrega', faixa[1])
  if (busca.cliente) q = q.eq('cliente_id', busca.cliente)
  const [{ data: demandas }, { data: clientes }, { data: equipe }] = await Promise.all([
    q.order('entrega'),
    db.from('clientes').select('id, nome').eq('ativo', true).order('nome'),
    db.from('perfis').select('id, nome').order('nome'),
  ])
  const lista = ((demandas ?? []) as Demanda[]).sort((a, b) => (a.entrega ?? '').localeCompare(b.entrega ?? '') || PESO[a.prioridade] - PESO[b.prioridade])
  const nomeCliente = new Map((clientes ?? []).map((c) => [c.id, c.nome]))
  const nomePessoa = equipe?.find((p) => p.id === pessoa)?.nome ?? ''
  const params = { periodo, cliente: busca.cliente, pessoa: busca.pessoa }

  const dias = periodo === 'hoje' ? [hoje] : diasDoIntervalo(faixa).filter((d) => periodo === 'semana' || lista.some((x) => x.entrega === d))
  const colunas = dias
    .map((d) => ({ dia: d, itens: lista.filter((x) => (periodo === 'hoje' ? true : x.entrega === d)) }))
    .filter((c) => periodo !== 'semana' || c.itens.length || !['0', '6'].includes(String(new Date(c.dia + 'T12:00:00Z').getUTCDay())))

  const stats = [
    { n: lista.length, rotulo: periodo === 'hoje' ? 'Para hoje e atrasadas' : 'Demandas no período' },
    { n: lista.filter((d) => d.prioridade === 'alta').length, rotulo: 'Prioridade alta' },
    { n: lista.filter((d) => d.tags.includes('alteracao')).length, rotulo: 'Com tag Alteração' },
    { n: lista.filter((d) => d.entrega && d.entrega < hoje).length, rotulo: 'Atrasadas' },
  ]

  return (
    <div className="pagina">
      <header className="pagina-topo">
        <div>
          <span className="sobretitulo">{periodo === 'hoje' ? 'Hoje' : periodo === 'semana' ? `Semana de ${dataCurta(faixa[0])} a ${dataCurta(faixa[1])}` : 'Mês'}{busca.pessoa ? ` · ${nomePessoa}` : ''}</span>
          <h1>{busca.pessoa ? `Demandas de ${nomePessoa}` : 'Minhas demandas'}</h1>
        </div>
        <Segmento base="/app/minhas" chave="periodo" atual={periodo} params={params} opcoes={PERIODOS} />
      </header>
      <div className="numeros">
        {stats.map((s) => <div key={s.rotulo} className="numero"><strong>{s.n}</strong><span>{s.rotulo}</span></div>)}
      </div>
      <div className="filtros">
        <Chips base="/app/minhas" chave="cliente" atual={busca.cliente} params={params} todos="Todos os clientes"
          opcoes={(clientes ?? []).map((c) => ({ id: c.id, nome: c.nome, cor: corDoCliente(c.id) }))} />
        <Chips base="/app/minhas" chave="pessoa" atual={busca.pessoa} params={params} todos="Eu"
          opcoes={(equipe ?? []).filter((p) => p.id !== auth.user!.id).map((p) => ({ id: p.id, nome: p.nome }))} />
      </div>

      {lista.length === 0 ? (
        <p className="vazio">Nada para entregar nesse período.</p>
      ) : (
        <div className="quadro-rolagem">
          <div className="dias" style={{ gridTemplateColumns: `repeat(${colunas.length}, minmax(220px, 1fr))` }}>
            {colunas.map((c) => {
              const dt = new Date(c.dia + 'T12:00:00Z')
              return (
                <section key={c.dia} className="dia">
                  <h2 className={c.dia === hoje ? 'dia-titulo hoje' : 'dia-titulo'}>
                    <strong>{periodo === 'hoje' ? 'Hoje' : dt.getUTCDate()}</strong><span>{periodo === 'hoje' ? dataCurta(hoje) : DIAS[dt.getUTCDay()]}</span>
                  </h2>
                  {c.itens.map((d) => {
                    const p = prioridadeInfo(d.prioridade)
                    const st = statusInfo(d.status)
                    const cor = corDoCliente(d.cliente_id)
                    return (
                      <Link key={d.id} href={`/app/demandas/${d.id}`} className="cartao">
                        <span className="cartao-linha">
                          <span className="chip-cliente" style={{ borderColor: cor, color: cor }}>{nomeCliente.get(d.cliente_id)}</span>
                          <span className="prio" style={{ color: p.cor }}>{p.nome}</span>
                        </span>
                        <span className="cartao-titulo">{d.titulo}</span>
                        <span className="cartao-linha" style={{ justifyContent: 'flex-start', gap: 6, flexWrap: 'wrap' }}>
                          <span className="status-pill mini" style={{ background: st.cor, color: st.texto }}>{st.nome}</span>
                          <span className="formato">{formatoNome(d.formato)}</span>
                          {d.tags.includes('alteracao') && <span className="tag-alteracao">Alteração</span>}
                        </span>
                        <strong className={d.entrega && d.entrega < hoje ? 'entrega atrasada' : 'entrega'}>Entrega {dataCurta(d.entrega)}</strong>
                      </Link>
                    )
                  })}
                </section>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
