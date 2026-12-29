import Link from 'next/link'
import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import {
  FAROIS, FASES_TRILHA, SOBRE_FASE, STATUS_GESTAO, completarFases, dataComDia, faseEmFoco,
  farolInfo, statusGestaoInfo, type ItemGestao,
} from '@/lib/tipos'
import CabecalhoCliente from '@/components/CabecalhoCliente'
import SelectEnvia from '@/components/SelectEnvia'
import BotaoSalvar from '@/components/BotaoSalvar'
import {
  alternarDownloads, alternarLink, alternarMensagem, alterarTarefa, apagarItemGestao, apagarMensagem, apagarTarefa,
  criarItemGestao, criarMensagem, criarTarefa, definirFarolFase, moverItemFase, mudarStatusGestao, novoLink,
  salvarLeituraFase, salvarObjetivoFase,
} from '../../../gestao-actions'

type Tarefa = { id: string; titulo: string; detalhe: string; prazo: string | null; feita: boolean; visivel: boolean; origem: string; comentarios_tarefa: { id: string; autor_nome: string; texto: string }[] }
type Mensagem = { id: string; contexto: string; texto: string; ativa: boolean }

// "Ciclo mensal" é o item sem fase: diagnóstico de saúde, reunião mensal, o que atravessa todas as fases.
const OPCOES_FASE = [...FASES_TRILHA.map((f) => ({ id: f, nome: f })), { id: '', nome: 'Ciclo mensal' }]

