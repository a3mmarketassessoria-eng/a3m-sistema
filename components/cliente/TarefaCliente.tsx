'use client'
import { useOptimistic, useState, useTransition } from 'react'
import { comentarTarefa, marcarTarefa } from '@/app/c/actions'
import { dataComDia } from '@/lib/tipos'

type Tarefa = {
  id: string; titulo: string; detalhe: string; prazo: string | null; feita: boolean; origem: string
  comentarios_tarefa: { id: string; autor: string; autor_nome: string; texto: string }[]
}

export default function TarefaCliente({ token, tarefa }: { token: string; tarefa: Tarefa }) {
  const [feita, setFeita] = useOptimistic(tarefa.feita)
  const [, iniciar] = useTransition()
  const [aberta, setAberta] = useState(false)
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')
  const n = tarefa.comentarios_tarefa.length

  return (
    <div className="c-tarefa">
      <button
        type="button"
        className={`c-check${feita ? ' on' : ''}`}
        aria-label={feita ? 'Desmarcar' : 'Marcar como feita'}
        aria-pressed={feita}
        onClick={() => iniciar(async () => {
          setFeita(!feita)
          const r = await marcarTarefa(token, tarefa.id, !feita)
          if (!r.ok) setErro(r.erro)
        })}
      >{feita ? '✓' : ''}</button>
      <div className="c-tarefa-info">
        <span className={`c-tarefa-titulo${feita ? ' feita' : ''}`}>{tarefa.titulo}</span>
        <span className="c-sub">{[tarefa.prazo ? `Até ${dataComDia(tarefa.prazo)}` : '', tarefa.origem].filter(Boolean).join(' · ')}</span>
        {tarefa.detalhe && <span className="c-sub">{tarefa.detalhe}</span>}
        <button type="button" className="c-link" onClick={() => setAberta(!aberta)}>
          {n ? `${n} comentário${n > 1 ? 's' : ''}` : 'Comentar'}
        </button>
        {aberta && (
          <div className="c-comentarios">
            {tarefa.comentarios_tarefa.map((c) => <p key={c.id}><strong>{c.autor_nome}:</strong> {c.texto}</p>)}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                iniciar(async () => {
                  const r = await comentarTarefa(token, tarefa.id, texto)
                  if (r.ok) setTexto('')
                  else setErro(r.erro)
                })
              }}
            >
              <label className="sr">Comentário</label>
              <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} placeholder="Escreva aqui" />
              <button className="c-btn c-btn-escuro">Enviar</button>
            </form>
          </div>
        )}
        {erro && <span className="erro">{erro}</span>}
      </div>
    </div>
  )
}
