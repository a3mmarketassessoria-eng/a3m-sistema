// Mostra um texto com os endereços clicáveis (com ou sem https://), abrindo em outra aba.
const PADRAO = /((?:https?:\/\/|www\.|drive\.google\.com\/|docs\.google\.com\/|instagram\.com\/)[^\s<>"')]+)/gi

export default function TextoComLinks({ texto }: { texto: string }) {
  const partes = texto.split(PADRAO)
  return (
    <>
      {partes.map((p, i) =>
        i % 2 === 1 ? (
          <a key={i} href={p.startsWith('http') ? p : `https://${p}`} target="_blank" rel="noreferrer" className="link-texto">{p}</a>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  )
}
