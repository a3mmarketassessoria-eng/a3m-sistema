'use client'
import { useEffect, useRef, useState } from 'react'
import { playerDrive } from '@/lib/tipos'

// Tamanho em que o player do Drive desenha o vídeo vertical sem faixas. Abaixo disso ele não encolhe:
// desenha maior e desloca o vídeo, e aparece uma faixa preta na lateral.
const LARGURA = 405
const ALTURA = 720

// Vídeo do Drive num quadro 9:16. Primeiro tenta o player do navegador pelo endereço público do arquivo.
// Se o Drive não entregar direto (vídeos grandes), usa o player do Drive no tamanho cheio e reduz em escala.
export default function VideoDrive({ id, titulo = 'Vídeo', capa }: { id: string; titulo?: string; capa?: string | null }) {
  const [reserva, setReserva] = useState(false)
  const [escala, setEscala] = useState(1)
  const quadro = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = quadro.current
    if (!el) return
    const medir = () => setEscala(el.clientWidth / LARGURA)
    medir()
    const obs = new ResizeObserver(medir)
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  return (
    <div className="drive-quadro" ref={quadro}>
      {reserva ? (
        <iframe
          src={playerDrive(id)}
          allow="autoplay; fullscreen"
          allowFullScreen
          title={titulo}
          style={{ width: LARGURA, height: ALTURA, transform: `scale(${escala})`, transformOrigin: 'top left' }}
        />
      ) : (
        <video src={`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`} poster={capa ?? undefined} controls playsInline preload="metadata" onError={() => setReserva(true)}>
          Seu navegador não conseguiu abrir o vídeo.
        </video>
      )}
    </div>
  )
}
