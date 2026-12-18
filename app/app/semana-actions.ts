'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { somarDias } from '@/lib/semana'

async function equipe() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getUser()
  if (!data.user) redirect('/login')
  return supabase
}
const t = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const atualizar = (cliente_id: string) => revalidatePath(`/app/clientes/${cliente_id}/semana`)
async function ok<T extends { error: { message: string } | null }>(p: PromiseLike<T>) {
  const { error } = await p
  if (error) throw new Error(error.message)
}

export async function criarCombinado(form: FormData) {
  const db = await equipe()
  const cliente_id = t(form, 'cliente_id')
  await ok(db.from('combinados').insert({
    cliente_id, semana: t(form, 'semana'), lado: t(form, 'lado'), area: t(form, 'area') || 'outro',
    titulo: t(form, 'titulo'), detalhe: t(form, 'detalhe'), prazo: t(form, 'prazo') || null, origem: t(form, 'origem'),
  }))
  atualizar(cliente_id)
}

export async function mudarStatusCombinado(form: FormData) {
  const db = await equipe()
  const cliente_id = t(form, 'cliente_id')
  const status = t(form, 'status')
  await ok(db.from('combinados').update({ status, concluido_em: status === 'feito' ? new Date().toISOString() : null }).eq('id', t(form, 'id')))
  // "Foi para a próxima": cria a mesma tarefa na semana seguinte, pendente.
  if (status === 'adiado') {
    const { data: c } = await db.from('combinados').select('*').eq('id', t(form, 'id')).single()
    if (c) {
      const semana = somarDias(c.semana, 7)
      const { data: ja } = await db.from('combinados').select('id').eq('cliente_id', c.cliente_id).eq('semana', semana).eq('titulo', c.titulo).maybeSingle()
      if (!ja) await ok(db.from('combinados').insert({
        cliente_id: c.cliente_id, semana, lado: c.lado, area: c.area, titulo: c.titulo, detalhe: c.detalhe,
        prazo: null, origem: `Veio da semana de ${c.semana.slice(8, 10)}/${c.semana.slice(5, 7)}`,
      }))
    }
  }
  atualizar(cliente_id)
}

export async function salvarResultado(form: FormData) {
  const db = await equipe()
  const cliente_id = t(form, 'cliente_id')
  await ok(db.from('combinados').update({ resultado: t(form, 'resultado') }).eq('id', t(form, 'id')))
  atualizar(cliente_id)
}

export async function apagarCombinado(form: FormData) {
  const db = await equipe()
  const cliente_id = t(form, 'cliente_id')
  await ok(db.from('combinados').delete().eq('id', t(form, 'id')))
  atualizar(cliente_id)
}

export async function salvarReview(form: FormData) {
  const db = await equipe()
  const cliente_id = t(form, 'cliente_id')
  const enviada = t(form, 'enviada') === '1'
  await ok(db.from('revisoes_semana').upsert({
    cliente_id, semana: t(form, 'semana'), mensagem: String(form.get('mensagem') ?? ''),
    ...(enviada ? { enviada_em: new Date().toISOString() } : {}),
  }, { onConflict: 'cliente_id,semana' }))
  atualizar(cliente_id)
}

export async function salvarContato(form: FormData) {
  const db = await equipe()
  const cliente_id = t(form, 'cliente_id')
  await ok(db.from('clientes').update({ contato_nome: t(form, 'contato_nome') }).eq('id', cliente_id))
  atualizar(cliente_id)
}

export async function salvarNorte(form: FormData) {
  const db = await equipe()
  const cliente_id = t(form, 'cliente_id')
  await ok(db.from('clientes').update({
    contato_nome: t(form, 'contato_nome'), meta: t(form, 'meta'), meta_porque: t(form, 'meta_porque'),
    meta_referencia: t(form, 'meta_referencia'), foco_atual: t(form, 'foco_atual'), pergunta_numeros: t(form, 'pergunta_numeros'),
    ...(form.has('estrategia') ? { estrategia: String(form.get('estrategia') ?? '').trim() } : {}),
  }).eq('id', cliente_id))
  atualizar(cliente_id)
}
