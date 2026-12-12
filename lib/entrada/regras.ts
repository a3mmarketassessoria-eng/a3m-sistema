// Regras de como a IA lê um áudio ou conversa de cliente.
// A mesma regra está na skill "manda pro CRM A3M" (skills/manda-pro-crm-a3m/SKILL.md).
// Mudou aqui, muda lá.

export type TipoItem = 'tarefa_cliente' | 'tarefa_a3m' | 'duvida' | 'decisao'

export const TIPOS_ITEM: { id: TipoItem; nome: string; fundo: string; texto: string }[] = [
  { id: 'tarefa_cliente', nome: 'Tarefa da cliente', fundo: '#FBE7DA', texto: '#9A3D12' },
  { id: 'tarefa_a3m', nome: 'Tarefa da A3M', fundo: '#E3E8D8', texto: '#0A2516' },
  { id: 'duvida', nome: 'Dúvida da cliente', fundo: '#E6E4FB', texto: '#3F37A8' },
  { id: 'decisao', nome: 'Decisão', fundo: '#FBF1D6', texto: '#7A5A0A' },
]
export const tipoItemInfo = (t: TipoItem) => TIPOS_ITEM.find((x) => x.id === t) ?? TIPOS_ITEM[1]!

export type ItemIA = {
  tipo: TipoItem
  texto: string
  meta: string
  trecho: string
  prazo: string
  responsavel: string
  demanda: string
  vai_para_link: boolean
}
export type ResultadoIA = { titulo: string; resumo: string; itens: ItemIA[] }

export const ESQUEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['titulo', 'resumo', 'itens'],
  properties: {
    titulo: { type: 'string', description: 'Rótulo curto da entrada, até 6 palavras' },
    resumo: { type: 'string', description: 'Duas ou três frases com o que foi dito' },
    itens: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['tipo', 'texto', 'meta', 'trecho', 'prazo', 'responsavel', 'demanda', 'vai_para_link'],
        properties: {
          tipo: { type: 'string', enum: ['tarefa_cliente', 'tarefa_a3m', 'duvida', 'decisao'] },
          texto: { type: 'string' },
          meta: { type: 'string' },
          trecho: { type: 'string' },
          prazo: { type: 'string', description: 'AAAA-MM-DD ou vazio' },
          responsavel: { type: 'string' },
          demanda: { type: 'string', description: 'Código da demanda (D1, D2...) ou vazio' },
          vai_para_link: { type: 'boolean' },
        },
      },
    },
  },
} as const

export function instrucoes(ctx: { cliente: string; hoje: string; equipe: string[]; demandas: { codigo: string; titulo: string; status: string }[] }) {
  const lista = ctx.demandas.length
    ? ctx.demandas.map((d) => `${d.codigo}: ${d.titulo} (${d.status})`).join('\n')
    : '(nenhuma demanda em aberto)'
  return `Você organiza áudios, reuniões e conversas de WhatsApp da A3M Market, agência de marketing de Foz do Iguaçu, para o sistema interno da agência.

Cliente: ${ctx.cliente}
Hoje: ${ctx.hoje} (fuso de São Paulo)
Equipe da A3M: ${ctx.equipe.join(', ') || 'não informada'}

Demandas em aberto desta cliente:
${lista}

Leia o material e devolva só o que dá para agir. Cada item é de um destes tipos:
- tarefa_cliente: algo que a cliente precisa fazer, mandar, gravar ou decidir. vai_para_link = true.
- tarefa_a3m: algo que a equipe da A3M precisa fazer. vai_para_link = false sempre.
- duvida: pergunta da cliente que a equipe precisa responder. Em meta, escreva "Resposta sugerida: ..." quando o próprio material der a resposta. vai_para_link = false.
- decisao: algo que ficou combinado. vai_para_link = false, a não ser que seja algo que a cliente precisa ver registrado no link dela.

Regras:
1. Só o que está no material. Não invente tarefa, prazo nem responsável.
2. Estratégia interna nunca vai para o link: trends, falta de captação, avaliação sobre a cliente, preço, problemas da equipe, comentários sobre outros clientes.
3. Se o item for sobre uma das demandas da lista, coloque o código dela em demanda. Se não tiver certeza, deixe vazio.
4. prazo em AAAA-MM-DD, só quando foi dito. Converta "sexta", "amanhã", "semana que vem" a partir de hoje.
5. responsavel: nome de quem vai fazer, quando foi dito ou é óbvio pelo papel (a cliente, ou alguém da equipe). Se não, vazio.
6. trecho: o tempo [mm:ss] de onde saiu, quando o material tiver tempos. Se não, uma citação curta de até 12 palavras.
7. texto: frase curta no imperativo, em português do Brasil, sem travessão. Ex.: "Mandar 6 fotos do espaço".
8. meta: detalhe útil em uma linha (contexto, condição, resposta sugerida). Pode ficar vazio.
9. Junte repetições. Se nada der para agir, devolva itens vazio e explique no resumo.`
}
