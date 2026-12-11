import Link from 'next/link'
import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { STATUS, FORMATOS, dataCurta, formatoNome, formatoOpcao, iniciais, nomeResponsavel, prioridadeInfo, type Demanda, type Perfil } from '@/lib/tipos'
import { criarDemanda } from '../../actions'
import CabecalhoCliente from '@/components/CabecalhoCliente'

export default async function OperacaoCliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ feitas?: string }> }) {
  const { id } = await params
  const mostrarFeitas = (await searchParams).feitas === '1'
  const supabase = await supabaseServidor()
  const { data: cliente } = await supabase.from('clientes').select('*').eq('id', id).single()
  if (!cliente) notFound()
  const [{ data: demandas }, { count: totalFeitas }, { data: equipe }] = await Promise.all([
    supabase.from('demandas').select('*').eq('cliente_id', id).neq('status', 'publicado').order('entrega', { ascending: true, nullsFirst: false }),
    supabase.from('demandas').select('id', { count: 'exact', head: true }).eq('cliente_id', id).eq('status', 'aprovado'),
    supabase.from('perfis').select('id, nome, papel').order('nome'),
  ])
  const pessoas = new Map((equipe as Perfil[] | null ?? []).map((p) => [p.id, p.nome]))

  return (
    <div className="pagina">
      <CabecalhoCliente cliente={cliente} aba="operacao" />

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
                  <Link href={`/app/clientes/${cliente.id}?feitas=1`} className="link-discreto">Mostrar as demandas feitas</Link>
                </section>
              )
            }
            return (
              <section key={s.id} className="coluna">
                <h2 className="coluna-titulo"><span className="bolinha" style={{ background: s.cor }} />{s.nome}<span className="contagem">{lista.length}</span></h2>
                {s.id === 'aprovado' && <Link href={`/app/clientes/${cliente.id}`} className="link-discreto">Recolher</Link>}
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
