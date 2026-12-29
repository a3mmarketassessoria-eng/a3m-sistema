import Link from 'next/link'
import { notFound } from 'next/navigation'
import { clientePorToken, demandaDaCliente } from '@/lib/cliente'
import BaixarConteudo from '@/components/cliente/BaixarConteudo'
import { ETAPA_TEXTO, PRONTO_PARA_POSTAR, dataComDia, etapaCliente, formatoNome, idArquivoDrive, layoutDe, nomeParaCliente, quando } from '@/lib/tipos'
import MidiaCliente from '@/components/cliente/MidiaCliente'
import Aprovacao from '@/components/cliente/Aprovacao'
import VideoDrive from '@/components/VideoDrive'

export default async function AprovarConteudo({ params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params
  const cliente = await clientePorToken(token)
  if (!cliente) notFound()
  const dados = await demandaDaCliente(cliente, id)
  if (!dados) notFound()
  const { demanda: d, midias, conversa, capa } = dados
  const paraAprovar = d.status === 'para_aprovacao'
  const lay = layoutDe(d.formato)
  const driveId = idArquivoDrive(d.video_drive)
  const videoDrive = driveId ? <VideoDrive id={driveId} capa={capa} /> : null

  return (
    <main className="c-pagina">
      <header className="c-barra-topo">
        <Link href={`/c/${token}`} className="c-voltar" aria-label="Voltar">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
        <div>
          <span className="c-rotulo">{formatoNome(d.formato).toUpperCase()} · {dataComDia(d.data_publicacao ?? d.entrega).toUpperCase()}</span>
          <strong>{paraAprovar ? 'Aprovação de conteúdo' : ETAPA_TEXTO[etapaCliente(d.status)]}</strong>
        </div>
      </header>

      <div className="c-corpo">
        <h1 className="c-titulo">{nomeParaCliente(d)}</h1>
        {videoDrive && capa ? (
          <div className="c-lado-a-lado">
            <figure>
              <figcaption className="c-rotulo">CAPA</figcaption>
              <img src={capa} alt="Capa do conteúdo" className="c-capa-grande" />
            </figure>
            <figure>
              <figcaption className="c-rotulo">VÍDEO</figcaption>
              {videoDrive}
            </figure>
          </div>
        ) : videoDrive ? (
          videoDrive
        ) : !lay.capaSeparada ? (
          midias.length > 0 ? (
            <MidiaCliente midias={midias} proporcao={lay.proporcao} primeiro={lay.primeiro} />
          ) : videoDrive ? (
            videoDrive
          ) : (
            <div className="c-sem-midia">O material ainda está em produção.</div>
          )
        ) : capa && videoDrive ? (
          <div className="c-lado-a-lado">
            <figure>
              <figcaption className="c-rotulo">CAPA</figcaption>
              <img src={capa} alt="Capa do conteúdo" className="c-capa-grande" />
            </figure>
            <figure>
              <figcaption className="c-rotulo">VÍDEO</figcaption>
              {videoDrive}
            </figure>
          </div>
        ) : videoDrive ? (
          videoDrive
        ) : capa && midias.length > 0 ? (
          <div className="c-lado-a-lado">
            <figure>
              <figcaption className="c-rotulo">CAPA</figcaption>
              <img src={capa} alt="Capa do conteúdo" className="c-capa-grande" />
            </figure>
            <figure>
              <figcaption className="c-rotulo">{midias[0]!.tipo === 'video' ? 'VÍDEO' : 'IMAGENS'}</figcaption>
              <MidiaCliente midias={midias} compacto />
            </figure>
          </div>
        ) : midias.length > 0 ? (
          <MidiaCliente midias={midias} />
        ) : capa ? (
          <img src={capa} alt="Capa do conteúdo" className="c-capa-grande" />
        ) : (
          <div className="c-sem-midia">O material ainda está em produção.</div>
        )}

        {cliente.downloads_no_link && PRONTO_PARA_POSTAR.includes(d.status) && (
          <section className="c-bloco">
            <span className="c-rotulo">PRONTO PARA POSTAR</span>
            <BaixarConteudo d={d} grande />
          </section>
        )}

        {d.legenda && (
          <section className="c-bloco">
            <span className="c-rotulo">LEGENDA</span>
            <p className="c-legenda">{d.legenda}</p>
          </section>
        )}

        <section className="c-secao">
          <span className="c-rotulo">CONVERSA SOBRE ESTE POST</span>
          {conversa.map((c) => (
            <div key={c.id} className={`c-msg${c.autor === 'cliente' ? ' minha' : ''}`}>
              <strong>{c.autor === 'cliente' ? 'Você' : c.autor === 'equipe' ? 'Equipe A³M' : c.autor_nome} <small>· {quando(c.criado_em)}</small></strong>
              <span>{c.texto}</span>
            </div>
          ))}
        </section>

        <Aprovacao token={token} demandaId={d.id} paraAprovar={paraAprovar} />
      </div>
    </main>
  )
}
