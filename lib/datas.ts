// Datas no fuso de Foz do Iguaçu, como texto AAAA-MM-DD (o mesmo formato da coluna "entrega").
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })

export const hojeISO = () => fmt.format(new Date())

const somar = (iso: string, dias: number) => {
  const d = new Date(iso + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

export type Periodo = 'hoje' | 'semana' | 'mes' | 'todas'

// Intervalo [início, fim] do período, incluindo as duas pontas.
export function intervalo(p: Periodo): [string, string] | null {
  const hoje = hojeISO()
  if (p === 'hoje') return [hoje, hoje]
  if (p === 'semana') {
    const dia = new Date(hoje + 'T12:00:00Z').getUTCDay() // 0 = domingo
    const inicio = somar(hoje, -((dia + 6) % 7))
    return [inicio, somar(inicio, 6)]
  }
  if (p === 'mes') {
    const [a, m] = hoje.split('-').map(Number) as [number, number]
    const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate()
    return [`${hoje.slice(0, 7)}-01`, `${hoje.slice(0, 7)}-${String(ultimo).padStart(2, '0')}`]
  }
  return null
}

export function diasDoIntervalo([inicio, fim]: [string, string]) {
  const lista: string[] = []
  for (let d = inicio; d <= fim; d = somar(d, 1)) lista.push(d)
  return lista
}

export const PERIODOS: { id: Periodo; nome: string }[] = [
  { id: 'hoje', nome: 'Hoje' },
  { id: 'semana', nome: 'Semana' },
  { id: 'mes', nome: 'Mês' },
]
