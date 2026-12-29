import 'server-only'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { PRONTO_PARA_POSTAR, completarFases, layoutDe, type Cliente, type Comentario, type Demanda, type Midia } from '@/lib/tipos'

// Tudo que o link da cliente lê passa por aqui: primeiro valida o token,
// depois busca só o que é dela e só o que está marcado como visível.

export async function clientePorToken(token: string): Promise<Cliente | null> {
  if (!/^[a-f0-9]{48}$/.test(token)) return null
  const { data } = await supabaseAdmin()
    .from('clientes')
    .select('*')
    .eq('link_token', token)
    .eq('link_ativo', true)
    .eq('ativo', true)
    .maybeSingle<Cliente>()
  return data
}

const HORAS_LINK = 2 * 60 * 60 // URLs de vídeo e capa valem 2 horas

export async function assinar(caminhos: (string | null | undefined)[]) {
  const lista = [...new Set((caminhos.filter(Boolean) as string[]).filter((c) => !c.startsWith('drive:')))]
  if (!lista.length) return new Map<string, string>()
  const { data } = await supabaseAdmin().storage.from('midia').createSignedUrls(lista, HORAS_LINK)
  return new Map((data ?? []).filter((a) => a.signedUrl).map((a) => [a.path!, a.signedUrl]))
}

export function mesAtual() {
  const agora = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }))
  const ano = agora.getFullYear()
  const mes = agora.getMonth()
  const nome = agora.toLocaleString('pt-BR', { month: 'long' })
  const prefixo = `${ano}-${String(mes + 1).padStart(2, '0')}`
  return { prefixo, nome, ano }
}

export async function painelCliente(cliente: Cliente) {
  const db = supabaseAdmin()
  const [{ data: demandas }, { data: tarefas }, { data: mensagens }, { data: fases }] = await Promise.all([
    db.from('demandas').select('*').eq('cliente_id', cliente.id).eq('visivel_cliente', true).order('entrega', { ascending: true, nullsFirst: false }),
    db.from('tarefas_cliente').select('*, comentarios_tarefa(id, autor, autor_nome, texto, criado_em)').eq('cliente_id', cliente.id).eq('visivel', true).order('feita').order('prazo', { nullsFirst: false }),
    db.from('mensagens_prontas').select('*').eq('cliente_id', cliente.id).eq('ativa', true).order('criado_em', { ascending: false }),
    db.from('fases_cliente').select('fase, farol, leitura, ciclo, objetivo').eq('cliente_id', cliente.id),
  ])
  const lista = (demandas ?? []) as Demanda[]
  const aprovar = lista.filter((d) => d.status === 'para_aprovacao')
  // "Pronto para postar" só existe para quem posta o próprio conteúdo (ligado na Gestão do cliente).
  const prontos = cliente.downloads_no_link
    ? lista
        .filter((d) => PRONTO_PARA_POSTAR.includes(d.status))
        .sort((a, b) => (a.data_publicacao ?? a.entrega ?? '9999').localeCompare(b.data_publicacao ?? b.entrega ?? '9999'))
    : []
  const comCapa = [...aprovar, ...prontos]
  const { data: midias } = comCapa.length
    ? await db.from('midias').select('*').in('demanda_id', comCapa.map((d) => d.id)).eq('atual', true).order('ordem')
    : { data: [] }
  const capaDe = new Map<string, string | null>()
  // Capa própria da demanda vem primeiro; sem ela, usa a capa tirada do vídeo ou a primeira imagem.
  for (const d of comCapa) if (d.capa_caminho && layoutDe(d.formato).capaSeparada) capaDe.set(d.id, d.capa_caminho)
  for (const m of (midias ?? []) as Midia[]) {
    if (!capaDe.has(m.demanda_id)) capaDe.set(m.demanda_id, m.tipo === 'video' ? m.capa_caminho : m.caminho)
  }
  const urls = await assinar([...capaDe.values()])
  const comUrl = <T extends Demanda>(d: T) => ({ ...d, capa: urls.get(capaDe.get(d.id) ?? '') ?? null })
  return {
    demandas: lista,
    aprovar: aprovar.map(comUrl),
    prontos: prontos.map(comUrl),
    tarefas: (tarefas ?? []) as (Record<string, unknown> & { id: string; titulo: string; detalhe: string; prazo: string | null; feita: boolean; origem: string; comentarios_tarefa: { id: string; autor: string; autor_nome: string; texto: string; criado_em: string }[] })[],
    mensagens: (mensagens ?? []) as { id: string; contexto: string; texto: string }[],
    fases: completarFases(fases),
  }
}

export async function demandaDaCliente(cliente: Cliente, id: string) {
  const db = supabaseAdmin()
  const { data: d } = await db.from('demandas').select('*').eq('id', id).eq('cliente_id', cliente.id).eq('visivel_cliente', true).maybeSingle<Demanda>()
  if (!d) return null
  const [{ data: midias }, { data: conversa }] = await Promise.all([
    db.from('midias').select('*').eq('demanda_id', id).eq('atual', true).order('ordem'),
    db.from('comentarios').select('*').eq('demanda_id', id).eq('interno', false).order('criado_em'),
  ])
  const lista = (midias ?? []) as Midia[]
  const urls = await assinar([...lista.flatMap((m) => [m.caminho, m.capa_caminho]), d.capa_caminho])
  return {
    demanda: d,
    capa: d.capa_caminho && layoutDe(d.formato).capaSeparada ? urls.get(d.capa_caminho) ?? null : null,
    midias: lista.map((m) => ({ id: m.id, tipo: m.tipo, url: urls.get(m.caminho) ?? null, capa: m.capa_caminho ? urls.get(m.capa_caminho) ?? null : null, drive: m.caminho.startsWith('drive:') ? m.caminho.slice(6) : null })),
    conversa: (conversa ?? []) as Comentario[],
  }
}
