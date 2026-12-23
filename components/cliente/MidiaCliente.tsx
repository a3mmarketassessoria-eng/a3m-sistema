'use client'
import { useRef, useState } from 'react'
import VideoDrive from '@/components/VideoDrive'

type M = { id: string; tipo: 'video' | 'imagem'; url: string | null; capa: string | null; drive?: string | null }

// Vídeo: player nativo do celular (toca em tela cheia no iPhone e no Android).
// Imagens: carrossel que desliza com o dedo, como no Instagram.
export default function MidiaCliente({ midias, compacto = false, proporcao, primeiro }: { midias: M[]; compacto?: boolean; proporcao?: string; primeiro?: string }) {
  const trilho = useRef<HTMLDivElement>(null)
  const [atual, setAtual] = useState(0)

  if (midias.length === 1 && midias[0]!.tipo === 'video') {
    const v = midias[0]!
    if (v.drive) return <VideoDrive id={v.drive} capa={v.capa} />
    return (
      <video className={compacto ? 'c-video c-video-compacto' : 'c-video'} src={v.url ?? undefined} poster={v.capa ?? undefined} controls playsInline preload="metadata">
        Seu navegador não conseguiu abrir o vídeo.
      </video>
    )
  }

  return (
    <div className={`c-carrossel${proporcao && proporcao !== 'auto' ? ' c-carrossel-fixo' : ''}`} style={proporcao && proporcao !== 'auto' ? { ['--proporcao' as string]: proporcao } : undefined}>
      {midias.length > 1 && (
        <span className="c-contador">{atual + 1} de {midias.length}{atual === 0 && primeiro ? ` · ${primeiro}` : ''}</span>
      )}
      <div
        ref={trilho}
        className="c-carrossel-trilho"
        onScroll={(e) => {
          const el = e.currentTarget
          setAtual(Math.round(el.scrollLeft / el.clientWidth))
        }}
      >
        {midias.map((m) =>
          m.drive ? (
            <div key={m.id} className="c-slide-drive"><VideoDrive id={m.drive} /></div>
          ) : m.tipo === 'video' ? (
            <video key={m.id} src={m.url ?? undefined} poster={m.capa ?? undefined} controls playsInline preload="metadata" />
          ) : (
            <img key={m.id} src={m.url ?? undefined} alt="" />
          ),
        )}
      </div>
      {midias.length > 1 && (
        <div className="c-pontos">
          {midias.map((m, i) => (
            <button
              key={m.id}
              type="button"
              aria-label={`Ir para ${i + 1} de ${midias.length}`}
              className={i === atual ? 'on' : ''}
              onClick={() => trilho.current?.scrollTo({ left: i * trilho.current.clientWidth, behavior: 'smooth' })}
            />
          ))}
        </div>
      )}
    </div>
  )
}
