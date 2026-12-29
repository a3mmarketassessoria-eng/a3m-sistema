// Tipos e rótulos compartilhados entre a visão do time e o link da cliente.

export type Status =
  | 'direcionamento_criativo'
  | 'aguardando_material'
  | 'copy'
  | 'aprovacao_copy'
  | 'design'
  | 'para_aprovacao'
  | 'aprovado_cliente'
  | 'aprovado'
  | 'publicado'

export type Formato = 'reels' | 'carrossel' | 'post' | 'stories' | 'arte' | 'outro'
export type Prioridade = 'alta' | 'media' | 'baixa'

export type Cliente = {
  id: string
  nome: string
  link_token: string
  link_ativo: boolean
  cor_fundo: string
  cor_texto: string
  cor_destaque: string
  fase_trilha: string
  ativo: boolean
  downloads_no_link?: boolean
}

export type Perfil = { id: string; nome: string; papel: 'admin' | 'equipe' }

export type Demanda = {
  id: string
  cliente_id: string
  titulo: string
  tema?: string
  formato: Formato
  status: Status
  prioridade: Prioridade
  responsavel_id: string | null
  responsavel_externo: string
  clickup_id: string | null
  entrega: string | null
  data_publicacao: string | null
  brief: string
  legenda: string
  link_cru: string
  link_editado: string
  video_drive?: string
  roteiro: string
  referencia: string
  tags: string[]
  capa_caminho: string | null
  visivel_cliente: boolean
  criado_em: string
  atualizado_em: string
}

export type Midia = {
  id: string
  demanda_id: string
  tipo: 'video' | 'imagem'
  caminho: string
  capa_caminho: string | null
  ordem: number
  versao: number
  atual: boolean
  nome_original: string | null
  criado_em: string
}

export type Comentario = {
  id: string
  demanda_id: string
  autor: 'equipe' | 'cliente' | 'sistema'
  autor_nome: string
  texto: string
  interno: boolean
  criado_em: string
}

// Ordem e rótulos iguais ao "Espaço das demandas" do ClickUp, com as mesmas cores.
export const STATUS: { id: Status; nome: string; cor: string; texto: string }[] = [
  { id: 'direcionamento_criativo', nome: 'Direcionamento criativo', cor: '#87909E', texto: '#FFFFFF' },
  { id: 'aguardando_material', nome: 'Aguardando material', cor: '#A18072', texto: '#FFFFFF' },
  { id: 'copy', nome: 'Copy', cor: '#1090E0', texto: '#FFFFFF' },
  { id: 'aprovacao_copy', nome: 'Para aprovação de copy', cor: '#3E63DD', texto: '#FFFFFF' },
  { id: 'design', nome: 'Design', cor: '#FFC53D', texto: '#0D0E10' },
  { id: 'para_aprovacao', nome: 'Para aprovação', cor: '#F76808', texto: '#FFFFFF' },
  { id: 'aprovado_cliente', nome: 'Aprovado', cor: '#3DD68C', texto: '#0D0E10' },
  { id: 'aprovado', nome: 'Feito', cor: '#12A594', texto: '#FFFFFF' },
  { id: 'publicado', nome: 'Publicado', cor: '#008844', texto: '#FFFFFF' },
]
export const statusInfo = (s: Status) => STATUS.find((x) => x.id === s)!

// "arte" saiu: thumb de YouTube, banner de site ou de página entram em "Outro".
export const FORMATOS: { id: Formato; nome: string; dica?: string }[] = [
  { id: 'reels', nome: 'Reels' },
  { id: 'carrossel', nome: 'Carrossel' },
  { id: 'post', nome: 'Post estático' },
  { id: 'stories', nome: 'Stories' },
  { id: 'outro', nome: 'Outro', dica: 'thumb de YouTube, banner de site, capa de página' },
]
export const formatoNome = (f: Formato) => (f === 'arte' ? 'Outro' : FORMATOS.find((x) => x.id === f)?.nome ?? f)
export const formatoOpcao = (f: (typeof FORMATOS)[number]) => (f.dica ? `${f.nome} (${f.dica})` : f.nome)

