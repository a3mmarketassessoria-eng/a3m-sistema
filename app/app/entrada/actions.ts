'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { hojeISO } from '@/lib/datas'
import { statusInfo, type Status } from '@/lib/tipos'
import { instrucoes } from '@/lib/entrada/regras'
import { configuracaoIA, organizar, transcrever } from '@/lib/entrada/ia'

type Supa = Awaited<ReturnType<typeof supabaseServidor>>

async function equipe() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getUser()
  if (!data.user) redirect('/login')
  const { data: perfil } = await supabase.from('perfis').select('id, nome').eq('id', data.user.id).single()
  if (!perfil) redirect('/login')
  return { supabase, perfil }
}

type Entrada = { id: string; cliente_id: string; tipo: 'audio' | 'arquivo' | 'conversa'; caminho: string | null; conteudo: string | null }

// Transcreve (se for áudio), pede para a IA organizar e grava os itens para revisão.
async function rodar(supabase: Supa, e: Entrada) {
  try {
    let material = e.conteudo ?? ''
    if (e.tipo === 'audio') {
      if (!e.caminho) throw new Error('Áudio não encontrado.')
      const { data: arquivo, error } = await supabase.storage.from('entradas').download(e.caminho)
      if (error || !arquivo) throw new Error('Não consegui abrir o áudio enviado.')
      material = await transcrever(arquivo, e.caminho.split('/').pop() ?? 'audio.webm')
      await supabase.from('entradas').update({ conteudo: material }).eq('id', e.id)
    }
    if (!material.trim()) throw new Error('O material veio vazio.')

    const [{ data: cliente }, { data: abertas }, { data: perfis }, { data: externos }] = await Promise.all([
      supabase.from('clientes').select('nome').eq('id', e.cliente_id).single(),
      supabase.from('demandas').select('id, titulo, status').eq('cliente_id', e.cliente_id).neq('status', 'publicado')
        .order('entrega', { ascending: true, nullsFirst: false }).limit(60),
      supabase.from('perfis').select('nome'),
      supabase.from('demandas').select('responsavel_externo').neq('responsavel_externo', '').limit(500),
    ])
    const demandas = (abertas ?? []).map((d, i) => ({ codigo: `D${i + 1}`, id: d.id as string, titulo: d.titulo as string, status: statusInfo(d.status as Status).nome }))
    const nomes = [...new Set([...(perfis ?? []).map((p) => p.nome as string), ...(externos ?? []).map((x) => x.responsavel_externo as string)])]

    const r = await organizar(instrucoes({ cliente: cliente?.nome ?? 'Cliente', hoje: hojeISO(), equipe: nomes, demandas }), material)
    const porCodigo = new Map(demandas.map((d) => [d.codigo, d.id]))
    const itens = (r.itens ?? []).map((i, ordem) => ({
      entrada_id: e.id,
      tipo: i.tipo,
      texto: i.texto,
      meta: i.meta ?? '',
      trecho: i.trecho ?? '',
      prazo: /^\d{4}-\d{2}-\d{2}$/.test(i.prazo ?? '') ? i.prazo : null,
      responsavel: i.responsavel ?? '',
      demanda_id: porCodigo.get((i.demanda ?? '').trim().toUpperCase()) ?? null,
      vai_para_link: i.tipo === 'tarefa_a3m' ? false : Boolean(i.vai_para_link),
      ordem,
    }))
    await supabase.from('itens_entrada').delete().eq('entrada_id', e.id).eq('publicado', false)
    if (itens.length) {
      const { error } = await supabase.from('itens_entrada').insert(itens)
      if (error) throw new Error(error.message)
    }
    await supabase.from('entradas').update({ titulo: r.titulo ?? '', resumo: r.resumo ?? '', situacao: 'pronta', erro: '' }).eq('id', e.id)
  } catch (err) {
    await supabase.from('entradas').update({ situacao: 'erro', erro: err instanceof Error ? err.message : String(err) }).eq('id', e.id)
  }
}

export async function processarEntrada(dados: { clienteId: string; tipo: 'audio' | 'arquivo' | 'conversa'; caminho?: string; conteudo?: string }) {
  const { supabase, perfil } = await equipe()
  if (!dados.clienteId) return { erro: 'Escolha o cliente.' }
  const { data: e, error } = await supabase
    .from('entradas')
    .insert({
      cliente_id: dados.clienteId,
      tipo: dados.tipo,
      caminho: dados.caminho ?? null,
      conteudo: dados.conteudo ?? null,
      situacao: configuracaoIA().organizacao ? 'processando' : 'aguardando',
      origem: 'sistema',
      criado_por: perfil.id,
      autor_nome: perfil.nome,
    })
    .select('id, cliente_id, tipo, caminho, conteudo')
    .single<Entrada>()
  if (error || !e) return { erro: error?.message ?? 'Não consegui criar a entrada.' }
  if (configuracaoIA().organizacao) await rodar(supabase, e)
  return { id: e.id }
}

export async function tentarDeNovo(form: FormData) {
  const { supabase } = await equipe()
  const id = String(form.get('id'))
  const { data: e } = await supabase.from('entradas').select('id, cliente_id, tipo, caminho, conteudo').eq('id', id).single<Entrada>()
  if (!e) return
  await supabase.from('entradas').update({ situacao: 'processando', erro: '' }).eq('id', id)
  await rodar(supabase, e)
  revalidatePath(`/app/entrada/${id}`)
}

// Salva o que a pessoa ajustou na revisão e aplica tudo que não foi descartado.
export async function aplicarEntrada(form: FormData) {
  const { supabase, perfil } = await equipe()
  const id = String(form.get('entrada_id'))
  const v = (k: string) => String(form.get(k) ?? '').trim()
  for (const item of form.getAll('item').map(String)) {
    const { error } = await supabase
      .from('itens_entrada')
      .update({
        tipo: v(`tipo_${item}`),
        texto: v(`texto_${item}`),
        meta: v(`meta_${item}`),
        prazo: v(`prazo_${item}`) || null,
        responsavel: v(`responsavel_${item}`),
        demanda_id: v(`demanda_${item}`) || null,
        vai_para_link: v(`tipo_${item}`) !== 'tarefa_a3m' && form.get(`link_${item}`) === 'on',
        descartado: form.get(`descartar_${item}`) === 'on',
      })
      .eq('id', item)
      .eq('publicado', false)
    if (error) throw new Error(error.message)
  }
  const { error } = await supabase.rpc('aplicar_entrada', { p_entrada: id, p_autor: perfil.nome })
  if (error) throw new Error(error.message)
  revalidatePath(`/app/entrada/${id}`)
  redirect(`/app/entrada/${id}?ok=1`)
}

export async function excluirEntrada(form: FormData) {
  const { supabase } = await equipe()
  const id = String(form.get('id'))
  const { data: e } = await supabase.from('entradas').select('caminho').eq('id', id).single()
  if (e?.caminho) await supabase.storage.from('entradas').remove([e.caminho])
  await supabase.from('entradas').delete().eq('id', id)
  redirect('/app/entrada')
}
