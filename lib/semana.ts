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

// Junta os stories por dia ("os stories de 10/12, 11/12 e 12/12") e deixa o resto como está.
function descrever(cs: Combinado[]) {
  const stories: string[] = []
  const outros: string[] = []
  for (const c of cs) {
    const m = /^stories de (\d{2}\/\d{2})/i.exec(c.titulo)
    if (m) stories.push(m[1]!)
    else outros.push(minusc(c.titulo))
  }
  if (stories.length === 1) outros.push(`os stories de ${stories[0]}`)
  else if (stories.length > 1) outros.push(`os stories dos dias ${juntar(stories)}`)
  return juntar(outros)
}

// Rascunho do review de segunda. Muda sozinho conforme os status:
// o que a A3M fez vira overview; o que ela fez vira "como foi a resposta?";
// o que ficou em aberto vira "conseguiu fazer? se não, qual foi a dificuldade?".
export function rascunhoReview(opts: {
  contato: string; semana: string; daSemana: Combinado[]; abertosAntes: Combinado[]; proxima: Combinado[]
}) {
  const { contato, semana, daSemana, abertosAntes, proxima } = opts
  const todos = [...abertosAntes, ...daSemana]
  const a3mFeito = todos.filter((c) => c.lado === 'a3m' && c.status === 'feito')
  const a3mAberto = todos.filter((c) => c.lado === 'a3m' && c.status === 'pendente')
  const cliFeito = todos.filter((c) => c.lado === 'cliente' && c.status === 'feito')
  const cliFeitoSemNota = cliFeito.filter((c) => !c.resultado)
  const cliFeitoComNota = cliFeito.filter((c) => c.resultado)
  const cliAberto = todos.filter((c) => c.lado === 'cliente' && (c.status === 'pendente' || c.status === 'nao_feito'))
  const cliProx = proxima.filter((c) => c.lado === 'cliente')

  const p: string[] = []
  p.push(`Oi, ${contato || 'tudo bem'}! Bom dia! Passando para fechar a semana de ${rotuloSemana(semana)} e organizar a que está começando.`)
  if (a3mFeito.length) p.push(`Do nosso lado, a semana entregou ${descrever(a3mFeito)}.${a3mAberto.length ? ` Agora seguimos com ${descrever(a3mAberto)}.` : ''}`)
  else if (a3mAberto.length) p.push(`Do nosso lado, seguimos com ${descrever(a3mAberto)}.`)
  for (const c of cliFeitoComNota) p.push(`Sobre ${minusc(c.titulo)}, anotei aqui: ${c.resultado.replace(/\.?$/, '.')}`)
  if (cliFeitoSemNota.length) p.push(`Vi que você fez ${descrever(cliFeitoSemNota)}. Como foi a resposta? Me conta o que as clientes falaram.`)
  if (cliAberto.length) p.push(`Ficou em aberto ${descrever(cliAberto)}. Você conseguiu fazer? Se sim, me conta como foi a resposta. Se não, me fala qual foi a dificuldade, que a gente acha um jeito junto.`)
  if (cliProx.length) p.push(`Para essa semana, o que precisamos de você: ${descrever(cliProx)}.`)
  p.push('Qualquer dúvida, me chama!')
  return p.join('\n\n')
}