export const PRIORIDADES: { id: Prioridade; nome: string; cor: string }[] = [
  { id: 'alta', nome: 'Alta', cor: '#B4471F' },
  { id: 'media', nome: 'Média', cor: '#8A6D1F' },
  { id: 'baixa', nome: 'Baixa', cor: '#5A6352' },
]
export const prioridadeInfo = (p: Prioridade) => PRIORIDADES.find((x) => x.id === p)!

// O que a cliente vê: cinco etapas em linguagem simples.
export type EtapaCliente = 'roteiro' | 'criacao' | 'aprovar' | 'agendado' | 'publicado'
export const ETAPAS_CLIENTE: { id: EtapaCliente; nome: string; passo: number }[] = [
  { id: 'publicado', nome: 'Publicados', passo: 5 },
  { id: 'agendado', nome: 'Agendados', passo: 4 },
  { id: 'aprovar', nome: 'Para você aprovar', passo: 3 },
  { id: 'criacao', nome: 'Em criação e edição', passo: 2 },
  { id: 'roteiro', nome: 'Em roteiro', passo: 1 },
]
export function etapaCliente(s: Status): EtapaCliente {
  if (s === 'publicado') return 'publicado'
  if (s === 'aprovado' || s === 'aprovado_cliente') return 'agendado'
  if (s === 'para_aprovacao') return 'aprovar'
  if (s === 'design') return 'criacao'
  return 'roteiro'
}
export const ETAPA_TEXTO: Record<EtapaCliente, string> = {
  roteiro: 'Roteiro sendo escrito',
  criacao: 'Em design e edição',
  aprovar: 'Esperando sua aprovação',
  agendado: 'Aprovado e agendado',
  publicado: 'Publicado',
}

export const iniciais = (nome: string) =>
  nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')

