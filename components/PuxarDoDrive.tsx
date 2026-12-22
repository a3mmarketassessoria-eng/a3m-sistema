'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { importarDoDrive } from '@/app/app/drive-actions'

export default function PuxarDoDrive({ id, temMaterial }: { id: string; temMaterial: boolean }) {
  const [pendente, iniciar] = useTransition()
  const [msg, setMsg] = useState('')
  const router = useRouter()
  return (
    <div className="puxar-drive">
      <button
        type="button"
        className="btn"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            setMsg('')
            const r = await importarDoDrive(id)
            setMsg(r)
            router.refresh()
          })
        }
      >
        {pendente ? 'Puxando do Drive...' : temMaterial ? 'Atualizar com a pasta do Drive' : 'Puxar do Drive (material editado)'}
      </button>
      {msg && <span className="nota">{msg}</span>}
    </div>
  )
}
