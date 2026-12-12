import Link from 'next/link'
import { supabaseServidor } from '@/lib/supabase/server'
import { configuracaoIA } from '@/lib/entrada/ia'
import { quando } from '@/lib/tipos'
import NovaEntrada from '@/components/NovaEntrada'

export const maxDuration = 300

const SITUACAO: Record<string, string> = { processando: 'Processando', pronta: 'Para revisar', aplicada: 'Aplicada', erro: 'Deu erro' }
const TIPO: Record<string, string> = { audio: 'Áudio', arquivo: 'Arquivo', conversa: 'Conversa' }

export default async function Entrada({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { cliente } = await searchParams
  const supabase = await supabaseServidor()
  const [{ data: clientes }, { data: recentes }] = await Promise.all([
    supabase.from('clientes').select('id, nome').eq('ativo', true).order('nome'),
    supabase.from('entradas').select('id, tipo, titulo, situacao, origem, autor_nome, criado_em, clientes(nome)').order('criado_em', { ascending: false }).limit(30),
  ])
  const cfg = configuracaoIA()
  const aviso = !cfg.organizacao
    ? 'A IA ainda não está configurada: falta a chave na Vercel. Dá para preparar tudo, mas o botão só funciona depois da chave.'
    : !cfg.transcricao
      ? 'Áudio ainda não transcreve: falta a chave OPENAI_API_KEY na Vercel. Colar conversa e arquivo .txt já funcionam.'
      : ''

  return (
    <div className="pagina">
      <header className="pagina-topo">
        <div>
          <span className="sobretitulo">Áudio, arquivo ou conversa do WhatsApp</span>
          <h1>Entrada</h1>
        </div>
      </header>
      <div className="entrada-grade">
        <NovaEntrada clientes={clientes ?? []} clienteInicial={cliente ?? ''} avisoConfig={aviso} />
        <section className="painel">
          <h2 className="titulo-secao">Últimas entradas</h2>
          {(recentes ?? []).length === 0 && <p className="vazio-texto">Nenhuma entrada ainda.</p>}
          <ul className="entradas-lista">
            {(recentes ?? []).map((e) => {
              const c = e.clientes as unknown as { nome: string } | null
              return (
                <li key={e.id}>
                  <Link href={`/app/entrada/${e.id}`} className="entrada-linha">
                    <span className={`entrada-situacao s-${e.situacao}`}>{SITUACAO[e.situacao] ?? e.situacao}</span>
                    <strong>{e.titulo || `${TIPO[e.tipo]} de ${c?.nome ?? 'cliente'}`}</strong>
                    <small>{c?.nome} · {TIPO[e.tipo]}{e.origem === 'claude' ? ' pelo Claude' : ''} · {e.autor_nome || 'equipe'} · {quando(e.criado_em)}</small>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </div>
  )
}
