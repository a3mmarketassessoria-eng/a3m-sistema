'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import type { Status } from '@/lib/tipos'

async function equipe() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getUser()
  if (!data.user) redirect('/login')
  const { data: perfil } = await supabase.from('perfis').select('id, nome').eq('id', data.user.id).single()
  if (!perfil) redirect('/login')
  return { supabase, perfil }
}

const texto = (f: FormData, k: string) => String(f.get(k) ?? '').trim()

const MESES = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO']

// Padrão A3M: [POST 07] [ISABELLE] [DEZEMBRO]. Quem digita "post 7" recebe o nome completo.
function nomePadrao(digitado: string, apelido: string, entrega: string) {
  if (digitado.startsWith('[')) return digitado
  const base = digitado.toUpperCase().trim() || 'DEMANDA'
  const post = base.match(/^POST\s*(\d+)$/)
  const rotulo = post ? `POST ${post[1]!.padStart(2, '0')}` : base
  const mes = MESES[entrega ? Number(entrega.slice(5, 7)) - 1 : new Date().getMonth()]
  return `[${rotulo}] [${apelido}] [${mes}]`
}

export async function criarDemanda(form: FormData) {
  const { supabase, perfil } = await equipe()
  const cliente_id = texto(form, 'cliente_id')
  const { data: cliente } = await supabase.from('clientes').select('nome, apelido').eq('id', cliente_id).single()
  const apelido = cliente?.apelido || (cliente?.nome ?? '').split(' ')[0]!.toUpperCase()
  const { data, error } = await supabase
    .from('demandas')
    .insert({
      cliente_id,
      titulo: nomePadrao(texto(form, 'titulo'), apelido, texto(form, 'entrega')),
      formato: texto(form, 'formato') || 'reels',
      responsavel_id: texto(form, 'responsavel_id') || null,
      entrega: texto(form, 'entrega') || null,
      criado_por: perfil.id,
    })
    .select('id')
    .single()
  if (error) throw new Error(error.message)
  redirect(`/app/demandas/${data.id}`)
}

export async function salvarDemanda(form: FormData) {
  const { supabase } = await equipe()
  const id = texto(form, 'id')
  // Cada formulário do card manda só os seus campos; o que não veio fica como está.
  const dados: Record<string, unknown> = {}
  const campos = ['titulo', 'tema', 'formato', 'prioridade', 'brief', 'legenda', 'link_cru', 'link_editado', 'video_drive', 'roteiro', 'referencia'] as const
  for (const c of campos) if (form.has(c)) dados[c] = texto(form, c)
  if (form.has('responsavel_id')) dados.responsavel_id = texto(form, 'responsavel_id') || null
  if (form.has('entrega')) dados.entrega = texto(form, 'entrega') || null
  if (form.has('data_publicacao')) dados.data_publicacao = texto(form, 'data_publicacao') ? new Date(texto(form, 'data_publicacao')).toISOString() : null
  if (form.has('_gerais')) {
    dados.visivel_cliente = form.get('visivel_cliente') === 'on'
    dados.tags = form.get('alteracao') === 'on' ? ['alteracao'] : []
  }
  const { error } = await supabase.from('demandas').update(dados).eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath(`/app/demandas/${id}`)
}

export async function mudarStatus(id: string, status: Status) {
  const { supabase, perfil } = await equipe()
  const { error } = await supabase.from('demandas').update({ status }).eq('id', id)
  if (error) throw new Error(error.message)
  await supabase.from('comentarios').insert({
    demanda_id: id,
    autor: 'sistema',
    autor_nome: 'Sistema',
    texto: `${perfil.nome} mudou a etapa.`,
    interno: true,
  })
  // Foi para aprovação: puxa sozinho as imagens da pasta de material editado (sem travar a mudança de etapa).
  if (status === 'para_aprovacao') {
    try {
      const { importarDoDrive } = await import('./drive-actions')
      await importarDoDrive(id, true)
    } catch {}
  }
  revalidatePath(`/app/demandas/${id}`)
}

export async function comentar(form: FormData) {
  const { supabase, perfil } = await equipe()
  const demanda_id = texto(form, 'demanda_id')
  const t = texto(form, 'texto')
  if (!t) return
  await supabase.from('comentarios').insert({
    demanda_id,
    autor: 'equipe',
    autor_id: perfil.id,
    autor_nome: perfil.nome,
    texto: t,
    // Por padrão comentário da equipe é interno; marcar "responder à cliente" para aparecer no link.
    interno: form.get('para_cliente') !== 'on',
  })
  revalidatePath(`/app/demandas/${demanda_id}`)
}

// Chamado pelo navegador depois que o arquivo terminou de subir para o Storage.
export async function registrarMidias(
  demanda_id: string,
  arquivos: { tipo: 'video' | 'imagem'; caminho: string; capa_caminho: string | null; ordem: number; nome_original: string; tamanho_bytes: number }[],
) {
  const { supabase, perfil } = await equipe()
  const { data: anteriores } = await supabase.from('midias').select('versao').eq('demanda_id', demanda_id).order('versao', { ascending: false }).limit(1)
  const versao = (anteriores?.[0]?.versao ?? 0) + 1
  // Nova versão substitui a anterior no link da cliente; as antigas ficam no histórico.
  await supabase.from('midias').update({ atual: false }).eq('demanda_id', demanda_id).eq('atual', true)
  const { error } = await supabase
    .from('midias')
    .insert(arquivos.map((a) => ({ ...a, demanda_id, versao, atual: true, enviado_por: perfil.id })))
  if (error) throw new Error(error.message)
  await supabase.from('comentarios').insert({
    demanda_id,
    autor: 'sistema',
    autor_nome: 'Sistema',
    texto: `${perfil.nome} enviou a versão ${versao} (${arquivos.length} arquivo${arquivos.length > 1 ? 's' : ''}).`,
    interno: true,
  })
  revalidatePath(`/app/demandas/${demanda_id}`)
}

export async function sair() {
  const supabase = await supabaseServidor()
  await supabase.auth.signOut()
  redirect('/login')
}

export async function mudarStatusForm(form: FormData) {
  await mudarStatus(texto(form, 'id'), texto(form, 'status') as Status)
}

// Capa própria do conteúdo: fica separada do vídeo e não substitui o material.
export async function definirCapa(demanda_id: string, caminho: string) {
  const { supabase, perfil } = await equipe()
  const { error } = await supabase.from('demandas').update({ capa_caminho: caminho }).eq('id', demanda_id)
  if (error) throw new Error(error.message)
  await supabase.from('comentarios').insert({
    demanda_id, autor: 'sistema', autor_nome: 'Sistema', texto: `${perfil.nome} enviou a capa.`, interno: true,
  })
  revalidatePath(`/app/demandas/${demanda_id}`)
}
