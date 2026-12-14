// Semanas de segunda a domingo, contadas no fuso de Foz do Iguaçu.

export type Combinado = {
  id: string; cliente_id: string; semana: string; lado: 'cliente' | 'a3m'; area: Area
  titulo: string; detalhe: string; prazo: string | null; status: StatusCombinado; resultado: string; origem: string
}
export type Area = 'conteudo' | 'stories' | 'vendas' | 'outro'
export type StatusCombinado = 'pendente' | 'feito' | 'nao_feito' | 'adiado'

export const AREAS: { id: Area; nome: string }[] = [
  { id: 'conteudo', nome: 'Conteúdo' },
  { id: 'stories', nome: 'Stories' },
  { id: 'vendas', nome: 'Vendas' },
  { id: 'outro', nome: 'Outros' },
]
export const STATUS_COMBINADO: { id: StatusCombinado; nome: string; classe: string }[] = [
  { id: 'pendente', nome: 'Pendente', classe: 'st-pendente' },
  { id: 'feito', nome: 'Feito', classe: 'st-feito' },
  { id: 'nao_feito', nome: 'Não feito', classe: 'st-nao' },
  { id: 'adiado', nome: 'Foi para a próxima', classe: 'st-adiado' },
]

const iso = (d: Date) => d.toISOString().slice(0, 10)
const deIso = (s: string) => new Date(`${s}T12:00:00Z`)

export function hojeLocal(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}
export function segundaDe(dia: string): string {
  const d = deIso(dia)
  const dow = d.getUTCDay() // 0 domingo
  d.setUTCDate(d.getUTCDate() - ((dow + 6) % 7))
  return iso(d)
}
export function somarDias(dia: string, n: number): string {
  const d = deIso(dia)
  d.setUTCDate(d.getUTCDate() + n)
  return iso(d)
}
export const dm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`
export const rotuloSemana = (segunda: string) => `${dm(segunda)} a ${dm(somarDias(segunda, 6))}`

function juntar(itens: string[]) {
  if (itens.length <= 1) return itens[0] ?? ''
  return `${itens.slice(0, -1).join(', ')} e ${itens[itens.length - 1]}`
}
const minusc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

// Rascunho do review de segunda: fecha a semana anterior e diz o que vem nesta.
export function rascunhoReview(opts: {
  contato: string; semana: string; daSemana: Combinado[]; abertosAntes: Combinado[]; proxima: Combinado[]
}) {
  const { contato, semana, daSemana, abertosAntes, proxima } = opts
  const todos = [...abertosAntes, ...daSemana]
  const a3mFeito = todos.filter((c) => c.lado === 'a3m' && c.status === 'feito').map((c) => minusc(c.titulo))
  const a3mAberto = todos.filter((c) => c.lado === 'a3m' && (c.status === 'pendente' || c.status === 'adiado')).map((c) => minusc(c.titulo))
  const cliFeito = todos.filter((c) => c.lado === 'cliente' && c.status === 'feito').map((c) => minusc(c.titulo))
  const cliAberto = todos.filter((c) => c.lado === 'cliente' && c.status !== 'feito').map((c) => minusc(c.titulo))
  const cliProx = proxima.filter((c) => c.lado === 'cliente').map((c) => minusc(c.titulo) + (c.prazo ? ` (até ${dm(c.prazo)})` : ''))

  const p: string[] = []
  p.push(`Oi, ${contato || 'tudo bem'}! Bom dia! Passando para fechar a semana de ${rotuloSemana(semana)} e organizar a que está começando.`)
  if (a3mFeito.length) p.push(`Do nosso lado, ficou pronto: ${juntar(a3mFeito)}.${a3mAberto.length ? ` Seguimos com ${juntar(a3mAberto)}.` : ''}`)
  else if (a3mAberto.length) p.push(`Do nosso lado, seguimos com ${juntar(a3mAberto)}.`)
  if (cliFeito.length) p.push(`Do seu lado, deu certo: ${juntar(cliFeito)}. Muito bom!`)
  if (cliAberto.length) p.push(`Ficou em aberto: ${juntar(cliAberto)}. Me conta como ficou, ou se travou em alguma coisa, que a gente ajusta junto.`)
  if (cliProx.length) p.push(`Para essa semana, o que precisamos de você: ${juntar(cliProx)}.`)
  p.push('Qualquer dúvida, me chama!')
  return p.join('\n\n')
}
