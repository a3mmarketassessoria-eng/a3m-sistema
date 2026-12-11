'use client'
import { useState, useTransition } from 'react'
import { mudarStatus } from '@/app/app/actions'
import { STATUS, type Status } from '@/lib/tipos'

// Muda a etapa assim que escolhe, sem botão. Mostra "Salvando..." para não parecer travado.
export default function StatusEtapa({ id, atual }: { id: string; atual: Status }) {
  const [valor, setValor] = useState(atual)
  const [salvando, iniciar] = useTransition()
  const [ok, setOk] = useState(false)
  return (
    <div className="destaque">
      <label htmlFor="status">Etapa {salvando ? '· salvando...' : ok ? '· salvo' : ''}</label>
      <select
        id="status"
        value={valor}
        disabled={salvando}
        onChange={(e) => {
          const novo = e.target.value as Status
          setValor(novo)
          setOk(false)
          iniciar(async () => {
            await mudarStatus(id, novo)
            setOk(true)
          })
        }}
      >
        {STATUS.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
      </select>
    </div>
  )
}
