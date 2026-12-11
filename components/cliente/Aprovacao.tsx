'use client'
import { useState, useTransition } from 'react'
import { comentarDemanda, responderDemanda } from '@/app/c/actions'

type Props = { token: string; demandaId: string; paraAprovar: boolean }

export default function Aprovacao({ token, demandaId, paraAprovar }: Props) {
  const [modo, setModo] = useState<'inicio' | 'ajuste' | 'aprovado' | 'enviado'>('inicio')
  const [texto, setTexto] = useState('')
  const [comentario, setComentario] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, iniciar] = useTransition()

  function acao(tipo: 'aprovar' | 'ajuste') {
    setErro('')
    iniciar(async () => {
      const r = await responderDemanda(token, demandaId, tipo, tipo === 'ajuste' ? texto : '')
      if (r.ok) setModo(tipo === 'aprovar' ? 'aprovado' : 'enviado')
      else setErro(r.erro)
    })
  }

  if (modo === 'aprovado' || modo === 'enviado') {
    return (
      <div className={`c-resultado ${modo}`}>
        <strong>{modo === 'aprovado' ? 'Aprovado. Obrigada!' : 'Pedido de ajuste enviado'}</strong>
        <span>
          {modo === 'aprovado'
            ? 'O conteúdo segue para a agenda. Você não precisa fazer mais nada.'
            : 'A equipe ajusta e o conteúdo volta para cá. A gente te avisa quando estiver pronto.'}
        </span>
      </div>
    )
  }

  return (
    <div className="c-aprovacao">
      {paraAprovar && modo === 'inicio' && (
        <div className="c-botoes">
          <button type="button" className="c-btn c-btn-borda" onClick={() => setModo('ajuste')}>Pedir ajuste</button>
          <button type="button" className="c-btn c-btn-destaque" disabled={enviando} onClick={() => acao('aprovar')}>
            {enviando ? 'Enviando...' : 'Aprovar'}
          </button>
        </div>
      )}

      {paraAprovar && modo === 'ajuste' && (
        <div className="c-bloco">
          <label htmlFor="ajuste" className="c-label">O que você quer mudar?</label>
          <textarea id="ajuste" rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
          <div className="c-botoes">
            <button type="button" className="c-btn c-btn-borda" onClick={() => setModo('inicio')}>Voltar</button>
            <button type="button" className="c-btn c-btn-escuro" disabled={enviando || !texto.trim()} onClick={() => acao('ajuste')}>
              {enviando ? 'Enviando...' : 'Enviar para a equipe'}
            </button>
          </div>
        </div>
      )}

      {!paraAprovar && (
        <form
          className="c-bloco"
          onSubmit={(e) => {
            e.preventDefault()
            iniciar(async () => {
              const r = await comentarDemanda(token, demandaId, comentario)
              if (r.ok) setComentario('')
              else setErro(r.erro)
            })
          }}
        >
          <label htmlFor="comentario" className="c-label">Comentar</label>
          <textarea id="comentario" rows={3} value={comentario} onChange={(e) => setComentario(e.target.value)} />
          <button className="c-btn c-btn-escuro" disabled={enviando || !comentario.trim()}>Enviar</button>
        </form>
      )}
      {erro && <p className="erro">{erro}</p>}
    </div>
  )
}
