import Link from 'next/link'
import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { quando } from '@/lib/tipos'
import { TIPOS_ITEM, tipoItemInfo, type TipoItem } from '@/lib/entrada/regras'
import { aplicarEntrada, excluirEntrada, tentarDeNovo } from '../actions'
import BotaoSalvar from '@/components/BotaoSalvar'
import TextoComLinks from '@/components/TextoComLinks'

export const maxDuration = 300

type Item = { id: string; tipo: TipoItem; texto: string; meta: string; trecho: string; prazo: string | null; responsavel: string; demanda_id: string | null; vai_para_link: boolean; publicado: boolean; descartado: boolean }

const DESTINO: Record<TipoItem, string> = {
  tarefa_cliente: 'Vai para as tarefas da cliente (aba Gestão). Aparece no link se marcado.',
  tarefa_a3m: 'Vira demanda no quadro de Operação, ou comentário interno se estiver ligada a uma demanda.',
  duvida: 'Fica registrada aqui. Ligada a uma demanda, vira comentário no card.',
  decisao: 'Fica registrada aqui. Ligada a uma demanda, vira comentário no card.',
}

export default async function EntradaAberta({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id } = await params
  const { ok } = await searchParams
  const supabase = await supabaseServidor()
  const { data: e } = await supabase.from('entradas').select('*, clientes(id, nome)').eq('id', id).single()
  if (!e) notFound()
  const cliente = e.clientes as { id: string; nome: string } | null
  const [{ data: itensRaw }, { data: demandas }] = await Promise.all([
    supabase.from('itens_entrada').select('*').eq('entrada_id', id).order('ordem'),
    supabase.from('demandas').select('id, titulo').eq('cliente_id', e.cliente_id).neq('status', 'publicado').order('entrega', { ascending: true, nullsFirst: false }),
  ])
  const itens = (itensRaw ?? []) as Item[]
  const titulos = new Map((demandas ?? []).map((d) => [d.id as string, d.titulo as string]))
  const { data: assinada } = e.caminho ? await supabase.storage.from('entradas').createSignedUrl(e.caminho, 3600) : { data: null }
  const aplicada = e.situacao === 'aplicada'
  const pendentes = itens.filter((i) => !i.publicado && !i.descartado)

  return (
    <div className="pagina">
      <nav className="migalhas"><Link href="/app/entrada">Entrada</Link> / <span>{cliente?.nome}</span></nav>
      <header className="pagina-topo">
        <div>
          <span className="sobretitulo">{cliente?.nome} · {quando(e.criado_em)}{e.origem === 'claude' ? ' · pelo Claude' : ''}</span>
          <h1>{e.titulo || 'Entrada'}</h1>
        </div>
        {cliente && <Link href={`/app/clientes/${cliente.id}`} className="btn">Ver quadro da cliente</Link>}
      </header>

      {ok && <p className="nota nota-ok">Pronto. Tarefas da cliente estão na aba Gestão (e no link, as marcadas). Tarefas da A3M entraram no quadro de Operação.</p>}

      {e.situacao === 'processando' && <p className="nota">Ainda processando. Atualize a página em alguns segundos.</p>}
      {e.situacao === 'aguardando' && (
        <div className="painel">
          <p className="nota">Guardada. Para organizar, abra o Claude e diga: <strong>organiza as entradas pendentes do CRM A3M</strong>. Os itens aparecem aqui para conferir.</p>
          <div className="acoes-linha">
            <form action={excluirEntrada}><input type="hidden" name="id" value={id} /><button className="btn">Excluir entrada</button></form>
          </div>
        </div>
      )}
      {e.situacao === 'erro' && (
        <div className="painel">
          <p className="erro">{e.erro || 'Algo deu errado.'}</p>
          <div className="acoes-linha">
            <form action={tentarDeNovo}><input type="hidden" name="id" value={id} /><BotaoSalvar texto="Tentar de novo" /></form>
            <form action={excluirEntrada}><input type="hidden" name="id" value={id} /><button className="btn">Excluir entrada</button></form>
          </div>
        </div>
      )}

      {e.resumo && <div className="painel resumo-entrada"><strong>Resumo</strong><p>{e.resumo}</p></div>}

      {itens.length > 0 && (
        <form action={aplicarEntrada} className="painel itens-entrada">
          <input type="hidden" name="entrada_id" value={id} />
          <div className="bloco-topo">
            <h2 className="titulo-secao">O que a IA encontrou</h2>
            <span className="contagem">{itens.length} {itens.length === 1 ? 'item' : 'itens'}{aplicada ? ' · aplicados' : ' · revise e aplique'}</span>
          </div>
          {itens.map((i) => {
            const t = tipoItemInfo(i.tipo)
            const travado = i.publicado || i.descartado
            return (
              <div key={i.id} className={`item-entrada ${i.descartado ? 'descartado' : ''}`}>
                {!travado && <input type="hidden" name="item" value={i.id} />}
                <div className="item-topo">
                  <span className="pill-tipo" style={{ background: t.fundo, color: t.texto }}>{t.nome}</span>
                  {i.trecho && <small className="item-trecho">{i.trecho}</small>}
                  {i.publicado && <small className="item-feito">Aplicado</small>}
                  {i.descartado && <small className="item-feito">Descartado</small>}
                </div>
                {travado ? (
                  <>
                    <strong>{i.texto}</strong>
                    {i.meta && <span className="item-meta">{i.meta}</span>}
                    <span className="item-meta">
                      {[i.responsavel && `Responsável: ${i.responsavel}`, i.prazo && `Prazo: ${i.prazo.split('-').reverse().join('/')}`, i.demanda_id && `Demanda: ${titulos.get(i.demanda_id) ?? 'publicada'}`, i.vai_para_link ? 'Foi para o link' : 'Só interno'].filter(Boolean).join(' · ')}
                    </span>
                  </>
                ) : (
                  <div className="item-campos">
                    <select name={`tipo_${i.id}`} defaultValue={i.tipo} aria-label="Tipo">{TIPOS_ITEM.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
                    <input name={`texto_${i.id}`} defaultValue={i.texto} aria-label="Item" className="item-texto" required />
                    <input name={`meta_${i.id}`} defaultValue={i.meta} aria-label="Detalhe" placeholder="Detalhe (opcional)" className="item-largo" />
                    <input name={`responsavel_${i.id}`} defaultValue={i.responsavel} aria-label="Responsável" placeholder="Responsável" />
                    <input type="date" name={`prazo_${i.id}`} defaultValue={i.prazo ?? ''} aria-label="Prazo" />
                    <select name={`demanda_${i.id}`} defaultValue={i.demanda_id ?? ''} aria-label="Demanda ligada" className="item-largo">
                      <option value="">Sem demanda ligada</option>
                      {(demandas ?? []).map((d) => <option key={d.id} value={d.id}>{d.titulo}</option>)}
                    </select>
                    <label className="check"><input type="checkbox" name={`link_${i.id}`} defaultChecked={i.vai_para_link} /> Vai para o link da cliente</label>
                    <label className="check"><input type="checkbox" name={`descartar_${i.id}`} /> Descartar</label>
                    <small className="item-destino">{DESTINO[i.tipo]}</small>
                  </div>
                )}
              </div>
            )
          })}
          {pendentes.length > 0 && (
            <div className="acoes-fim">
              <BotaoSalvar texto={`Aplicar ${pendentes.length} ${pendentes.length === 1 ? 'item' : 'itens'}`} />
            </div>
          )}
        </form>
      )}
      {e.situacao === 'pronta' && itens.length === 0 && <p className="nota">A IA não encontrou nada para agir neste material.</p>}

      {(assinada?.signedUrl || e.conteudo) && (
        <details className="painel material-entrada">
          <summary>{e.tipo === 'audio' ? 'Áudio e transcrição' : 'Material original'}</summary>
          {assinada?.signedUrl && <audio src={assinada.signedUrl} controls className="entrada-audio" />}
          {e.conteudo && <p className="brief-leitura"><TextoComLinks texto={e.conteudo} /></p>}
        </details>
      )}
    </div>
  )
}
