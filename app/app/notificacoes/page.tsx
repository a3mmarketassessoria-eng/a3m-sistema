import Link from 'next/link'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { quando } from '@/lib/tipos'
import { corDoCliente } from '@/lib/cores-clientes'

export const dynamic = 'force-dynamic'

const TIPOS: Record<string, { rotulo: string; cor: string; texto: string }> = {
  aprovou: { rotulo: 'Aprovou', cor: '#E3EFE6', texto: '#1F6B45' },
  ajuste: { rotulo: 'Pediu ajuste', cor: '#FBE7DA', texto: '#9A3D12' },
  comentou: { rotulo: 'Comentou', cor: '#E6E4FB', texto: '#3F37A8' },
  tarefa_feita: { rotulo: 'Concluiu tarefa', cor: '#E3EFE6', texto: '#1F6B45' },
  comentou_tarefa: { rotulo: 'Comentou na tarefa', cor: '#E6E4FB', texto: '#3F37A8' },
}

type N = { id: string; cliente_id: string; demanda_id: string | null; tarefa_id: string | null; tipo: string; texto: string; criado_em: string }

// O que as clientes fizeram pelo link, do mais novo para o mais antigo. Abrir esta página marca tudo como visto.
export default async function Notificacoes() {
  const db = await supabaseServidor()
  const { data: auth } = await db.auth.getUser()
  if (!auth.user) redirect('/login')
  const { data: visto } = await db.from('notificacoes_vistas').select('visto_em').eq('perfil_id', auth.user.id).maybeSingle()
  const desde = visto?.visto_em ?? '1970-01-01'
  const { data } = await db.from('notificacoes').select('*').order('criado_em', { ascending: false }).limit(80)
  const lista = (data ?? []) as N[]
  const ids = (k: 'demanda_id' | 'tarefa_id' | 'cliente_id') => [...new Set(lista.map((n) => n[k]).filter(Boolean) as string[])]
  const [{ data: demandas }, { data: tarefas }, { data: clientes }] = await Promise.all([
    ids('demanda_id').length ? db.from('demandas').select('id, titulo, tema').in('id', ids('demanda_id')) : Promise.resolve({ data: [] }),
    ids('tarefa_id').length ? db.from('tarefas_cliente').select('id, titulo').in('id', ids('tarefa_id')) : Promise.resolve({ data: [] }),
    ids('cliente_id').length ? db.from('clientes').select('id, nome').in('id', ids('cliente_id')) : Promise.resolve({ data: [] }),
  ])
  const nomeDemanda = new Map((demandas ?? []).map((d: { id: string; titulo: string; tema: string | null }) => [d.id, d.tema?.trim() || d.titulo]))
  const nomeTarefa = new Map((tarefas ?? []).map((t: { id: string; titulo: string }) => [t.id, t.titulo]))
  const nomeCliente = new Map((clientes ?? []).map((c: { id: string; nome: string }) => [c.id, c.nome]))
  await db.from('notificacoes_vistas').upsert({ perfil_id: auth.user.id, visto_em: new Date().toISOString() })
  const novas = lista.filter((n) => n.criado_em > desde).length

  return (
    <div className="pagina">
      <header className="pagina-topo">
        <div>
          <span className="sobretitulo">O que as clientes fizeram pelo link</span>
          <h1>Notificações</h1>
        </div>
        <span className="nota">{novas ? `${novas} nova${novas > 1 ? 's' : ''} desde a sua última visita` : 'Nada novo desde a sua última visita'}</span>
      </header>
      {lista.length === 0 && <p className="vazio">Nenhuma notificação ainda.</p>}
      <div className="painel notificacoes">
        {lista.map((n) => {
          const t = TIPOS[n.tipo] ?? TIPOS.comentou!
          const alvo = n.demanda_id ? nomeDemanda.get(n.demanda_id) : n.tarefa_id ? nomeTarefa.get(n.tarefa_id) : ''
          const href = n.demanda_id ? `/app/demandas/${n.demanda_id}` : `/app/clientes/${n.cliente_id}/gestao`
          return (
            <Link key={n.id} href={href} className={`notificacao${n.criado_em > desde ? ' nova' : ''}`}>
              <span className="bolinha" style={{ background: corDoCliente(n.cliente_id) }} />
              <span className="notificacao-corpo">
                <strong>{nomeCliente.get(n.cliente_id)}</strong>
                <span className="status-pill" style={{ background: t.cor, color: t.texto }}>{t.rotulo}</span>
                <span className="notificacao-alvo">{alvo}</span>
                {n.texto && <span className="notificacao-texto">"{n.texto}"</span>}
              </span>
              <small>{quando(n.criado_em)}</small>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
