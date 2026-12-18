import Link from 'next/link'
import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import CabecalhoCliente from '@/components/CabecalhoCliente'
import BotaoSalvar from '@/components/BotaoSalvar'
import CopiarLink from '@/components/CopiarLink'
import ReviewSemana from '@/components/ReviewSemana'
import {
  AREAS, STATUS_COMBINADO, dm, hojeLocal, rascunhoReview, rotuloSemana, segundaDe, somarDias, type Combinado,
} from '@/lib/semana'
import {
  apagarCombinado, criarCombinado, mudarStatusCombinado, salvarNorte, salvarResultado, salvarReview,
} from '../../../semana-actions'

export default async function SemanaCliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ s?: string }> }) {
  const { id } = await params
  const sp = await searchParams
  const db = await supabaseServidor()
  const { data: cliente } = await db.from('clientes').select('*').eq('id', id).single()
  if (!cliente) notFound()

  const atual = segundaDe(hojeLocal())
  // Na segunda, o review é da semana que acabou: abre nela por padrão.
  const padrao = somarDias(atual, -7)
  const semana = sp.s && /^\d{4}-\d{2}-\d{2}$/.test(sp.s) ? segundaDe(sp.s) : padrao
  const proxima = somarDias(semana, 7)

  const [{ data: daSemana }, { data: abertosAntes }, { data: daProxima }, { data: review }] = await Promise.all([
    db.from('combinados').select('*').eq('cliente_id', id).eq('semana', semana).order('area').order('prazo', { nullsFirst: false }).order('criado_em'),
    db.from('combinados').select('*').eq('cliente_id', id).lt('semana', semana).in('status', ['pendente', 'nao_feito']).order('semana'),
    db.from('combinados').select('*').eq('cliente_id', id).eq('semana', proxima).order('prazo', { nullsFirst: false }),
    db.from('revisoes_semana').select('*').eq('cliente_id', id).eq('semana', semana).maybeSingle(),
  ])
  const lista = (daSemana ?? []) as Combinado[]
  const antes = (abertosAntes ?? []) as Combinado[]
  const prox = (daProxima ?? []) as Combinado[]
  const rascunho = rascunhoReview({ contato: cliente.contato_nome, semana, daSemana: lista, abertosAntes: antes, proxima: prox, norte: cliente })
  const base = `/app/clientes/${id}/semana`
  const oculto = { type: 'hidden' as const, name: 'cliente_id', value: id }

  const contagem = (lado: 'cliente' | 'a3m') => {
    const l = lista.filter((c) => c.lado === lado)
    return { feito: l.filter((c) => c.status === 'feito').length, total: l.length }
  }

  const Item = ({ c, antigo }: { c: Combinado; antigo?: boolean }) => (
    <div className={`combinado ${STATUS_COMBINADO.find((s) => s.id === c.status)?.classe}`}>
      <div className="combinado-topo">
        <div>
          <strong>{c.titulo}</strong>
          {(c.prazo || antigo) && <span className="combinado-meta">{antigo ? `semana de ${dm(c.semana)}` : ''}{antigo && c.prazo ? ' · ' : ''}{c.prazo ? `até ${dm(c.prazo)}` : ''}</span>}
          {c.detalhe && <p>{c.detalhe}</p>}
        </div>
        <form action={apagarCombinado}><input {...oculto} /><input type="hidden" name="id" value={c.id} /><button className="link-discreto" aria-label="Apagar">×</button></form>
      </div>
      <div className="combinado-status">
        {STATUS_COMBINADO.map((s) => (
          <form key={s.id} action={mudarStatusCombinado}>
            <input {...oculto} /><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value={s.id} />
            <button className={`chip-status ${s.classe}${c.status === s.id ? ' on' : ''}`} aria-pressed={c.status === s.id}>{s.nome}</button>
          </form>
        ))}
      </div>
      <form action={salvarResultado} className="combinado-resultado">
        <input {...oculto} /><input type="hidden" name="id" value={c.id} />
        <input name="resultado" defaultValue={c.resultado} placeholder="O que aconteceu? (opcional)" />
        <button className="btn btn-mini">Salvar</button>
      </form>
      {c.origem && <span className="combinado-origem">{c.origem}</span>}
    </div>
  )

  const Coluna = ({ lado, titulo }: { lado: 'cliente' | 'a3m'; titulo: string }) => {
    const l = lista.filter((c) => c.lado === lado)
    const a = antes.filter((c) => c.lado === lado)
    const n = contagem(lado)
    return (
      <section className="painel bloco coluna-semana">
        <h2>{titulo} <small>{n.feito} de {n.total} feitos</small></h2>
        {a.length > 0 && (
          <div className="semana-grupo">
            <span className="material-rotulo">Em aberto de semanas anteriores</span>
            {a.map((c) => <Item key={c.id} c={c} antigo />)}
          </div>
        )}
        {AREAS.map((ar) => {
          const g = l.filter((c) => c.area === ar.id)
          if (!g.length) return null
          return (
            <div key={ar.id} className="semana-grupo">
              <span className="material-rotulo">{ar.nome}</span>
              {g.map((c) => <Item key={c.id} c={c} />)}
            </div>
          )
        })}
        {l.length === 0 && a.length === 0 && <p className="vazio-texto">Nada combinado nesta semana.</p>}
        <details className="novo-combinado">
          <summary>+ Adicionar</summary>
          <form action={criarCombinado}>
            <input {...oculto} /><input type="hidden" name="semana" value={semana} /><input type="hidden" name="lado" value={lado} />
            <input name="titulo" placeholder={lado === 'a3m' ? 'Como vai aparecer para a cliente (ex.: O roteiro do Reel do vale)' : 'O que foi pedido (ex.: Gravar o Reel do vale)'} required />
            <textarea name="detalhe" rows={2} placeholder="Detalhe (opcional)" />
            <div className="linha-form">
              <select name="area" defaultValue="conteudo">{AREAS.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>
              <input type="date" name="prazo" />
              <input name="origem" placeholder="De onde veio (opcional)" />
            </div>
            <BotaoSalvar texto="Adicionar" />
          </form>
        </details>
      </section>
    )
  }

  return (
    <div className="pagina">
      <CabecalhoCliente cliente={cliente} aba="semana" />

      <div className="semana-nav">
        <Link className="btn" href={`${base}?s=${somarDias(semana, -7)}`}>‹ Semana anterior</Link>
        <div className="semana-titulo">
          <span className="sobretitulo">{semana === atual ? 'Semana atual' : semana === padrao ? 'Semana que passou' : 'Semana'}</span>
          <strong>{rotuloSemana(semana)}</strong>
        </div>
        <Link className="btn" href={`${base}?s=${proxima}`}>Próxima semana ›</Link>
      </div>

      <div className="grade-semana">
        <Coluna lado="cliente" titulo={`O que pedimos para ${cliente.contato_nome || 'a cliente'}`} />
        <Coluna lado="a3m" titulo="O que ficou com a A3M" />
      </div>

      <section className="painel bloco">
        <h2>Review da semana <small>mensagem de segunda, com a visão estratégica</small></h2>
        <details className="norte" open={!cliente.meta}>
          <summary>Norte da conta: meta, porquê e foco do momento{cliente.meta ? '' : ' (preencha para a mensagem abrir pela estratégia)'}</summary>
          <form action={salvarNorte} className="form-base">
            <input {...oculto} />
            <div className="form-base-linha">
              <label>Nome de quem recebe<input name="contato_nome" defaultValue={cliente.contato_nome} placeholder="Isabelle" /></label>
              <label>Onde combinamos<input name="meta_referencia" defaultValue={cliente.meta_referencia} placeholder="no planejamento de 2027" /></label>
            </div>
            <label>A meta<input name="meta" defaultValue={cliente.meta} placeholder="chegar a R$ 10 mil por mês, de forma estável, em 2027" /></label>
            <label>Por que essa meta importa<textarea name="meta_porque" rows={2} defaultValue={cliente.meta_porque} placeholder="O que ela destrava para a cliente e qual é o caminho." /></label>
            <label>Foco do momento<textarea name="foco_atual" rows={2} defaultValue={cliente.foco_atual} placeholder="O passo deste mês rumo à meta." /></label>
            <label>Pergunta dos números<textarea name="pergunta_numeros" rows={2} defaultValue={cliente.pergunta_numeros} placeholder="O que ela precisa te contar para medir o quanto falta." /></label>
            <label>Estratégia no link da cliente<textarea name="estrategia" rows={10} defaultValue={cliente.estrategia ?? ''} placeholder={'Aparece no link, acima de "Precisa de você". Aceita markdown (## título, - lista, **negrito**).\nO que vier antes de uma linha com --- fica sempre aberto; o resto fica em "Ver a estratégia completa".'} /></label>
            <BotaoSalvar texto="Salvar norte da conta" />
          </form>
        </details>
        {prox.length > 0 && <p className="nota">A parte "para essa semana" usa o que já está combinado na semana de {rotuloSemana(proxima)}.</p>}
        <form action={salvarReview} className="form-base review-form">
          <input {...oculto} /><input type="hidden" name="semana" value={semana} />
          <ReviewSemana rascunho={rascunho} />
          <div className="acoes-linha">
            <BotaoSalvar texto="Salvar esta versão" />
            <button className="btn" name="enviada" value="1">Salvar e marcar como enviada</button>
          </div>
        </form>
        <p className="nota">A mensagem é refeita sozinha a cada status que você marca. O que você escrever à mão vale até o próximo clique, então ajuste o texto por último.</p>
        {review?.mensagem && (
          <details className="review-salvo">
            <summary>Versão salva{review.enviada_em ? `, enviada em ${new Date(review.enviada_em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}` : ''}</summary>
            <p className="review-texto">{review.mensagem}</p>
            <CopiarLink link={review.mensagem} rotulo="Copiar versão salva" />
          </details>
        )}
      </section>
    </div>
  )
}
