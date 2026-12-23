'use client'
import { useState } from 'react'
import { playerDrive } from '@/lib/tipos'

// Vídeo do Drive no player do próprio navegador, preenchendo o quadro 9:16 sem faixas.
// Usa o endereço público do arquivo (sem chave nenhuma). Se o Drive não entregar direto, cai no player do Drive.
export default function VideoDrive({ id, titulo = 'Vídeo', capa }: { id: string; titulo?: string; capa?: string | null }) {
  const [reserva, setReserva] = useState(false)
  return (
    <div className="drive-quadro">
      {reserva ? (
        <iframe src={playerDrive(id)} allow="autoplay; fullscreen" allowFullScreen title={titulo} />
      ) : (
        <video src={`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`} poster={capa ?? undefined} controls playsInline preload="metadata" onError={() => setReserva(true)}>
          Seu navegador não conseguiu abrir o vídeo.
        </video>
      )}
    </div>
  )
}