export default async function GestaoCliente({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ fase?: string }>
}) {
  const { id } = await params
  const { fase: pedida } = await searchParams
  const db = await supabaseServidor()
  const { data: cliente } = await db.from('clientes').select('*').eq('id', id).single()
  if (!cliente) notFound()
  const [{ data: tarefas }, { data: mensagens }, { data: itens }, { data: fasesDb }] = await Promise.all([
    db.from('tarefas_cliente').select('*, comentarios_tarefa(id, autor_nome, texto)').eq('cliente_id', id).order('feita').order('prazo', { nullsFirst: false }),
    db.from('mensagens_prontas').select('*').eq('cliente_id', id).order('criado_em', { ascending: false }),
    db.from('itens_gestao').select('*').eq('cliente_id', id).order('prazo', { nullsFirst: false }).order('criado_em'),
    db.from('fases_cliente').select('fase, farol, leitura, ciclo, objetivo').eq('cliente_id', id),
  ])
  const lista = (itens ?? []) as ItemGestao[]
  const oculto = { type: 'hidden' as const, name: 'cliente_id', value: id }
  const fases = completarFases(fasesDb)
  const aberta = fases.find((f) => f.fase === pedida) ?? faseEmFoco(fases)
  const daFase = lista.filter((i) => i.fase === aberta.fase)
  const semFase = lista.filter((i) => !i.fase)

  // Lista de itens com pai e filhos, status, fase e apagar. Serve para as fases e para as outras seções.
  const Itens = ({ doTipo }: { doTipo: ItemGestao[] }) => (
    <>
      {doTipo.filter((i) => !i.pai_id || !doTipo.some((p) => p.id === i.pai_id)).flatMap((pai) => [pai, ...doTipo.filter((f) => f.pai_id === pai.id)]).map((it) => {
        const st = statusGestaoInfo(it.status)
        return (
          <div key={it.id} className={it.pai_id && doTipo.some((p) => p.id === it.pai_id) ? 'linha-item filho' : doTipo.some((f) => f.pai_id === it.id) ? 'linha-item pai' : 'linha-item'}>
            <div className="linha-texto">
              <strong>{it.titulo}</strong>
              <span>{[it.prazo ? dataComDia(it.prazo) : '', it.responsavel_externo, it.nota].filter(Boolean).join(' · ')}</span>
            </div>
            <form key={`f-${it.id}-${it.fase ?? ""}`} action={moverItemFase} className="fase-item">
              <input {...oculto} /><input type="hidden" name="id" value={it.id} />
              <SelectEnvia name="fase" defaultValue={it.fase ?? ''} opcoes={OPCOES_FASE} rotulo={`Fase de ${it.titulo}`} />
            </form>
            <form key={`s-${it.id}-${it.status}`} action={mudarStatusGestao} className="status-gestao" style={{ background: st.fundo, color: st.texto }}>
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
    </>
  )

  const FormCiclo = () => (
    <form action={criarItemGestao} className="form-novo">
      <input {...oculto} /><input type="hidden" name="categoria" value="documentacao" />
      <label className="largo">Novo item<input name="titulo" required placeholder="Diagnóstico de saúde · 01/12 a 31/12" /></label>
      <label>Prazo<input type="date" name="prazo" /></label>
      <label>Nota<input name="nota" /></label>
      <div className="largo acoes-fim"><BotaoSalvar texto="Adicionar" /></div>
    </form>
  )

  return (
    <div className="pagina">
      <CabecalhoCliente cliente={cliente} aba="gestao" />

      <section className="painel bloco">
        <h2>Método Trilha <small>clique numa fase para ver só o que é dela · o farol, a leitura e o objetivo aparecem no link da cliente</small></h2>
        <div className="trilha">
          {fases.map((f) => (
            <Link key={f.fase} href={`?fase=${encodeURIComponent(f.fase)}`} scroll={false}
              className={`trilha-etapa${f.fase === aberta.fase ? ' aberta' : ''}`} aria-current={f.fase === aberta.fase ? 'true' : undefined}>
              <strong><i className="farol-ponto" style={{ background: farolInfo(f.farol).cor }} aria-hidden="true" />{f.fase}</strong>
              <span>{farolInfo(f.farol).nome}{f.ciclo ? ` · ${f.ciclo}` : ''}</span>
            </Link>
          ))}
        </div>
        <p className="nota legenda-farol">{FAROIS.map((f) => `${f.nome}: ${f.sentido}`).join(' · ')}. Atualize a cada diagnóstico mensal.</p>

        <div className="fase-painel">
          <div className="fase-topo">
            <div>
              <h3>{aberta.fase}</h3>
              <p className="nota">{SOBRE_FASE[aberta.fase].time}</p>
            </div>
            <form action={definirFarolFase} className="status-fase" style={{ borderColor: farolInfo(aberta.farol).cor }}>
              <input {...oculto} /><input type="hidden" name="fase" value={aberta.fase} />
              <SelectEnvia key={`${aberta.fase}-${aberta.farol}`} name="farol" defaultValue={aberta.farol} opcoes={FAROIS} rotulo={`Farol da fase ${aberta.fase}`} />
            </form>
          </div>

          <form action={salvarLeituraFase} className="form-base leitura-fase">
            <input {...oculto} /><input type="hidden" name="fase" value={aberta.fase} />
            <div className="form-base-linha">
              <label>Ciclo do diagnóstico<input key={`c-${aberta.fase}`} name="ciclo" defaultValue={aberta.ciclo} placeholder="28/10 a 30/11" /></label>
            </div>
            <label>Leitura do farol <small>o que foi feito e o que precisa melhorar · a cliente lê no link</small>
              <textarea key={`l-${aberta.fase}`} name="leitura" rows={3} defaultValue={aberta.leitura} placeholder="Ex.: Alcance cresceu, mas o calendário saiu pela metade. Próximo passo: fechar as captações." />
            </label>
            <BotaoSalvar texto="Salvar leitura" />
          </form>

          <details className="fase-objetivo" open={!aberta.objetivo}>
            <summary>{aberta.objetivo ? 'Editar objetivo e estratégia da fase' : 'Escrever objetivo e estratégia da fase'} <small>a cliente lê no link</small></summary>
            <form action={salvarObjetivoFase} className="form-base">
              <input {...oculto} /><input type="hidden" name="fase" value={aberta.fase} />
              <textarea key={aberta.fase} name="objetivo" rows={12} defaultValue={aberta.objetivo}
                placeholder={'O que a gente vai fazer nesta fase e quais são os objetivos. Aceita markdown (## título, - lista, **negrito**).\nO que vier antes de uma linha com --- fica sempre aberto no link; o resto fica em "Ver tudo".'} />
              <BotaoSalvar texto="Salvar objetivo da fase" />
            </form>
          </details>

          <h4 className="fase-subtitulo">Itens desta fase <small>só o time vê</small></h4>
          <Itens doTipo={daFase} />
          {daFase.length === 0 && <p className="vazio-p">Nenhum item nesta fase ainda.</p>}
          <form action={criarItemGestao} className="form-novo">
            <input {...oculto} /><input type="hidden" name="categoria" value="documentacao" /><input type="hidden" name="fase" value={aberta.fase} />
            <label className="largo">Novo item em {aberta.fase}<input name="titulo" required /></label>
            <label>Prazo<input type="date" name="prazo" /></label>
            <label>Nota<input name="nota" /></label>
            <div className="largo acoes-fim"><BotaoSalvar texto="Adicionar" /></div>
          </form>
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

      {semFase.length > 0 ? (
        <section className="painel bloco">
          <h2>Ciclo mensal <small>o que vale para todas as fases: diagnóstico de saúde, reunião mensal</small></h2>
          <Itens doTipo={semFase} />
          <details className="fase-objetivo">
            <summary>Adicionar ao ciclo mensal</summary>
            <FormCiclo />
          </details>
        </section>
      ) : (
        <details className="painel bloco ciclo-vazio">
          <summary>Adicionar ao ciclo mensal <small>diagnóstico de saúde, reunião mensal, o que vale para todas as fases</small></summary>
          <FormCiclo />
        </details>
      )}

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
        <h3>Pronto para postar</h3>
        <p className="nota">
          {cliente.downloads_no_link
            ? 'Ligado. O link mostra o que a cliente aprovou, com o vídeo e a pasta do Drive para baixar e a legenda para copiar. O vídeo e a pasta precisam estar compartilhados como "qualquer pessoa com o link".'
            : 'Desligado. Ligue para clientes que postam o próprio conteúdo: o link passa a mostrar o que ela aprovou, com os arquivos para baixar e a legenda para copiar.'}
        </p>
        <div className="acoes">
          <form action={alternarDownloads}>
            <input {...oculto} /><input type="hidden" name="ativo" value={String(!cliente.downloads_no_link)} />
            <BotaoSalvar texto={cliente.downloads_no_link ? 'Desligar' : 'Ligar'} />
          </form>
        </div>
      </section>
    </div>
  )
}
