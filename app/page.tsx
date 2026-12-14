import { redirect } from 'next/navigation'

// O link de redefinir senha do Supabase pode cair aqui com ?code=...; encaminha para a troca de senha.
export default async function Inicio({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams
  if (code) redirect(`/auth/confirmar?code=${encodeURIComponent(code)}&next=/redefinir-senha`)
  redirect('/app')
}
