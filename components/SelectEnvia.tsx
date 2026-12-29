'use client'
import { useEffect, useState } from 'react'
import { useFormStatus } from 'react-dom'

// Select que salva assim que muda (dentro de um <form action={...}>).
// É controlado: o React 19 limpa o formulário depois de salvar e um select solto voltava
// para o valor antigo na tela, parecendo que não tinha salvado.
export default function SelectEnvia({ name, defaultValue, opcoes, rotulo }: {
  name: string; defaultValue: string; opcoes: { id: string; nome: string }[]; rotulo: string
}) {
  const { pending } = useFormStatus()
  const [valor, setValor] = useState(defaultValue)
  useEffect(() => { setValor(defaultValue) }, [defaultValue])
  return (
    <select
      name={name}
      value={valor}
      aria-label={rotulo}
      aria-busy={pending}
      className={`select-p${pending ? ' salvando' : ''}`}
      onChange={(e) => {
        const form = e.currentTarget.form
        setValor(e.currentTarget.value)
        // espera o React aplicar o novo valor antes de enviar
        requestAnimationFrame(() => form?.requestSubmit())
      }}
    >
      {opcoes.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
    </select>
  )
}
