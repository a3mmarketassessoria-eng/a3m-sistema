import { playerDrive } from '@/lib/tipos'

// Player do Drive num quadro 9:16. O iframe fica um pouco mais largo que o quadro e o excesso é cortado:
// assim as faixas pretas que o player do Drive põe nas laterais não aparecem.
export default function VideoDrive({ id, titulo = 'Vídeo' }: { id: string; titulo?: string }) {
  return (
    <div className="drive-quadro">
      <iframe src={playerDrive(id)} allow="autoplay; fullscreen" allowFullScreen title={titulo} />
    </div>
  )
}
