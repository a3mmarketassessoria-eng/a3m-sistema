// Lê uma pasta do Google Drive compartilhada como "qualquer pessoa com o link".
// Se a variável GOOGLE_API_KEY existir (chave gratuita do Google Cloud), usa a API oficial;
// sem ela, usa a página pública da pasta. Nada aqui é pago.

export type ArquivoDrive = { id: string; nome: string }

const IMAGEM = /\.(png|jpe?g|webp)$/i
const VIDEO = /\.(mp4|mov|m4v|webm)$/i
type Tipo = 'imagem' | 'video'
const combina = (tipo: Tipo, nome: string, mime = '') =>
  tipo === 'imagem' ? mime.startsWith('image/') || IMAGEM.test(nome) : mime.startsWith('video/') || VIDEO.test(nome)

export function idDaPasta(url: string | null | undefined): string | null {
  if (!url) return null
  const m = url.match(/\/folders\/([\w-]{10,})/) ?? url.match(/[?&]id=([\w-]{10,})/)
  return m ? m[1]! : null
}

async function listarComChave(pasta: string, chave: string, tipo: Tipo): Promise<ArquivoDrive[]> {
  const q = encodeURIComponent(`'${pasta}' in parents and trashed = false`)
  const r = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType)&pageSize=200&key=${chave}`, { cache: 'no-store' })
  if (!r.ok) throw new Error(`Drive respondeu ${r.status}. A pasta está compartilhada como "qualquer pessoa com o link"?`)
  const j = (await r.json()) as { files: { id: string; name: string; mimeType: string }[] }
  return j.files.filter((f) => combina(tipo, f.name, f.mimeType)).map((f) => ({ id: f.id, nome: f.name }))
}

async function listarPublico(pasta: string, tipo: Tipo): Promise<ArquivoDrive[]> {
  const r = await fetch(`https://drive.google.com/embeddedfolderview?id=${pasta}`, { cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0' } })
  if (!r.ok) throw new Error(`Não consegui abrir a pasta (${r.status}). Ela está compartilhada como "qualquer pessoa com o link"?`)
  const html = await r.text()
  const achados: ArquivoDrive[] = []
  const re = /id="entry-([\w-]{10,})"[\s\S]*?class="flip-entry-title">([^<]+)</g
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) {
    const nome = m[2]!.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim()
    if (combina(tipo, nome)) achados.push({ id: m[1]!, nome })
  }
  return achados
}

async function listar(pasta: string, tipo: Tipo): Promise<ArquivoDrive[]> {
  const chave = process.env.GOOGLE_API_KEY
  const lista = chave ? await listarComChave(pasta, chave, tipo) : await listarPublico(pasta, tipo)
  return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
}
export const listarImagens = (pasta: string) => listar(pasta, 'imagem')
export const listarVideos = (pasta: string) => listar(pasta, 'video')

export async function baixar(id: string): Promise<{ dados: ArrayBuffer; tipo: string }> {
  const chave = process.env.GOOGLE_API_KEY
  const urls = chave
    ? [`https://www.googleapis.com/drive/v3/files/${id}?alt=media&key=${chave}`]
    : [`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`, `https://drive.google.com/uc?export=download&id=${id}`]
  for (const url of urls) {
    const r = await fetch(url, { cache: 'no-store', redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0' } })
    const tipo = r.headers.get('content-type') ?? ''
    if (r.ok && tipo.startsWith('image/')) return { dados: await r.arrayBuffer(), tipo }
  }
  throw new Error('não consegui baixar um dos arquivos')
}
