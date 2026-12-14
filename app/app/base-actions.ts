'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'

async function equipe() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.auth.getUser()
  if (!data.user) redirect('/login')
  const { data: perfil } = await supabase.from('perfis').select('nome').eq('id', data.user.id).single()
  return { supabase, nome: perfil?.nome ?? 'Equipe' }
}
const t = (f: FormData, k: string) => String(f.get(k) ?? '').trim()

export async function salvarDocumento(form: FormData) {
  const { supabase, nome } = await equipe()
  const cliente_id = t(form, 'cliente_id')
  const id = t(form, 'id')
  const dados = { categoria: t(form, 'categoria') || 'outro', titulo: t(form, 'titulo') || 'Sem título', conteudo: String(form.get('conteudo') ?? ''), fontes: t(form, 'fontes'), atualizado_por: nome }
  let docId = id
  if (id) {
    const { error } = await supabase.from('documentos_cliente').update(dados).eq('id', id)
    if (error) throw new Error(error.message)
  } else {
    const { data, error } = await supabase.from('documentos_cliente').insert({ ...dados, cliente_id }).select('id').single()
    if (error) throw new Error(error.message)
    docId = data.id
  }
  revalidatePath(`/app/clientes/${cliente_id}/base`)
  redirect(`/app/clientes/${cliente_id}/base?doc=${docId}`)
}

export async function excluirDocumento(form: FormData) {
  const { supabase } = await equipe()
  const cliente_id = t(form, 'cliente_id')
  const { error } = await supabase.from('documentos_cliente').delete().eq('id', t(form, 'id'))
  if (error) throw new Error(error.message)
  revalidatePath(`/app/clientes/${cliente_id}/base`)
  redirect(`/app/clientes/${cliente_id}/base`)
}
