import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'

export default async function InicioEquipe() {
  const supabase = await supabaseServidor()
  const { data } = await supabase.from('clientes').select('id').eq('ativo', true).order('nome').limit(1)
  if (data?.[0]) redirect(`/app/clientes/${data[0].id}`)
  return <p>Nenhum cliente cadastrado ainda.</p>
}
