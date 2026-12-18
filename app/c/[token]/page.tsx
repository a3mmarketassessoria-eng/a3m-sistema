import Link from 'next/link'
import { notFound } from 'next/navigation'
import { clientePorToken, mesAtual, painelCliente } from '@/lib/cliente'
import { ETAPAS_CLIENTE, ETAPA_TEXTO, dataComDia, etapaCliente, formatoNome, nomeParaCliente } from '@/lib/tipos'
import Markdown from '@/components/Markdown'
import TarefaCliente from '@/components/cliente/TarefaCliente'
import CopiarMensagem from '@/components/cliente/CopiarMensagem'

// Dia no fuso de São Paulo (AAAA-MM-DD), para comparar datas de publicação com hoje.
const diaSP = (iso: string | Date) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
const nomeMes = (dia: string) => {
  const [a, m] = dia.split('-').map(Number)
  const nome = new Date(a!, m! - 1, 15).toLocaleString('pt-BR', { month: 'long' })
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${a}`
}

const COR_ETAPA: Record<string, string> = {
  publicado: 'var(--c-texto)',
  agendado: '#7E8B6F',
  aprovar: 'var(--c-destaque)',
  criacao: 'color-mix(in srgb, var(--c-destaque) 55%, white)',
  roteiro: 'color-mix(in srgb, var(--c-texto) 22%, white)',
}

export default async function LinkCliente({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const cliente = await clientePorToken(token)
  if (!cliente) notFound()
  const { demandas, aprovar, tarefas, mensagens } = await painelCliente(cliente)
  const mes = mesAtual()
  const doMes = demandas.filter((d) => (d.data_publicacao ?? d.entrega ?? '').startsWith(mes.prefixo))
  const contagem = ETAPAS_CLIENTE.map((e) => ({ ...e, n: doMes.filter((d) => etapaCliente(d.status) === e.id).length }))
  const fazendo = demandas.filter((d) => ['roteiro', 'criacao'].includes(etapaCliente(d.status))).slice(0, 6)
  const pendentes = tarefas.filter((t) => !t.feita)

  // Estratégia: o que vem antes de uma linha com --- fica aberto; o resto, recolhido.
  const [resumo, ...restoPartes] = (cliente.estrategia ?? '').trim().split(/\n\s*-{3,}\s*\n/)
  const resto = restoPartes.join('\n\n').trim()

  // Calendário: o que ainda vai ao ar, a partir de hoje, agrupado por mês.
  const hoje = diaSP(new Date())
  const proximos = demandas
    .filter((d) => d.data_publicacao && diaSP(d.data_publicacao) >= hoje)
    .sort((a, b) => a.data_publicacao!.localeCompare(b.data_publicacao!))
    .slice(0, 30)
  const meses = proximos.reduce<{ chave: string; itens: typeof proximos }[]>((acc, d) => {
    const chave = diaSP(d.data_publicacao!).slice(0, 7)
    const ultimo = acc[acc.length - 1]
    if (ultimo && ultimo.chave === chave) ultimo.itens.push(d)
    else acc.push({ chave, itens: [d] })
    return acc
  }, [])

  return (
    <main className="c-pagina">
      <header className="c-topo">
        <div className="c-topo-linha"><span>A³M MARKET</span><span>{mes.nome.toUpperCase()} {mes.ano}</span></div>
        <h1>Olá, {cliente.nome.split(' ')[0]}</h1>
      </header>

      <div className="c-corpo">
        <section className="c-bloco">
          <div className="c-painel-topo">
            <h2>Seu conteúdo do mês</h2>
            <span className="c-numero">{doMes.length}</span>
          </div>
          {doMes.length > 0 && (
            <div className="c-barra" aria-hidden="true">
              {contagem.filter((e) => e.n).map((e) => <div key={e.id} style={{ flexGrow: e.n, background: COR_ETAPA[e.id] }} />)}
            </div>
          )}
          <div className="c-etapas">
            {contagem.map((e) => (
              <div key={e.id} className="c-etapa">
                <span className="c-etapa-n" style={{ color: COR_ETAPA[e.id] }}>{e.n}</span>
                <span>{e.nome}</span>
              </div>
            ))}
          </div>
        </section>

        {resumo && (
          <section className="c-bloco c-estrategia">
            <span className="c-rotulo">SUA ESTRATÉGIA</span>
            <Markdown texto={resumo} />
            {resto && (
              <details className="c-mais">
                <summary>Ver a estratégia completa</summary>
                <Markdown texto={resto} />
              </details>
            )}
          </section>
        )}

        {meses.length > 0 && (
          <section className="c-bloco">
            <h2>Seu calendário</h2>
            {meses.map((m) => (
              <div key={m.chave} className="c-cal-mes">
                <span className="c-rotulo">{nomeMes(m.chave + '-01').toUpperCase()}</span>
                {m.itens.map((d) => (
                  <div key={d.id} className="c-cal-item">
                    <span className="c-cal-data">{dataComDia(diaSP(d.data_publicacao!))}</span>
                    <div className="c-cal-info">
                      <strong>{nomeParaCliente(d)}</strong>
                      <span className="c-sub">{formatoNome(d.formato)} · {ETAPA_TEXTO[etapaCliente(d.status)]}</span>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </section>
        )}

        {pendentes.length > 0 && (
          <section className="c-bloco c-bloco-destaque">
            <h2>Precisa de você</h2>
            {tarefas.map((t) => <TarefaCliente key={t.id} token={token} tarefa={t} />)}
          </section>
        )}

        {aprovar.length > 0 && (
          <section className="c-secao">
            <h2>Para você aprovar</h2>
            {aprovar.map((d) => (
              <Link key={d.id} href={`/c/${token}/d/${d.id}`} className="c-aprovar">
                <div className="c-capa">
                  {d.capa ? <img src={d.capa} alt="" /> : null}
                  {d.formato === 'reels' && (
                    <span className="c-play" aria-hidden="true">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><polygon points="8,5 19,12 8,19" /></svg>
                    </span>
                  )}
                </div>
                <div className="c-aprovar-info">
                  <span className="c-rotulo">{formatoNome(d.formato).toUpperCase()} · {dataComDia(d.data_publicacao ?? d.entrega).toUpperCase()}</span>
                  <strong>{nomeParaCliente(d)}</strong>
                  <span className="c-acao">Ver e aprovar</span>
                </div>
              </Link>
            ))}
          </section>
        )}

        {mensagens.map((m) => (
          <section key={m.id} className="c-bloco c-mensagem">
            <h2>Mensagem pronta pra você enviar</h2>
            {m.contexto && <span className="c-rotulo">{m.contexto}</span>}
            <p>{m.texto}</p>
            <CopiarMensagem texto={m.texto} />
          </section>
        ))}

        {fazendo.length > 0 && (
          <section className="c-bloco">
            <h2>O que estamos fazendo</h2>
            {fazendo.map((d) => {
              const e = etapaCliente(d.status)
              const passo = ETAPAS_CLIENTE.find((x) => x.id === e)!.passo
              return (
                <div key={d.id} className="c-fazendo">
                  <div className="c-fazendo-topo"><strong>{nomeParaCliente(d)}</strong><span>{d.data_publicacao || d.entrega ? dataComDia(d.data_publicacao ?? d.entrega).split(', ')[1] : ''}</span></div>
                  <div className="c-trilho">{[1, 2, 3, 4, 5].map((k) => <i key={k} className={k <= passo ? 'on' : ''} />)}</div>
                  <span className="c-rotulo">{ETAPA_TEXTO[e]}</span>
                </div>
              )
            })}
          </section>
        )}

        <p className="c-rodape">Ficou com dúvida? Comenta direto no item, a equipe responde por aqui.</p>
      </div>
    </main>
  )
}
