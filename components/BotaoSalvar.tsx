'use client'
import { useFormStatus } from 'react-dom'

export default function BotaoSalvar({ texto = 'Salvar' }: { texto?: string }) {
  const { pending } = useFormStatus()
  return <button className="btn btn-escuro" disabled={pending}>{pending ? 'Salvando...' : texto}</button>
}
