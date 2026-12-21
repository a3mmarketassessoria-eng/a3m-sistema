import Link from 'next/link'
import { supabaseServidor } from '@/lib/supabase/server'
import { STATUS, dataCurta, formatoNome, iniciais, nomeResponsavel, prioridadeInfo, statusGestaoInfo, type Demanda, type StatusGestao } from '@/lib/tipos'
import { PERIODOS, hojeISO, intervalo, type Periodo } from '@/lib/datas'
import { corDoCliente } from '@/lib/cores-clientes'
import { Chips, Segmento } from '@/components/Filtros'

type Busca = { periodo?: string; cliente?: string; pessoa?: string; alteracao?: string; feitas?: string }

// Todos os clientes, status empilhados de cima para baixo como no ClickUp, cada grupo ordenado por entrega.
export default async function VisaoGeral({ searchParams }: { searchParams: Promise<Busca> }) {
  const busca = await searchParams
  const periodo = (['hoje', 'semana', 'mes', 'todas'].includes(busca.periodo ?? '') ? busca.periodo : 'semana') as Periodo
  const db = await supabaseServidor()
  let q = db.from('demandas').select('*').neq('status', 'publicado').order('entrega', { ascending: true, nullsFirst: false })
  if (!busca.feitas) q = q.neq('status', 'aprovado')
  const faixa = intervalo(periodo)
  if (faixa) q = q.gte('entrega', faixa[0]).lte('entrega', faixa[1])
  if (busca.cliente) q = q.eq('cliente_id', busca.cliente)
  if (busca.pessoa) q = q.eq('responsavel_id', busca.pessoa)
  if (busca.alteracao) q = q.contains('tags', ['alteracao'])
  // Próximos passos: itens da Gestão e tarefas da cliente que vencem até o fim do período (atrasados entram).
  let qPassos = db.from('itens_gestao').select('id, cliente_id, titulo, nota, prazo, status, responsavel_externo, fase')
    .not('status', 'in', '(concluido,cancelado)').not('prazo', 'is', null).order('prazo')
  let qTarefas = db.from('tarefas_cliente').select('id, cliente_id, titulo, detalhe, prazo').eq('feita', false).not('prazo', 'is', null).order('prazo')
  if (faixa) { qPassos = qPassos.lte('prazo', faixa[1]); qTarefas = qTarefas.lte('prazo', faixa[1]) }
  if (busca.cliente) { qPassos = qPassos.eq('cliente_id', busca.cliente); qTarefas = qTarefas.eq('cliente_id', busca.cliente) }
  const [{ data: demandas }, { data: clientes }, { data: equipe }, { data: passosDb }, { data: tarefasDb }] = await Promise.all([
    q,
    db.from('clientes').select('id, nome').eq('ativo', true).order('nome'),
    db.from('perfis').select('id, nome').order('nome'),
    qPassos,
    qTarefas,
  ])
  type Passo = { id: string; cliente_id: string; titulo: string; nota: string; prazo: string; status: StatusGestao | null; quem: string; fase: string | null; daCliente: boolean }
  const ativos = new Set((clientes ?? []).map((c) => c.id))
  const passos: Passo[] = [
    ...(passosDb ?? []).map((i) => ({ id: i.id, cliente_id: i.cliente_id, titulo: i.titulo, nota: i.nota ?? '', prazo: i.prazo, status: i.status as StatusGestao, quem: i.responsavel_externo ?? '', fase: i.fase, daCliente: false })),
    ...(tarefasDb ?? []).map((t) => ({ id: t.id, cliente_id: t.cliente_id, titulo: t.titulo, nota: t.detalhe ?? '', prazo: t.prazo, status: null, quem: 'Cliente', fase: null, daCliente: true })),
  ].filter((p) => ativos.has(p.cliente_id)).sort((a, b) => a.prazo.localeCompare(b.prazo))
  const nomeCliente = new Map((clientes ?? []).map((c) => [c.id, c.nome]))
  const nomePessoa = new Map((equipe ?? []).map((p) => [p.id, p.nome]))
  const lista = (demandas ?? []) as Demanda[]
  const hoje = hojeISO()
  const params = { periodo, cliente: busca.cliente, pessoa: busca.pessoa, alteracao: busca.alteracao, feitas: busca.feitas }

  return (
    <div className="pagina">
      <header className="pagina-topo">
        <div>
          <span className="sobretitulo">Todos os clientes · ordenado por data de entrega</span>
          <h1>Visão geral</h1>
        </div>
        <Segmento base="/app/geral" chave="periodo" atual={periodo} params={params} opcoes={[...PERIODOS, { id: 'todas', nome: 'Todas' }]} />
      </header>
      <div className="filtros">
        <Chips base="/app/geral" chave="cliente" atual={busca.cliente} params={params} todos="Todos os clientes"
          opcoes={(clientes ?? []).map((c) => ({ id: c.id, nome: c.nome, cor: corDoCliente(c.id) }))} />
        <Chips base="/app/geral" chave="pessoa" atual={busca.pessoa} params={params} todos="Toda a equipe"
          opcoes={(equipe ?? []).map((p) => ({ id: p.id, nome: p.nome }))} />
        <Chips base="/app/geral" chave="alteracao" atual={busca.alteracao} params={params} todos="Com e sem tag"
          opcoes={[{ id: '1', nome: 'Só com Alteração' }]} />
        <Chips base="/app/geral" chave="feitas" atual={busca.feitas} params={params} todos="Sem as feitas"
          opcoes={[{ id: '1', nome: 'Mostrar feitas' }]} />
      </div>

      {passos.length > 0 && (
        <section className="grupo panorama">
          <h2 className="grupo-titulo">
            <span className="status-pill" style={{ background: '#16261C', color: '#fff' }}>Próximos passos</span>
            <span>{passos.length} na Gestão dos clientes e com as clientes · atrasados entram</span>
          </h2>
          <div className="tabela-rolagem">
            {passos.map((p) => {
              const st = p.status ? statusGestaoInfo(p.status) : null
              return (
                <Link key={p.id} href={`/app/clientes/${p.cliente_id}/gestao${p.fase ? `?fase=${encodeURIComponent(p.fase)}` : ''}`} className="linha-demanda linha-passo">
                  <span className="ld-titulo"><span className="formato">{p.daCliente ? 'Cliente' : (p.fase ?? 'Ciclo')}</span><span>{p.titulo}{p.nota && <small className="passo-nota">{p.nota}</small>}</span></span>
                  <span className="ld-cliente"><span className="bolinha" style={{ background: corDoCliente(p.cliente_id) }} />{nomeCliente.get(p.cliente_id)}</span>
                  <span className="ld-pessoa"><span className="avatar avatar-p">{p.quem ? iniciais(p.quem) : '·'}</span>{p.quem || 'Ninguém'}</span>
                  <span>{st ? <span className="status-pill" style={{ background: st.fundo, color: st.texto }}>{st.nome}</span> : <span className="status-pill">Com a cliente</span>}</span>
                  <strong className={p.prazo < hoje ? 'entrega atrasada' : 'entrega'}>{dataCurta(p.prazo)}</strong>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {lista.length === 0 && <p className="vazio">Nenhuma demanda nesse período.</p>}
      <div className="lista-status">
        {STATUS.filter((s) => s.id !== 'publicado').map((s) => {
          const grupo = lista.filter((d) => d.status === s.id)
          if (!grupo.length) return null
          return (
            <section key={s.id} className="grupo">
              <h2 className="grupo-titulo">
                <span className="status-pill" style={{ background: s.cor, color: s.texto }}>{s.nome}</span>
                <span>{grupo.length} demanda{grupo.length > 1 ? 's' : ''}</span>
              </h2>
              <div className="tabela-rolagem">
                {grupo.map((d) => {
                  const p = prioridadeInfo(d.prioridade)
                  const atrasada = d.entrega && d.entrega < hoje
                  return (
                    <Link key={d.id} href={`/app/demandas/${d.id}`} className="linha-demanda">
                      <span className="ld-titulo"><span className="formato">{formatoNome(d.formato)}</span>{d.titulo}</span>
                      <span className="ld-cliente"><span className="bolinha" style={{ background: corDoCliente(d.cliente_id) }} />{nomeCliente.get(d.cliente_id)}</span>
                      <span className="ld-pessoa"><span className="avatar avatar-p">{nomeResponsavel(d, nomePessoa) ? iniciais(nomeResponsavel(d, nomePessoa)) : '·'}</span>{nomeResponsavel(d, nomePessoa) || 'Ninguém'}</span>
                      <span className="prio" style={{ color: p.cor }}>{p.nome}</span>
                      <span>{d.tags.includes('alteracao') && <span className="tag-alteracao">Alteração</span>}</span>
                      <strong className={atrasada ? 'entrega atrasada' : 'entrega'}>{dataCurta(d.entrega)}</strong>
                    </Link>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
