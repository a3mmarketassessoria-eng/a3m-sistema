// Tira um quadro do vídeo no próprio navegador para virar a capa.
// Se o navegador não consegue abrir o vídeo, o celular da cliente provavelmente também não vai.
export function capaDoVideo(arquivo: File): Promise<{ capa: Blob | null; aviso: string | null }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(arquivo)
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.src = url
    const fim = (capa: Blob | null, aviso: string | null) => {
      clearTimeout(limite)
      URL.revokeObjectURL(url)
      resolve({ capa, aviso })
    }
    const limite = setTimeout(
      () => fim(null, 'Não consegui abrir este vídeo para gerar a capa. Exporte em MP4 (H.264) para garantir que rode no celular da cliente, ou suba uma capa manual.'),
      15000,
    )
    video.onerror = () =>
      fim(null, 'Este formato de vídeo não abre no navegador. Exporte em MP4 (H.264) para a cliente conseguir assistir.')
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(1, (video.duration || 2) / 3)
    }
    video.onseeked = () => {
      const largura = Math.min(video.videoWidth, 1080)
      const altura = Math.round((video.videoHeight / video.videoWidth) * largura)
      const canvas = document.createElement('canvas')
      canvas.width = largura
      canvas.height = altura
      canvas.getContext('2d')!.drawImage(video, 0, 0, largura, altura)
      canvas.toBlob((b) => fim(b, null), 'image/jpeg', 0.82)
    }
  })
}

