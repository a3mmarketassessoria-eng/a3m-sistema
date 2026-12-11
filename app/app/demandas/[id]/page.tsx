import Link from 'next/link'
import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { FORMATOS, PRIORIDADES, STATUS, dataComDia, quando, statusInfo, type Comentario, type Demanda, type Midia } from '@/lib/tipos'
import { comentar, mudarStatusForm, salvarDemanda } from '../../actions'
import EnviarMidia from '@/components/EnviarMidia'

export default async function DemandaAberta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await supabaseServidor()
  const { data: d } = await supabase.from('demandas').select('*').eq('id', id).single<Demanda>()
  if (!d) notFound()
  const [{ data: cliente }, { data: equipe }, { data: midias }, { data: conversa }] = await Promise.all([
    supabase.from('clientes').select('id, nome').eq('id', d.cliente_id).single(),
    supabase.from('perfis').select('id, nome').order('nome'),
    supabase.from('midias').select('*').eq('demanda_id', id).eq('atual', true).order('ordem'),
    supabase.from('comentarios').select('*').eq('demanda_id', id).order('criado_em', { ascending: false }),
  ])
  const lista = (midias ?? []) as Midia[]
  const caminhos = lista.flatMap((m) => [m.caminho, m.capa_caminho].filter(Boolean) as string[])
  const { data: assinadas } = caminhos.length
    ? await supabase.storage.from('midia').createSignedUrls(caminhos, 3600)
    : { data: [] }
  const url = (c: string | null) => (c ? assinadas?.find((a) => a.path === c)?.signedUrl ?? null : null)
  const st = statusInfo(d.status)
  const responsavel = equipe?.find((p) => p.id === d.responsavel_id)?.nome

  return (
    <div className="pagina">
      <nav className="migalhas">
        <Link href={`/app/clientes/${d.cliente_id}`}>{cliente?.nome}</Link> / <span>Demanda</span>
      </nav>
      <div className="card-aberto">
        <article className="painel card-principal">
          <div className="etiquetas">
            <span className="status-pill" style={{ background: st.cor, color: st.texto }}>{st.nome}</span>
            {d.tags.includes('alteracao') && <span className="tag-alteracao">Alteração</span>}
          </div>
          <h1 className="card-titulo">{d.titulo}</h1>

          <div className="destaques">
            <div className="destaque-escuro"><span>Entrega</span><strong>{dataComDia(d.entrega)}</strong></div>
            <div className="destaque"><span>Responsável</span><strong>{responsavel ?? 'Ninguém'}</strong></div>
            <form action={mudarStatusForm} className="destaque">
              <input type="hidden" name="id" value={d.id} />
              <label htmlFor="status">Etapa</label>
              <div className="linha-acao">
                <select id="status" name="status" defaultValue={d.status}>
                  {STATUS.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
                </select>
                <button className="btn btn-p">Mudar</button>
              </div>
            </form>
          </div>

          <section className="bloco">
            <h2>Material para a cliente</h2>
            {lista.length > 0 && (
              <div className="galeria">
                {lista.map((m) =>
                  m.tipo === 'video' ? (
                    <video key={m.id} src={url(m.caminho) ?? undefined} poster={url(m.capa_caminho) ?? undefined} controls playsInline preload="none" className="galeria-item" />
                  ) : (
                    <img key={m.id} src={url(m.caminho) ?? undefined} alt="" className="galeria-item" />
                  ),
                )}
              </div>
            )}
            <EnviarMidia demandaId={d.id} clienteId={d.cliente_id} />
          </section>

          <form action={salvarDemanda} className="form-card">
            <input type="hidden" name="id" value={d.id} />
            <label className="largo">Título<input name="titulo" defaultValue={d.titulo} required /></label>
            <label>Formato<select name="formato" defaultValue={d.formato}>{FORMATOS.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select></label>
            <label>Prioridade<select name="prioridade" defaultValue={d.prioridade}>{PRIORIDADES.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
            <label>Responsável<select name="responsavel_id" defaultValue={d.responsavel_id ?? ''}><option value="">Ninguém</option>{(equipe ?? []).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
            <label>Entrega<input type="date" name="entrega" defaultValue={d.entrega ?? ''} /></label>
            <label>Vai ao ar em<input type="datetime-local" name="data_publicacao" defaultValue={d.data_publicacao ? d.data_publicacao.slice(0, 16) : ''} /></label>
            <label className="largo">Brief<textarea name="brief" rows={4} defaultValue={d.brief} /></label>
            <label>Link do material cru (Drive)<input type="url" name="link_cru" defaultValue={d.link_cru} placeholder="https://drive.google.com/..." /></label>
            <label>Link do material editado (Drive)<input type="url" name="link_editado" defaultValue={d.link_editado} placeholder="https://drive.google.com/..." /></label>
            <label className="largo">Roteiro<textarea name="roteiro" rows={4} defaultValue={d.roteiro} /></label>
            <label className="largo">Referência<input name="referencia" defaultValue={d.referencia} /></label>
            <label className="largo">Legenda (a cliente vê na aprovação)<textarea name="legenda" rows={4} defaultValue={d.legenda} /></label>
            <label className="check"><input type="checkbox" name="alteracao" defaultChecked={d.tags.includes('alteracao')} /> Tag Alteração</label>
            <label className="check"><input type="checkbox" name="visivel_cliente" defaultChecked={d.visivel_cliente} /> Aparece no link da cliente</label>
            <div className="largo acoes-fim"><button className="btn btn-escuro">Salvar</button></div>
          </form>
          <p className="nota">No link da cliente aparecem só o título, a etapa, a capa, o vídeo ou as imagens, a legenda e a conversa que não for interna.</p>
        </article>

        <aside className="painel atividade">
          <h2>Conversa e histórico</h2>
          <form action={comentar} className="comentar">
            <input type="hidden" name="demanda_id" value={d.id} />
            <textarea name="texto" rows={2} placeholder="Escreva um comentário" aria-label="Comentário" required />
            <label className="check"><input type="checkbox" name="para_cliente" /> Responder à cliente (aparece no link)</label>
            <button className="btn btn-p btn-escuro">Comentar</button>
          </form>
          {((conversa ?? []) as Comentario[]).map((c) => (
            <div key={c.id} className={`evento evento-${c.autor}${c.interno ? ' interno' : ''}`}>
              <span className="evento-autor">{c.autor_nome} <small>· {quando(c.criado_em)}{c.interno && c.autor !== 'sistema' ? ' · interno' : ''}</small></span>
              <span>{c.texto}</span>
            </div>
          ))}
        </aside>
      </div>
    </div>
  )
}
