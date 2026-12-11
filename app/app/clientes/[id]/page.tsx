import Link from 'next/link'
import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { STATUS, FORMATOS, dataCurta, formatoNome, formatoOpcao, iniciais, prioridadeInfo, type Demanda, type Perfil } from '@/lib/tipos'
import { criarDemanda } from '../../actions'
import CopiarLink from '@/components/CopiarLink'

export default async function OperacaoCliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await supabaseServidor()
  const { data: cliente } = await supabase.from('clientes').select('*').eq('id', id).single()
  if (!cliente) notFound()
  const [{ data: demandas }, { data: equipe }] = await Promise.all([
    supabase.from('demandas').select('*').eq('cliente_id', id).neq('status', 'publicado').order('entrega', { ascending: true, nullsFirst: false }),
    supabase.from('perfis').select('id, nome, papel').order('nome'),
  ])
  const pessoas = new Map((equipe as Perfil[] | null ?? []).map((p) => [p.id, p.nome]))
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? ''
  const linkCliente = `${site}/c/${cliente.link_token}`

  return (
    <div className="pagina">
      <header className="pagina-topo">
        <div>
          <span className="sobretitulo">Cliente · Método Trilha: {cliente.fase_trilha}</span>
          <h1>{cliente.nome}</h1>
        </div>
        <div className="acoes">
          <Link className="btn" href={`/c/${cliente.link_token}`} target="_blank">Ver como a cliente vê</Link>
          <CopiarLink link={linkCliente} />
        </div>
      </header>

      <details className="nova-demanda">
        <summary className="btn btn-escuro">+ Nova demanda</summary>
        <form action={criarDemanda} className="form-linha">
          <input type="hidden" name="cliente_id" value={cliente.id} />
          <label>Título<input name="titulo" required /></label>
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
            return (
              <section key={s.id} className="coluna">
                <h2 className="coluna-titulo"><span className="bolinha" style={{ background: s.cor }} />{s.nome}<span className="contagem">{lista.length}</span></h2>
                {lista.map((d) => {
                  const p = prioridadeInfo(d.prioridade)
                  return (
                    <Link key={d.id} href={`/app/demandas/${d.id}`} className="cartao">
                      <span className="cartao-linha"><span className="formato">{formatoNome(d.formato)}</span><span style={{ color: p.cor }} className="prio">{p.nome}</span></span>
                      <span className="cartao-titulo">{d.titulo}</span>
                      {d.tags.includes('alteracao') && <span className="tag-alteracao">Alteração</span>}
                      <span className="cartao-linha">
                        <span className="avatar avatar-p">{d.responsavel_id ? iniciais(pessoas.get(d.responsavel_id) ?? '?') : '·'}</span>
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
