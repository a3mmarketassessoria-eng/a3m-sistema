import Link from 'next/link'
import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { FORMATOS, LIMITE_ENVIO_MB, PRIORIDADES, dataComDia, idArquivoDrive, formatoNome, formatoOpcao, layoutDe, quando, statusInfo, type Comentario, type Demanda, type Midia } from '@/lib/tipos'
import { comentar, salvarDemanda } from '../../actions'
import EnviarMidia from '@/components/EnviarMidia'
import StatusEtapa from '@/components/StatusEtapa'
import BotaoSalvar from '@/components/BotaoSalvar'
import TextoComLinks from '@/components/TextoComLinks'
import PuxarDoDrive from '@/components/PuxarDoDrive'
import VideoDrive from '@/components/VideoDrive'

// Puxar o material do Drive pode levar alguns segundos.
export const maxDuration = 60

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
  const caminhos = ([...lista.flatMap((m) => [m.caminho, m.capa_caminho]), d.capa_caminho].filter(Boolean) as string[]).filter((c) => !c.startsWith('drive:'))
  const { data: assinadas } = caminhos.length
    ? await supabase.storage.from('midia').createSignedUrls(caminhos, 3600)
    : { data: [] }
  const url = (c: string | null) => (c ? assinadas?.find((a) => a.path === c)?.signedUrl ?? null : null)
  // Links de download com o nome original do arquivo, para baixar a arte ou o vídeo direto do CRM.
  const baixaveis = lista.filter((m) => !m.caminho.startsWith('drive:'))
  const downloads = await Promise.all(
    baixaveis.map((m) => supabase.storage.from('midia').createSignedUrl(m.caminho, 3600, { download: m.nome_original || true })),
  )
  const baixar = (m: Midia) => downloads[baixaveis.indexOf(m)]?.data?.signedUrl ?? null
  const video = lista.length === 1 && lista[0]!.tipo === 'video' && !lista[0]!.caminho.startsWith('drive:') ? lista[0]! : null
  const capaAuto = video?.capa_caminho ?? null
  const driveId = idArquivoDrive(d.video_drive)
  const capaUrl = url(d.capa_caminho ?? capaAuto)
  const st = statusInfo(d.status)
  const lay = layoutDe(d.formato)
  const responsavel = equipe?.find((p) => p.id === d.responsavel_id)?.nome ?? (d.responsavel_externo ? `${d.responsavel_externo} (ClickUp)` : null)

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
            <StatusEtapa id={d.id} atual={d.status} />
          </div>

          <nav className="links-rapidos" aria-label="Links da demanda">
            {[
              { rotulo: 'Material cru', url: d.link_cru },
              { rotulo: 'Material editado', url: d.link_editado },
              { rotulo: 'Referência', url: d.referencia.startsWith('http') || d.referencia.startsWith('www') ? d.referencia : '' },
            ].map((l) =>
              l.url ? (
                <a key={l.rotulo} href={l.url.startsWith('http') ? l.url : `https://${l.url}`} target="_blank" rel="noreferrer" className="link-rapido">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" /></svg>
                  {l.rotulo}
                </a>
              ) : (
                <span key={l.rotulo} className="link-rapido vazio">{l.rotulo}: sem link</span>
              ),
            )}
            <details className="editar-links">
              <summary>Editar links</summary>
              <form key={d.atualizado_em} action={salvarDemanda} className="form-links">
                <input type="hidden" name="id" value={d.id} />
                <label>Material cru (Drive)<input type="url" name="link_cru" defaultValue={d.link_cru} placeholder="https://drive.google.com/..." /></label>
                <label>Material editado (Drive)<input type="url" name="link_editado" defaultValue={d.link_editado} placeholder="https://drive.google.com/..." /></label>
                <label>Referência<input name="referencia" defaultValue={d.referencia} /></label>
                <BotaoSalvar />
              </form>
            </details>
          </nav>

          <section className="bloco">
            <div className="bloco-topo">
              <h2>Material para a cliente</h2>
              <span className="contagem">{formatoNome(d.formato)}{lista[0] ? ` · versão ${lista[0].versao}` : ''}</span>
            </div>
            {lay.capaSeparada ? (
              <div className="material">
                <div className="material-coluna">
                  <span className="material-rotulo">Capa{!d.capa_caminho && capaAuto ? ' · tirada do vídeo' : ''}</span>
                  {capaUrl ? <img src={capaUrl} alt="Capa" className="material-capa" /> : <div className="material-vazio">Sem capa ainda</div>}
                  <EnviarMidia demandaId={d.id} clienteId={d.cliente_id} modo="capa" rotulo={d.capa_caminho ? 'Trocar capa' : 'Subir capa'} />
                </div>
                <div className="material-coluna">
                  <span className="material-rotulo">{lay.rotulo}</span>
                  {driveId ? (
                    <VideoDrive id={driveId} titulo="Vídeo no Drive" />
                  ) : video ? (
                    <>
                      <video src={url(video.caminho) ?? undefined} poster={capaUrl ?? undefined} controls playsInline preload="metadata" className="material-capa" />
                      {baixar(video) && <a href={baixar(video)!} className="link-baixar">Baixar vídeo</a>}
                    </>
                  ) : lista.length > 0 ? (
                    <div className="galeria">{lista.map((m) => (
                      <figure key={m.id} className="galeria-fig">
                        <img src={url(m.caminho) ?? undefined} alt="" className="galeria-item" />
                        {baixar(m) && <a href={baixar(m)!} className="link-baixar">Baixar</a>}
                      </figure>
                    ))}</div>
                  ) : (
                    <div className="material-vazio">{lay.vazio}</div>
                  )}
                  {d.link_editado && <PuxarDoDrive id={d.id} temMaterial={!!driveId} video />}
                  <form key={d.atualizado_em} action={salvarDemanda} className="form-video-drive">
                    <input type="hidden" name="id" value={d.id} />
                    <label>Link do vídeo no Drive <small>preenchido sozinho quando a demanda vai para aprovação, junto com a capa, a partir da pasta de Material editado · o arquivo precisa estar como &quot;Qualquer pessoa com o link&quot;</small>
                      <input type="url" name="video_drive" defaultValue={d.video_drive ?? ''} placeholder="https://drive.google.com/file/d/..." />
                    </label>
                    {d.video_drive && !driveId && <p className="erro-p">Esse link é de pasta. Abra o vídeo no Drive e copie o link do arquivo.</p>}
                    <BotaoSalvar texto="Salvar link do vídeo" />
                  </form>
                  <details className="subir-arquivo">
                    <summary>Subir o arquivo do vídeo (até {LIMITE_ENVIO_MB} MB)</summary>
                    <EnviarMidia demandaId={d.id} clienteId={d.cliente_id} aceita={lay.aceita} multiplos={lay.multiplos} rotulo={lista.length ? 'Enviar nova versão do vídeo' : lay.botao} />
                  </details>
                </div>
              </div>
            ) : (
              <div className="material-coluna">
                <span className="material-rotulo">{lay.rotulo}{lista.length > 1 ? ` (${lista.length})` : ''}</span>
                {lista.length > 0 ? (
                  <div className={`slides ${lay.proporcao === 'auto' ? 'slides-livre' : ''}`} style={{ ['--proporcao' as string]: lay.proporcao }}>
                    {lista.map((m, i) => (
                      <figure key={m.id} className="slide">
                        {m.caminho.startsWith('drive:') ? (
                          <VideoDrive id={m.caminho.slice(6)} />
                        ) : m.tipo === 'video' ? (
                          <video src={url(m.caminho) ?? undefined} poster={url(m.capa_caminho) ?? undefined} controls playsInline preload="metadata" />
                        ) : (
                          <img src={url(m.caminho) ?? undefined} alt={`Item ${i + 1}`} />
                        )}
                        {(lista.length > 1 || baixar(m)) && (
                          <figcaption>
                            {lista.length > 1 && <>{i + 1}{i === 0 && lay.primeiro ? ` · ${lay.primeiro}` : ''}</>}
                            {baixar(m) && <a href={baixar(m)!} className="link-baixar">Baixar</a>}
                          </figcaption>
                        )}
                      </figure>
                    ))}
                  </div>
                ) : (
                  <div className="material-vazio" style={{ aspectRatio: lay.proporcao === 'auto' ? '16 / 9' : lay.proporcao }}>{lay.vazio}</div>
                )}
                {d.link_editado && lay.aceita !== 'video' && <PuxarDoDrive id={d.id} temMaterial={lista.length > 0} />}
                {!d.link_editado && lay.aceita !== 'video' && <p className="nota">Coloque o link da pasta em Material editado (Editar links, no topo) para aparecer o botão de puxar do Drive.</p>}
                <EnviarMidia
                  demandaId={d.id}
                  clienteId={d.cliente_id}
                  aceita={lay.aceita}
                  multiplos={lay.multiplos}
                  dica={lay.dica}
                  rotulo={lista.length ? (lay.multiplos ? 'Enviar nova versão (todos os itens de novo)' : 'Enviar nova versão') : lay.botao}
                />
              </div>
            )}
          </section>

          <section className="bloco">
            <div className="bloco-topo">
              <h2>Brief</h2>
            </div>
            {d.brief ? <p className="brief-leitura"><TextoComLinks texto={d.brief} /></p> : <p className="vazio-texto">Sem brief ainda.</p>}
            <details className="editar-brief">
              <summary>{d.brief ? 'Editar brief' : 'Escrever brief'}</summary>
              <form key={d.atualizado_em} action={salvarDemanda} className="form-brief">
                <input type="hidden" name="id" value={d.id} />
                <textarea name="brief" rows={18} defaultValue={d.brief} aria-label="Brief" />
                <BotaoSalvar />
              </form>
            </details>
          </section>

          <form key={d.atualizado_em} action={salvarDemanda} className="form-card">
            <input type="hidden" name="_gerais" value="1" />
            <input type="hidden" name="id" value={d.id} />
            <label className="largo">Título<input name="titulo" defaultValue={d.titulo} required /></label>
            <label className="largo">Tema (o nome que a cliente vê no link)<input name="tema" defaultValue={d.tema ?? ''} placeholder="Diário de Consultório, ep. 1: Você escolheu o oposto?" /></label>
            <label>Formato<select name="formato" defaultValue={d.formato === 'arte' ? 'outro' : d.formato}>{FORMATOS.map((f) => <option key={f.id} value={f.id}>{formatoOpcao(f)}</option>)}</select></label>
            <label>Prioridade<select name="prioridade" defaultValue={d.prioridade}>{PRIORIDADES.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
            <label>Responsável<select name="responsavel_id" defaultValue={d.responsavel_id ?? ''}><option value="">Ninguém</option>{(equipe ?? []).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
            <label>Entrega<input type="date" name="entrega" defaultValue={d.entrega ?? ''} /></label>
            <label>Vai ao ar em<input type="datetime-local" name="data_publicacao" defaultValue={d.data_publicacao ? d.data_publicacao.slice(0, 16) : ''} /></label>
            <label className="largo">Roteiro<textarea name="roteiro" rows={4} defaultValue={d.roteiro} /></label>
            <label className="largo">Legenda (a cliente vê na aprovação)<textarea name="legenda" rows={4} defaultValue={d.legenda} /></label>
            <label className="check"><input type="checkbox" name="alteracao" defaultChecked={d.tags.includes('alteracao')} /> Tag Alteração</label>
            <label className="check"><input type="checkbox" name="visivel_cliente" defaultChecked={d.visivel_cliente} /> Aparece no link da cliente</label>
            <div className="largo acoes-fim"><BotaoSalvar /></div>
          </form>
          <p className="nota">No link da cliente aparecem só o tema (ou o título, se não tiver tema), a etapa, a capa, o vídeo ou as imagens, a legenda e a conversa que não for interna.</p>
        </article>

        <aside className="painel atividade">
          <h2>Conversa e histórico</h2>
          <form action={comentar} className="comentar">
            <input type="hidden" name="demanda_id" value={d.id} />
            <textarea name="texto" rows={2} placeholder="Escreva um comentário" aria-label="Comentário" required />
            <label className="check"><input type="checkbox" name="para_cliente" /> Responder à cliente (aparece no link)</label>
            <BotaoSalvar texto="Comentar" />
          </form>
          <div className="conversa">
            {((conversa ?? []) as Comentario[]).map((c) => {
              const tipo = c.autor === 'sistema' ? 'sistema' : c.autor === 'cliente' ? 'cliente' : c.interno ? 'interno' : 'publico'
              const selo = { sistema: '', cliente: 'Cliente', interno: 'Interno', publico: 'Visível para a cliente' }[tipo]
              return (
                <div key={c.id} className={`msg msg-${tipo}`}>
                  <span className="msg-topo">
                    <strong>{c.autor_nome}</strong>
                    {selo && <span className="msg-selo">{selo}</span>}
                    <small>{quando(c.criado_em)}</small>
                  </span>
                  <span className="msg-texto"><TextoComLinks texto={c.texto} /></span>
                </div>
              )
            })}
          </div>
        </aside>
      </div>
    </div>
  )
}