export function dataCurta(iso: string | null) {
  if (!iso) return 'Sem data'
  const [a, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}`
}

export function dataComDia(iso: string | null) {
  if (!iso) return 'Sem data'
  const d = new Date(iso.slice(0, 10) + 'T12:00:00')
  const dia = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()]
  return `${dia}, ${dataCurta(iso)}`
}

export function quando(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
}

// ---------------------------------------------------------------- gestão do cliente
export const FASES_TRILHA = ['Posicionamento', 'Presença', 'Conversão', 'Retenção', 'Amplificação'] as const
export type Fase = (typeof FASES_TRILHA)[number]

// Cada fase tem o farol do diagnóstico mensal. A cor pode mudar a cada mês: uma fase verde pode voltar a amarelo.
export type Farol = 'verde' | 'amarelo' | 'vermelho' | 'sem_dado'
export type FaseCliente = { fase: Fase; farol: Farol; leitura: string; ciclo: string; objetivo: string }
export const FAROIS: { id: Farol; nome: string; sentido: string; cor: string }[] = [
  { id: 'verde', nome: 'Verde', sentido: 'no caminho', cor: '#3E8E5A' },
  { id: 'amarelo', nome: 'Amarelo', sentido: 'atenção', cor: '#D4A017' },
  { id: 'vermelho', nome: 'Vermelho', sentido: 'crítico', cor: '#C0392B' },
  { id: 'sem_dado', nome: 'Sem dado', sentido: 'ainda não medido', cor: '#A8ADA3' },
]
export const farolInfo = (f: Farol) => FAROIS.find((x) => x.id === f) ?? FAROIS[3]!

// O que entra em cada fase: a primeira linha é para o time, a segunda é o que a cliente lê.
export const SOBRE_FASE: Record<Fase, { time: string; cliente: string }> = {
  'Posicionamento': { time: 'Diagnóstico, posicionamento, tom de voz e identidade da marca.', cliente: 'Quem você é, para quem você fala e como a sua marca se comunica.' },
  'Presença': { time: 'Conteúdo: estratégia, calendários e captações. Volta todo mês, porque todo mês tem conteúdo novo.', cliente: 'O seu conteúdo: a estratégia, o calendário e o que vai ao ar.' },
  'Conversão': { time: 'Estratégias de venda: o que vamos fazer e quais são os objetivos. Cada campanha nova volta para cá.', cliente: 'As estratégias para transformar conversas em vendas.' },
  'Retenção': { time: 'Vender de novo para quem já é cliente: recompra, planos, relacionamento.', cliente: 'Como fazer quem já é cliente voltar e continuar com você.' },
  'Amplificação': { time: 'Outros canais para vender mais: parcerias, lives, workshops, eventos.', cliente: 'Novos canais para a sua marca: parcerias, lives, workshops.' },
}

// Completa as cinco fases (quem não tem linha no banco aparece como "a iniciar").
export function completarFases(linhas: { fase: string; farol?: string; leitura?: string; ciclo?: string; objetivo?: string }[] | null): FaseCliente[] {
  return FASES_TRILHA.map((f) => {
    const l = (linhas ?? []).find((x) => x.fase === f)
    return { fase: f, farol: (l?.farol as Farol) ?? 'sem_dado', leitura: l?.leitura ?? '', ciclo: l?.ciclo ?? '', objetivo: l?.objetivo ?? '' }
  })
}

// Próximo foco, como no Método Trilha: o primeiro estágio que não está verde.
export function faseEmFoco(fases: FaseCliente[]): FaseCliente {
  return fases.find((f) => f.farol !== 'verde') ?? fases[fases.length - 1]!
}

// Separa o objetivo em resumo (sempre aberto) e o resto (recolhido), na primeira linha com ---.
export function dividirTexto(texto: string) {
  const [resumo, ...resto] = texto.trim().split(/\n\s*-{3,}\s*\n/)
  return { resumo: (resumo ?? '').trim(), resto: resto.join('\n\n').trim() }
}

export type CategoriaGestao = 'trilha' | 'onboarding' | 'documentacao' | 'acompanhamento'
export type StatusGestao = 'a_iniciar' | 'em_andamento' | 'aguardando_cliente' | 'aguardando_interno' | 'em_risco' | 'concluido' | 'cancelado'
export type ItemGestao = { id: string; cliente_id: string; categoria: CategoriaGestao; titulo: string; nota: string; prazo: string | null; status: StatusGestao; pai_id: string | null; responsavel_externo: string; clickup_id: string | null; fase: Fase | null }

// Mesmos status e cores da lista "Gestão do cliente" no ClickUp.
export const STATUS_GESTAO: { id: StatusGestao; nome: string; fundo: string; texto: string }[] = [
  { id: 'a_iniciar', nome: 'A iniciar', fundo: '#ECEEE6', texto: '#4A5243' },
  { id: 'em_andamento', nome: 'Em andamento', fundo: '#E6E4FB', texto: '#3F37A8' },
  { id: 'aguardando_cliente', nome: 'Aguardando cliente', fundo: '#FBE7DA', texto: '#9A3D12' },
  { id: 'aguardando_interno', nome: 'Aguardando interno', fundo: '#FBF1D6', texto: '#7A5A0A' },
  { id: 'em_risco', nome: 'Em risco', fundo: '#F6DEDE', texto: '#9B2226' },
  { id: 'concluido', nome: 'Concluído', fundo: '#E3EFE6', texto: '#1F6B45' },
  { id: 'cancelado', nome: 'Cancelado', fundo: '#ECEEE6', texto: '#5A6352' },
]
export const statusGestaoInfo = (s: StatusGestao) => STATUS_GESTAO.find((x) => x.id === s)!

// Categoria ficou só como registro de origem. A tela organiza por fase; sem fase é o Ciclo mensal.
export const CATEGORIAS_GESTAO: { id: CategoriaGestao; nome: string }[] = [
  { id: 'trilha', nome: 'Etapas do Método Trilha' },
  { id: 'documentacao', nome: 'Ciclo mensal e documentação' },
  { id: 'acompanhamento', nome: 'Acompanhamento' },
  { id: 'onboarding', nome: 'Onboarding' },
]

// Nome do responsável: quem tem login aqui, senão o nome que veio do ClickUp.
export function nomeResponsavel(d: { responsavel_id: string | null; responsavel_externo?: string }, pessoas: Map<string, string>) {
  if (d.responsavel_id) return pessoas.get(d.responsavel_id) ?? ''
  return d.responsavel_externo ?? ''
}

// Como o material aparece e sobe em cada tipo de conteúdo (card interno e link da cliente).
export type LayoutFormato = {
  capaSeparada: boolean // só o Reels tem capa à parte; nos outros a capa é o primeiro item
  aceita: 'video' | 'imagem' | 'ambos'
  multiplos: boolean
  proporcao: string // CSS aspect-ratio
  rotulo: string
  vazio: string
  botao: string
  dica: string
  primeiro?: string // rótulo do primeiro item (ex.: capa do carrossel)
}
const LAYOUT_OUTRO: LayoutFormato = {
  capaSeparada: false, aceita: 'ambos', multiplos: true, proporcao: 'auto', rotulo: 'Arquivos', vazio: 'Nenhum arquivo ainda',
  botao: 'Subir arquivos', dica: 'Thumb, banner ou capa de página, já no tamanho final.',
}
export const LAYOUT: Record<Formato, LayoutFormato> = {
  reels: { capaSeparada: true, aceita: 'video', multiplos: false, proporcao: '9 / 16', rotulo: 'Vídeo', vazio: 'Nenhum vídeo ainda', botao: 'Subir vídeo', dica: '' },
  carrossel: {
    capaSeparada: false, aceita: 'imagem', multiplos: true, proporcao: '4 / 5', rotulo: 'Slides do carrossel', vazio: 'Nenhum slide ainda',
    botao: 'Subir slides', dica: 'Selecione todos os slides de uma vez. A ordem segue o nome do arquivo (01, 02, 03...). O primeiro slide é a capa.', primeiro: 'capa',
  },
  post: { capaSeparada: false, aceita: 'imagem', multiplos: false, proporcao: '4 / 5', rotulo: 'Arte do post', vazio: 'Nenhuma arte ainda', botao: 'Subir arte', dica: 'Uma imagem no formato do feed (4:5 ou 1:1).' },
  stories: {
    capaSeparada: false, aceita: 'ambos', multiplos: true, proporcao: '9 / 16', rotulo: 'Telas dos stories', vazio: 'Nenhuma tela ainda',
    botao: 'Subir telas', dica: 'Imagens ou vídeos verticais (9:16). A ordem segue o nome do arquivo.',
  },
  outro: LAYOUT_OUTRO,
  arte: LAYOUT_OUTRO,
}
export const layoutDe = (f: Formato) => LAYOUT[f] ?? LAYOUT_OUTRO

// Nome que a cliente vê no link: o tema, quando existe; senão, o título interno.
export const nomeParaCliente = (d: { titulo: string; tema?: string | null }) => d.tema?.trim() || d.titulo

// Vídeo guardado no Drive: tira o id do arquivo do link e monta o player do próprio Drive.
// Funciona com links /file/d/ID e ?id=ID. Pasta não serve: precisa ser o link do arquivo.
export function idArquivoDrive(url: string | null | undefined): string | null {
  if (!url || url.includes('/folders/')) return null
  const m = url.match(/\/file\/d\/([\w-]{10,})/) ?? url.match(/[?&]id=([\w-]{10,})/)
  return m ? m[1]! : null
}
export const playerDrive = (id: string) => `https://drive.google.com/file/d/${id}/preview`
export const baixarDrive = (id: string) => `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`

// Aprovado pela cliente, agendado ou já publicado: pode ir para "Pronto para postar".
export const PRONTO_PARA_POSTAR: Status[] = ['aprovado_cliente', 'aprovado', 'publicado']
export const LIMITE_ENVIO_MB = 50
