import Link from 'next/link'
import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { STATUS, FORMATOS, dataCurta, formatoNome, formatoOpcao, iniciais, nomeResponsavel, prioridadeInfo, type Demanda, type Perfil } from '@/lib/tipos'
import { criarDemanda } from '../../actions'
import CabecalhoCliente from '@/components/CabecalhoCliente'
import { Chips } from '@/components/Filtros'

export default async function OperacaoCliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ feitas?: string; formato?: string }> }) {
  const { id } = await params
  const sp = await searchParams
  const mostrarFeitas = sp.feitas === '1'
  const formato = FORMATOS.some((f) => f.id === sp.formato) ? sp.formato : undefined
  // "Outro" também cobre o formato antigo "arte".
  const formatos = formato === 'outro' ? ['outro', 'arte'] : formato ? [formato] : null
  const supabase = await supabaseServidor()
  const { data: cliente } = await supabase.from('clientes').select('*').eq('id', id).single()
  if (!cliente) notFound()
  let qDemandas = supabase.from('demandas').select('*').eq('cliente_id', id).neq('status', 'publicado')
  let qFeitas = supabase.from('demandas').select('id', { count: 'exact', head: true }).eq('cliente_id', id).eq('status', 'aprovado')
  if (formatos) {
    qDemandas = qDemandas.in('formato', formatos)
    qFeitas = qFeitas.in('formato', formatos)
  }
  const [{ data: demandas }, { count: totalFeitas }, { data: equipe }, { data: todosFormatos }] = await Promise.all([
    qDemandas.order('entrega', { ascending: true, nullsFirst: false }),
    qFeitas,
    supabase.from('perfis').select('id, nome, papel').order('nome'),
    supabase.from('demandas').select('formato').eq('cliente_id', id).not('status', 'in', '(publicado,aprovado)'),
  ])
  // Quantas em andamento por formato, para mostrar no filtro.
  const porFormato = new Map<string, number>()
  for (const d of todosFormatos ?? []) {
    const f = d.formato === 'arte' ? 'outro' : (d.formato as string)
    porFormato.set(f, (porFormato.get(f) ?? 0) + 1)
  }
  const base = `/app/clientes/${id}`
  const comFormato = (extra: string) => {
    const q = new URLSearchParams()
    if (formato) q.set('formato', formato)
    if (extra) q.set('feitas', extra)
    const t = q.toString()
    return t ? `${base}?${t}` : base
  }
  const pessoas = new Map((equipe as Perfil[] | null ?? []).map((p) => [p.id, p.nome]))

  return (
    <div className="pagina">
      <CabecalhoCliente cliente={cliente} aba="operacao" />

      <div className="filtro-formato">
        <span className="filtro-rotulo">Tipo de conteúdo</span>
        <Chips
          base={base}
          chave="formato"
          atual={formato}
          params={{ feitas: mostrarFeitas ? '1' : undefined }}
          opcoes={FORMATOS.map((f) => ({ id: f.id, nome: `${f.nome} ${porFormato.get(f.id) ?? 0}` }))}
        />
      </div>

      <details className="nova-demanda">
        <summary className="btn btn-escuro">+ Nova demanda</summary>
        <form action={criarDemanda} className="form-linha">
          <input type="hidden" name="cliente_id" value={cliente.id} />
          <label>Nome<input name="titulo" required placeholder="POST 13 (vira [POST 13] [CLIENTE] [MÊS])" /></label>
          <label>Formato
            <select name="formato">{FORMATOS.map((f) => <option key={f.id} value={f.id}>{formatoOpcao(f)}</option>)}</select>
          </label>
          <label>Responsável
            <select name="responsavel_id"><option value="">Ninguém</option>{(equipe ?? []).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
          </label>
          <label>Entrega<input type="date" name="entrega" /></label>
          <button className="btn btn-escuro">Criar</button>
        </form>
      </details>

      <div className="quadro-rolagem">
        <div className="quadro">
          {STATUS.filter((s) => s.id !== 'publicado').map((s) => {
            const lista = ((demandas ?? []) as Demanda[]).filter((d) => d.status === s.id)
            // Como no ClickUp: o que está em Feito fica recolhido para não encher o quadro.
            if (s.id === 'aprovado' && !mostrarFeitas) {
              return (
                <section key={s.id} className="coluna coluna-recolhida">
                  <h2 className="coluna-titulo"><span className="bolinha" style={{ background: s.cor }} />{s.nome}<span className="contagem">{totalFeitas ?? lista.length}</span></h2>
                  <Link href={comFormato('1')} className="link-discreto">Mostrar as demandas feitas</Link>
                </section>
              )
            }
            return (
              <section key={s.id} className="coluna">
                <h2 className="coluna-titulo"><span className="bolinha" style={{ background: s.cor }} />{s.nome}<span className="contagem">{lista.length}</span></h2>
                {s.id === 'aprovado' && <Link href={comFormato('')} className="link-discreto">Recolher</Link>}
                {lista.map((d) => {
                  const p = prioridadeInfo(d.prioridade)
                  return (
                    <Link key={d.id} href={`/app/demandas/${d.id}`} className="cartao">
                      <span className="cartao-linha"><span className="formato">{formatoNome(d.formato)}</span><span style={{ color: p.cor }} className="prio">{p.nome}</span></span>
                      <span className="cartao-titulo">{d.titulo}</span>
                      {d.tags.includes('alteracao') && <span className="tag-alteracao">Alteração</span>}
                      <span className="cartao-linha">
                        <span className="avatar avatar-p" title={nomeResponsavel(d, pessoas)}>{nomeResponsavel(d, pessoas) ? iniciais(nomeResponsavel(d, pessoas)) : '·'}</span>
                        <strong className="entrega">Entrega {dataCurta(d.entrega)}</strong>
                      </span>
                    </Link>
                  )
                })}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
