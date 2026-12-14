import { Fragment, type ReactNode } from 'react'

// Leitura simples de markdown: títulos, listas, negrito, itálico e links (com ou sem https://).
const LINK = /((?:https?:\/\/|www\.|drive\.google\.com\/|docs\.google\.com\/|instagram\.com\/)[^\s<>"')\]]+)/gi

function emLinha(texto: string, chave: string): ReactNode[] {
  // [rótulo](url)
  const partes: ReactNode[] = []
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|(?<![*\w])\*([^*\n]+)\*(?!\w)/g
  let ultimo = 0
  let m: RegExpExecArray | null
  let i = 0
  const solto = (s: string) =>
    s.split(LINK).map((p, j) =>
      j % 2 === 1 ? (
        <a key={`${chave}-l${i++}`} href={p.startsWith('http') ? p : `https://${p}`} target="_blank" rel="noreferrer" className="link-texto">{p}</a>
      ) : (
        <Fragment key={`${chave}-t${i++}`}>{p}</Fragment>
      ),
    )
  while ((m = re.exec(texto))) {
    if (m.index > ultimo) partes.push(...solto(texto.slice(ultimo, m.index)))
    if (m[1]) partes.push(<a key={`${chave}-a${i++}`} href={m[2]} target="_blank" rel="noreferrer" className="link-texto">{m[1]}</a>)
    else if (m[3]) partes.push(<strong key={`${chave}-b${i++}`}>{solto(m[3])}</strong>)
    else if (m[4]) partes.push(<em key={`${chave}-i${i++}`}>{m[4]}</em>)
    ultimo = m.index + m[0].length
  }
  if (ultimo < texto.length) partes.push(...solto(texto.slice(ultimo)))
  return partes
}

export default function Markdown({ texto }: { texto: string }) {
  const linhas = texto.replace(/\r/g, '').split('\n')
  const blocos: ReactNode[] = []
  let lista: { tipo: 'ul' | 'ol'; itens: string[] } | null = null
  let paragrafo: string[] = []
  const fecharLista = () => {
    if (!lista) return
    const L = lista
    const k = `l${blocos.length}`
    blocos.push(L.tipo === 'ul'
      ? <ul key={k}>{L.itens.map((t, j) => <li key={j}>{emLinha(t, `${k}-${j}`)}</li>)}</ul>
      : <ol key={k}>{L.itens.map((t, j) => <li key={j}>{emLinha(t, `${k}-${j}`)}</li>)}</ol>)
    lista = null
  }
  const fecharParagrafo = () => {
    if (!paragrafo.length) return
    const k = `p${blocos.length}`
    blocos.push(<p key={k}>{paragrafo.map((t, j) => <Fragment key={j}>{j > 0 && <br />}{emLinha(t, `${k}-${j}`)}</Fragment>)}</p>)
    paragrafo = []
  }
  for (const bruta of linhas) {
    const l = bruta.trimEnd()
    const h = /^(#{1,4})\s+(.*)$/.exec(l)
    const ul = /^\s*[-*•]\s+(.*)$/.exec(l)
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(l)
    if (!l.trim()) { fecharParagrafo(); fecharLista(); continue }
    if (h) {
      fecharParagrafo(); fecharLista()
      const n = h[1]!.length
      const k = `h${blocos.length}`
      blocos.push(n <= 2 ? <h3 key={k}>{emLinha(h[2]!, k)}</h3> : <h4 key={k}>{emLinha(h[2]!, k)}</h4>)
    } else if (ul || ol) {
      fecharParagrafo()
      const tipo = ul ? 'ul' : 'ol'
      if (!lista || lista.tipo !== tipo) { fecharLista(); lista = { tipo, itens: [] } }
      lista.itens.push((ul ?? ol)![1]!)
    } else if (/^---+$/.test(l.trim())) {
      fecharParagrafo(); fecharLista()
      blocos.push(<hr key={`r${blocos.length}`} />)
    } else {
      fecharLista()
      paragrafo.push(l)
    }
  }
  fecharParagrafo(); fecharLista()
  return <div className="md">{blocos}</div>
}
