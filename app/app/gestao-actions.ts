'use server'

import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'

async function equipe() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getUser()
  if (!data.user) redirect('/login')
  return supabase
}
const t = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const atualizar = (cliente_id: string) => {
  revalidatePath(`/app/clientes/${cliente_id}/gestao`)
  revalidatePath(`/app/clientes/${cliente_id}`)
}
async function ok<T extends { error: { message: string } | null }>(p: PromiseLike<T>) {
  const { error } = await p
  if (error) throw new Error(error.message)
}

// ---------------------------------------------------------------- cliente e link
export async function definirFase(form: FormData) {
  const db = await equipe()
  await ok(db.from('clientes').update({ fase_trilha: t(form, 'fase') }).eq('id', t(form, 'cliente_id')))
  atualizar(t(form, 'cliente_id'))
}

export async function alternarLink(form: FormData) {
  const db = await equipe()
  await ok(db.from('clientes').update({ link_ativo: t(form, 'ativo') === 'true' }).eq('id', t(form, 'cliente_id')))
  atualizar(t(form, 'cliente_id'))
}

// Gera um link novo: o antigo para de funcionar na hora.
export async function novoLink(form: FormData) {
  const db = await equipe()
  await ok(db.from('clientes').update({ link_token: randomBytes(24).toString('hex') }).eq('id', t(form, 'cliente_id')))
  atualizar(t(form, 'cliente_id'))
}

// ---------------------------------------------------------------- tarefas da cliente
export async function criarTarefa(form: FormData) {
  const db = await equipe()
  await ok(db.from('tarefas_cliente').insert({
    cliente_id: t(form, 'cliente_id'),
    titulo: t(form, 'titulo'),
    detalhe: t(form, 'detalhe'),
    prazo: t(form, 'prazo') || null,
    origem: t(form, 'origem'),
  }))
  atualizar(t(form, 'cliente_id'))
}

export async function alterarTarefa(form: FormData) {
  const db = await equipe()
  const campo = t(form, 'campo')
  const valor = t(form, 'valor') === 'true'
  const dados = campo === 'feita' ? { feita: valor, feita_em: valor ? new Date().toISOString() : null } : { visivel: valor }
  await ok(db.from('tarefas_cliente').update(dados).eq('id', t(form, 'id')))
  atualizar(t(form, 'cliente_id'))
}

export async function apagarTarefa(form: FormData) {
  const db = await equipe()
  await ok(db.from('tarefas_cliente').delete().eq('id', t(form, 'id')))
  atualizar(t(form, 'cliente_id'))
}

// ---------------------------------------------------------------- mensagens prontas
export async function criarMensagem(form: FormData) {
  const db = await equipe()
  await ok(db.from('mensagens_prontas').insert({ cliente_id: t(form, 'cliente_id'), contexto: t(form, 'contexto'), texto: t(form, 'texto') }))
  atualizar(t(form, 'cliente_id'))
}

export async function alternarMensagem(form: FormData) {
  const db = await equipe()
  await ok(db.from('mensagens_prontas').update({ ativa: t(form, 'ativa') === 'true' }).eq('id', t(form, 'id')))
  atualizar(t(form, 'cliente_id'))
}

export async function apagarMensagem(form: FormData) {
  const db = await equipe()
  await ok(db.from('mensagens_prontas').delete().eq('id', t(form, 'id')))
  atualizar(t(form, 'cliente_id'))
}

// ---------------------------------------------------------------- onboarding, documentação, acompanhamento
export async function criarItemGestao(form: FormData) {
  const db = await equipe()
  await ok(db.from('itens_gestao').insert({
    cliente_id: t(form, 'cliente_id'),
    categoria: t(form, 'categoria'),
    titulo: t(form, 'titulo'),
    nota: t(form, 'nota'),
    prazo: t(form, 'prazo') || null,
  }))
  atualizar(t(form, 'cliente_id'))
}

export async function mudarStatusGestao(form: FormData) {
  const db = await equipe()
  await ok(db.from('itens_gestao').update({ status: t(form, 'status') }).eq('id', t(form, 'id')))
  atualizar(t(form, 'cliente_id'))
}

export async function apagarItemGestao(form: FormData) {
  const db = await equipe()
  await ok(db.from('itens_gestao').delete().eq('id', t(form, 'id')))
  atualizar(t(form, 'cliente_id'))
}
