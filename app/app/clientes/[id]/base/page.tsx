import Link from 'next/link'
import { notFound } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { quando } from '@/lib/tipos'
import CabecalhoCliente from '@/components/CabecalhoCliente'
import Markdown from '@/components/Markdown'
import BotaoSalvar from '@/components/BotaoSalvar'
import { excluirDocumento, salvarDocumento } from '../../../base-actions'

export const CATEGORIAS_BASE = [
  { id: 'posicionamento', nome: 'Posicionamento' },
  { id: 'estrategia', nome: 'Estratégia' },
  { id: 'calendarios', nome: 'Calendários e roteiros' },
  { id: 'contatos', nome: 'Contatos e contexto' },
  { id: 'reunioes', nome: 'Reuniões' },
  { id: 'arquivos', nome: 'Arquivos de referência' },
  { id: 'outro', nome: 'Outros' },
] as const

type Doc = { id: string; categoria: string; titulo: string; conteudo: string; fontes: string; atualizado_por: string; atualizado_em: string }

export default async function BaseCliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ doc?: string; editar?: string; novo?: string }> }) {
  const { id } = await params
  const sp = await searchParams
  const supabase = await supabaseServidor()
  const { data: cliente } = await supabase.from('clientes').select('*').eq('id', id).single()
  if (!cliente) notFound()
  const { data } = await supabase.from('documentos_cliente').select('*').eq('cliente_id', id).order('ordem').order('titulo')
  const docs = (data ?? []) as Doc[]
  const novo = sp.novo !== undefined
  const atual = novo ? null : docs.find((d) => d.id === sp.doc) ?? docs[0] ?? null
  const editando = novo || (sp.editar === '1' && atual)
  const base = `/app/clientes/${id}/base`

  return (
    <div className="pagina">
      <CabecalhoCliente cliente={cliente} aba="base" />
      <div className="base-grade">
        <aside className="base-indice">
          <Link href={`${base}?novo=1`} className="btn btn-escuro">+ Novo documento</Link>
          {docs.length === 0 && <p className="vazio-texto">Nenhum documento ainda.</p>}
          {CATEGORIAS_BASE.map((c) => {
            const lista = docs.filter((d) => d.categoria === c.id)
            if (!lista.length) return null
            return (
              <div key={c.id} className="base-grupo">
                <span className="material-rotulo">{c.nome}</span>
                {lista.map((d) => (
                  <Link key={d.id} href={`${base}?doc=${d.id}`} className={`base-item ${atual?.id === d.id && !novo ? 'on' : ''}`}>{d.titulo}</Link>
                ))}
              </div>
            )
          })}
        </aside>

        <section className="painel base-doc">
          {editando ? (
            <form action={salvarDocumento} className="form-base">
              <input type="hidden" name="cliente_id" value={id} />
              {atual && !novo && <input type="hidden" name="id" value={atual.id} />}
              <div className="form-base-linha">
                <label>Título<input name="titulo" defaultValue={novo ? '' : atual?.titulo} required /></label>
                <label>Categoria
                  <select name="categoria" defaultValue={novo ? (sp.novo && sp.novo !== '1' ? sp.novo : 'estrategia') : atual?.categoria}>
                    {CATEGORIAS_BASE.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                </label>
              </div>
              <label>Conteúdo
                <textarea name="conteudo" rows={24} defaultValue={novo ? '' : atual?.conteudo} placeholder={'Use ## para títulos e - para listas.'} />
              </label>
              <label>Fontes (de onde veio, uma por linha)
                <textarea name="fontes" rows={3} defaultValue={novo ? '' : atual?.fontes} />
              </label>
              <div className="acoes-linha">
                <BotaoSalvar />
                <Link href={atual && !novo ? `${base}?doc=${atual.id}` : base} className="btn">Cancelar</Link>
              </div>
            </form>
          ) : atual ? (
            <>
              <div className="bloco-topo">
                <div>
                  <span className="material-rotulo">{CATEGORIAS_BASE.find((c) => c.id === atual.categoria)?.nome}</span>
                  <h2 className="titulo-secao">{atual.titulo}</h2>
                </div>
                <div className="acoes-linha">
                  <Link href={`${base}?doc=${atual.id}&editar=1`} className="btn">Editar</Link>
                </div>
              </div>
              <Markdown texto={atual.conteudo} />
              {atual.fontes && (
                <div className="base-fontes">
                  <span className="material-rotulo">Fontes</span>
                  <Markdown texto={atual.fontes.split('\n').map((l) => (l.trim() ? `- ${l.replace(/^-\s*/, '')}` : '')).join('\n')} />
                </div>
              )}
              <p className="nota">Atualizado {quando(atual.atualizado_em)}{atual.atualizado_por ? ` por ${atual.atualizado_por}` : ''}.</p>
              <form action={excluirDocumento} className="base-excluir">
                <input type="hidden" name="cliente_id" value={id} />
                <input type="hidden" name="id" value={atual.id} />
                <button className="link-discreto">Excluir documento</button>
              </form>
            </>
          ) : (
            <p className="vazio-texto">A base deste cliente ainda está vazia. Crie o primeiro documento ou peça ao Claude para montar a partir das conversas.</p>
          )}
        </section>
      </div>
    </div>
  )
}
