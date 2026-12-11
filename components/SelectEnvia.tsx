'use client'
import { useFormStatus } from 'react-dom'

// Select que salva assim que muda (dentro de um <form action={...}>).
export default function SelectEnvia({ name, defaultValue, opcoes, rotulo }: {
  name: string; defaultValue: string; opcoes: { id: string; nome: string }[]; rotulo: string
}) {
  const { pending } = useFormStatus()
  return (
    <select
      name={name}
      defaultValue={defaultValue}
      aria-label={rotulo}
      disabled={pending}
      className="select-p"
      onChange={(e) => e.currentTarget.form?.requestSubmit()}
    >
      {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
    </select>
  )
}
