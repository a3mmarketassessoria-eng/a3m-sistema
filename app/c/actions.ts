'use server'

import { revalidatePath } from 'next/cache'
import { supabaseAdmin } from '@/lib/supabase/admin'

// Ações do link da cliente. Quem valida token, dona da demanda e etapa é o banco
// (funções cliente_* na migração), então um link nunca mexe no que não é dele.

const ERROS: Record<string, string> = {
  link_invalido: 'Este link não está mais ativo. Fale com a equipe A3M.',
  demanda_nao_encontrada: 'Não encontramos este conteúdo.',
  demanda_nao_esta_para_aprovacao: 'Este conteúdo já foi respondido.',
  ajuste_sem_comentario: 'Conta pra gente o que você quer mudar.',
  comentario_vazio: 'Escreva alguma coisa antes de enviar.',
  tarefa_nao_encontrada: 'Não encontramos esta tarefa.',
}
type Resultado = { ok: true } | { ok: false; erro: string }

async function rpc(nome: string, args: Record<string, unknown>, token: string): Promise<Resultado> {
  const { error } = await supabaseAdmin().rpc(nome, args)
  revalidatePath(`/c/${token}`, 'layout')
  if (!error) return { ok: true }
  const chave = Object.keys(ERROS).find((k) => error.message.includes(k))
  return { ok: false, erro: chave ? ERROS[chave]! : 'Algo deu errado. Tente de novo em instantes.' }
}

export async function responderDemanda(token: string, demanda: string, acao: 'aprovar' | 'ajuste', texto: string) {
  return rpc('cliente_responder', { p_token: token, p_demanda: demanda, p_acao: acao, p_texto: texto.slice(0, 2000) }, token)
}

export async function comentarDemanda(token: string, demanda: string, texto: string) {
  return rpc('cliente_comentar', { p_token: token, p_demanda: demanda, p_texto: texto.slice(0, 2000) }, token)
}

export async function marcarTarefa(token: string, tarefa: string, feita: boolean) {
  return rpc('cliente_marcar_tarefa', { p_token: token, p_tarefa: tarefa, p_feita: feita }, token)
}

export async function comentarTarefa(token: string, tarefa: string, texto: string) {
  return rpc('cliente_comentar_tarefa', { p_token: token, p_tarefa: tarefa, p_texto: texto.slice(0, 2000) }, token)
}
