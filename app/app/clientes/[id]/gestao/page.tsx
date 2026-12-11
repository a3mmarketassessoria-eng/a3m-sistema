import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { CATEGORIAS_GESTAO, FASES_TRILHA, STATUS_GESTAO, dataComDia, statusGestaoInfo, type ItemGestao } from '@/lib/tipos'
import CabecalhoCliente from '@/components/CabecalhoCliente'
import SelectEnvia from '@/components/SelectEnvia'
import BotaoSalvar from '@/components/BotaoSalvar'
import {
  alternarLink, alternarMensagem, alterarTarefa, apagarItemGestao, apagarMensagem, apagarTarefa,
  criarItemGestao, criarMensagem, criarTarefa, definirFase, mudarStatusGestao, novoLink,
} from '../../../gestao-actions'

type Tarefa = { id: string; titulo: string; detalhe: string; prazo: string | null; feita: boolean; visivel: boolean; origem: string; comentarios_tarefa: { id: string; autor_nome: string; texto: string }[] }
type Mensagem = { id: string; contexto: string; texto: string; ativa: boolean }

export default async function GestaoCliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = await supabaseServidor()
  const { data: cliente } = await db.from('clientes').select('*').eq('id', id).single()
  if (!cliente) notFound()
  const [{ data: tarefas }, { data: mensagens }, { data: itens }] = await Promise.all([
    db.from('tarefas_cliente').select('*, comentarios_tarefa(id, autor_nome, texto)').eq('cliente_id', id).order('feita').order('prazo', { nullsFirst: false }),
    db.from('mensagens_prontas').select('*').eq('cliente_id', id).order('criado_em', { ascending: false }),
    db.from('itens_gestao').select('*').eq('cliente_id', id).order('prazo', { nullsFirst: false }).order('criado_em'),
  ])
  const faseAtual = FASES_TRILHA.indexOf(cliente.fase_trilha as (typeof FASES_TRILHA)[number])
  const lista = (itens ?? []) as ItemGestao[]
  const oculto = { type: 'hidden' as const, name: 'cliente_id', value: id }

  return (
    <div className="pagina">
      <CabecalhoCliente cliente={cliente} aba="gestao" />

      <section className="painel bloco">
        <h2>Fase no Método Trilha</h2>
        <div className="trilha">
          {FASES_TRILHA.map((f, i) => (
            <form key={f} action={definirFase}>
              <input {...oculto} />
              <input type="hidden" name="fase" value={f} />
              <button className={`trilha-etapa${i === faseAtual ? ' atual' : i < faseAtual ? ' feita' : ''}`} aria-pressed={i === faseAtual}>
                <strong>{f}</strong>
                <span>{i === faseAtual ? 'Fase atual' : i < faseAtual ? 'Concluída' : 'Próxima'}</span>
              </button>
            </form>
          ))}
        </div>
      </section>

      <div className="grade-gestao">
        <section className="painel bloco">
          <h2>Tarefas da cliente <small>aparecem em "Precisa de você"</small></h2>
          {((tarefas ?? []) as Tarefa[]).map((tf) => (
            <div key={tf.id} className={`linha-item${tf.visivel ? '' : ' apagado'}`}>
              <form action={alterarTarefa}>
                <input {...oculto} /><input type="hidden" name="id" value={tf.id} />
                <input type="hidden" name="campo" value="feita" /><input type="hidden" name="valor" value={String(!tf.feita)} />
                <button className={`check-p${tf.feita ? ' on' : ''}`} aria-label={tf.feita ? 'Desmarcar' : 'Marcar como feita'}>{tf.feita ? '✓' : ''}</button>
              </form>
              <div className="linha-texto">
                <strong className={tf.feita ? 'riscado' : ''}>{tf.titulo}</strong>
                <span>{[tf.prazo ? `Até ${dataComDia(tf.prazo)}` : 'Sem prazo', tf.origem, tf.visivel ? '' : 'oculta do link'].filter(Boolean).join(' · ')}</span>
                {tf.comentarios_tarefa.map((c) => <span key={c.id} className="coment-cliente">{c.autor_nome}: {c.texto}</span>)}
              </div>
              <div className="linha-acoes">
                <form action={alterarTarefa}>
                  <input {...oculto} /><input type="hidden" name="id" value={tf.id} />
                  <input type="hidden" name="campo" value="visivel" /><input type="hidden" name="valor" value={String(!tf.visivel)} />
                  <button className="link-discreto">{tf.visivel ? 'Ocultar' : 'Mostrar'}</button>
                </form>
                <form action={apagarTarefa}>
                  <input {...oculto} /><input type="hidden" name="id" value={tf.id} />
                  <button className="link-discreto">Apagar</button>
                </form>
              </div>
            </div>
          ))}
          <form action={criarTarefa} className="form-novo">
            <input {...oculto} />
            <label className="largo">Nova tarefa<input name="titulo" required placeholder="Ex.: Mandar 6 fotos do espaço" /></label>
            <label>Prazo<input type="date" name="prazo" /></label>
            <label>Origem<input name="origem" placeholder="reunião de 08/12" /></label>
            <label className="largo">Detalhe<input name="detalhe" /></label>
            <div className="largo acoes-fim"><BotaoSalvar texto="Adicionar tarefa" /></div>
          </form>
        </section>

        <section className="painel bloco">
          <h2>Mensagens prontas <small>opcional, só aparece se tiver</small></h2>
          {((mensagens ?? []) as Mensagem[]).map((m) => (
            <div key={m.id} className={`linha-item coluna${m.ativa ? '' : ' apagado'}`}>
              {m.contexto && <span className="material-rotulo">{m.contexto}</span>}
              <p className="mensagem-texto">{m.texto}</p>
              <div className="linha-acoes">
                <form action={alternarMensagem}>
                  <input {...oculto} /><input type="hidden" name="id" value={m.id} /><input type="hidden" name="ativa" value={String(!m.ativa)} />
                  <button className="link-discreto">{m.ativa ? 'Tirar do link' : 'Mostrar no link'}</button>
                </form>
                <form action={apagarMensagem}>
                  <input {...oculto} /><input type="hidden" name="id" value={m.id} />
                  <button className="link-discreto">Apagar</button>
                </form>
              </div>
            </div>
          ))}
          <form action={criarMensagem} className="form-novo">
            <input {...oculto} />
            <label className="largo">Para quem / onde<input name="contexto" placeholder="Para as clientes do plano mensal · WhatsApp" /></label>
            <label className="largo">Mensagem<textarea name="texto" rows={3} required /></label>
            <div className="largo acoes-fim"><BotaoSalvar texto="Adicionar mensagem" /></div>
          </form>
        </section>
      </div>

      <div className="grade-gestao tres">
        {CATEGORIAS_GESTAO.map((cat) => {
          const largo = cat.id === 'trilha'
          const doTipo = lista.filter((i) => i.categoria === cat.id)
          const feitos = doTipo.filter((i) => i.status === 'concluido').length
          return (
            <section key={cat.id} className={largo ? 'painel bloco largo-total' : 'painel bloco'}>
              <h2>{cat.nome} {cat.id === 'onboarding' && doTipo.length > 0 && <small>{feitos} de {doTipo.length}</small>}</h2>
              {cat.id === 'onboarding' && doTipo.length > 0 && (
                <div className="barra-fina"><div style={{ width: `${(feitos / doTipo.length) * 100}%` }} /></div>
              )}
              {doTipo.filter((i) => !i.pai_id).flatMap((pai) => [pai, ...doTipo.filter((f) => f.pai_id === pai.id)]).map((it) => {
                const st = statusGestaoInfo(it.status)
                return (
                  <div key={it.id} className={it.pai_id ? 'linha-item filho' : doTipo.some((f) => f.pai_id === it.id) ? 'linha-item pai' : 'linha-item'}>
                    <div className="linha-texto">
                      <strong>{it.titulo}</strong>
                      <span>{[it.prazo ? dataComDia(it.prazo) : '', it.responsavel_externo, it.nota].filter(Boolean).join(' · ')}</span>
                    </div>
                    <form action={mudarStatusGestao} className="status-gestao" style={{ background: st.fundo, color: st.texto }}>
                      <input {...oculto} /><input type="hidden" name="id" value={it.id} />
                      <SelectEnvia name="status" defaultValue={it.status} opcoes={STATUS_GESTAO} rotulo={`Status de ${it.titulo}`} />
                    </form>
                    <form action={apagarItemGestao}>
                      <input {...oculto} /><input type="hidden" name="id" value={it.id} />
                      <button className="link-discreto" aria-label={`Apagar ${it.titulo}`}>×</button>
                    </form>
                  </div>
                )
              })}
              {doTipo.length === 0 && <p className="vazio-p">Nada cadastrado.</p>}
              <form action={criarItemGestao} className="form-novo">
                <input {...oculto} /><input type="hidden" name="categoria" value={cat.id} />
                <label className="largo">Novo item<input name="titulo" required /></label>
                <label>Prazo<input type="date" name="prazo" /></label>
                <label>Nota<input name="nota" /></label>
                <div className="largo acoes-fim"><BotaoSalvar texto="Adicionar" /></div>
              </form>
            </section>
          )
        })}
      </div>

      <section className="painel bloco">
        <h2>Link da cliente</h2>
        <p className="nota">
          {cliente.link_ativo
            ? 'O link está ativo. Quem tiver o endereço vê a central da cliente. Se ele vazar, gere um novo: o antigo para de funcionar na hora.'
            : 'O link está desativado. A cliente vê uma página de "link indisponível".'}
        </p>
        <div className="acoes">
          <form action={alternarLink}>
            <input {...oculto} /><input type="hidden" name="ativo" value={String(!cliente.link_ativo)} />
            <BotaoSalvar texto={cliente.link_ativo ? 'Desativar link' : 'Ativar link'} />
          </form>
          <details className="confirmar">
            <summary className="btn">Gerar link novo</summary>
            <form action={novoLink}>
              <input {...oculto} />
              <span>O link atual para de funcionar e a cliente precisa receber o novo.</span>
              <button className="btn btn-escuro">Confirmar</button>
            </form>
          </details>
        </div>
      </section>
    </div>
  )
}
