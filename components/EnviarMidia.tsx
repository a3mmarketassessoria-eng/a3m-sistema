'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import * as tus from 'tus-js-client'
import { LIMITE_ENVIO_MB } from '@/lib/tipos'
import { supabaseNavegador } from '@/lib/supabase/browser'
import { definirCapa, registrarMidias } from '@/app/app/actions'
import { capaDoVideo } from '@/lib/capa'

// modo 'material': vídeo ou imagens que a cliente vai aprovar (cada envio vira uma versão)
// modo 'capa': só a capa do conteúdo, separada do material
type Props = { demandaId: string; clienteId: string; modo?: 'material' | 'capa'; rotulo?: string; aceita?: 'video' | 'imagem' | 'ambos'; multiplos?: boolean; dica?: string }

type Preparado = { arquivo: File; tipo: 'video' | 'imagem'; capa: Blob | null; capaUrl: string | null; aviso: string | null }

const BUCKET = 'midia'
const PEDACO = 6 * 1024 * 1024 // o Supabase exige pedaços de exatamente 6 MB no envio retomável

function enviar(arquivo: Blob, caminho: string, tipo: string, token: string, aoProgredir: (n: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const up = new tus.Upload(arquivo, {
      endpoint: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/upload/resumable`,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: { authorization: `Bearer ${token}`, 'x-upsert': 'false' },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      metadata: { bucketName: BUCKET, objectName: caminho, contentType: tipo, cacheControl: '3600' },
      chunkSize: PEDACO,
      onError: reject,
      onProgress: (enviado) => aoProgredir(enviado),
      onSuccess: () => resolve(),
    })
    up.findPreviousUploads().then((anteriores) => {
      if (anteriores.length) up.resumeFromPreviousUpload(anteriores[0]!)
      up.start()
    })
  })
}

export default function EnviarMidia({ demandaId, clienteId, modo = 'material', rotulo, aceita = 'ambos', multiplos = true, dica }: Props) {
  const ehCapa = modo === 'capa'
  const router = useRouter()
  const entrada = useRef<HTMLInputElement>(null)
  const [itens, setItens] = useState<Preparado[]>([])
  const [preparando, setPreparando] = useState(false)
  const [progresso, setProgresso] = useState<number | null>(null)
  const [erro, setErro] = useState('')

  async function escolher(lista: FileList | null) {
    if (!lista?.length) return
    setErro('')
    setPreparando(true)
    const novos: Preparado[] = []
    // A ordem dos slides/telas segue o nome do arquivo (01, 02, 03...).
    const ordenados = Array.from(lista).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }))
    for (const arquivo of ordenados.slice(0, ehCapa || !multiplos ? 1 : 20)) {
      const tipo = arquivo.type.startsWith('video/') ? 'video' : 'imagem'
      if (ehCapa && tipo !== 'imagem') {
        setErro('A capa precisa ser uma imagem (JPG ou PNG).')
        continue
      }
      if (!ehCapa && aceita !== 'ambos' && tipo !== aceita) {
        setErro(aceita === 'video' ? 'Aqui entra o vídeo (MP4 ou MOV).' : 'Aqui entram imagens (JPG ou PNG).')
        continue
      }
      if (arquivo.size > LIMITE_ENVIO_MB * 1024 * 1024) {
        setErro(`${arquivo.name} tem ${(arquivo.size / 1024 / 1024).toFixed(0)} MB e o limite de envio é ${LIMITE_ENVIO_MB} MB. Suba no Drive e cole o link do vídeo no campo logo abaixo.`)
        continue
      }
      if (tipo === 'video') {
        const { capa, aviso } = await capaDoVideo(arquivo)
        novos.push({ arquivo, tipo, capa, capaUrl: capa ? URL.createObjectURL(capa) : null, aviso })
      } else {
        novos.push({ arquivo, tipo, capa: null, capaUrl: URL.createObjectURL(arquivo), aviso: null })
      }
    }
    setItens(novos)
    setPreparando(false)
  }

  async function subir() {
    setErro('')
    const supabase = supabaseNavegador()
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (!token) return setErro('Sua sessão expirou. Entre de novo.')

    const total = itens.reduce((s, it) => s + it.arquivo.size + (it.tipo === 'video' ? it.capa?.size ?? 0 : 0), 0)
    let concluido = 0
    setProgresso(0)
    const registro: Parameters<typeof registrarMidias>[1] = []
    try {
      if (ehCapa) {
        const it = itens[0]!
        const ext = (it.arquivo.name.split('.').pop() || 'jpg').toLowerCase()
        const caminho = `${clienteId}/${demandaId}/capa-${Date.now()}.${ext}`
        await enviar(it.arquivo, caminho, it.arquivo.type || 'image/jpeg', token, (n) => setProgresso(Math.round((n / total) * 100)))
        await definirCapa(demandaId, caminho)
        setItens([])
        setProgresso(null)
        router.refresh()
        return
      }
      for (const [i, it] of itens.entries()) {
        const base = `${clienteId}/${demandaId}/${Date.now()}-${i}`
        const ext = (it.arquivo.name.split('.').pop() || (it.tipo === 'video' ? 'mp4' : 'jpg')).toLowerCase()
        const caminho = `${base}.${ext}`
        await enviar(it.arquivo, caminho, it.arquivo.type || 'application/octet-stream', token, (n) =>
          setProgresso(Math.round(((concluido + n) / total) * 100)),
        )
        concluido += it.arquivo.size
        let capa_caminho: string | null = null
        if (it.tipo === 'video' && it.capa) {
          capa_caminho = `${base}-capa.jpg`
          await enviar(it.capa, capa_caminho, 'image/jpeg', token, (n) => setProgresso(Math.round(((concluido + n) / total) * 100)))
          concluido += it.capa.size
        }
        registro.push({ tipo: it.tipo, caminho, capa_caminho, ordem: i, nome_original: it.arquivo.name, tamanho_bytes: it.arquivo.size })
      }
      await registrarMidias(demandaId, registro)
      setItens([])
      setProgresso(null)
      router.refresh()
    } catch (e) {
      setProgresso(null)
      setErro('O envio parou no meio. Clique em enviar de novo: ele continua de onde parou. ' + (e instanceof Error ? e.message : ''))
    }
  }

  return (
    <div className="enviar">
      <input
        ref={entrada}
        type="file"
        accept={ehCapa || aceita === 'imagem' ? 'image/*' : aceita === 'video' ? 'video/*' : 'video/*,image/*'}
        multiple={!ehCapa && multiplos}
        hidden
        onChange={(e) => escolher(e.target.files)}
      />
      {itens.length === 0 && (
        <button type="button" className="enviar-area" onClick={() => entrada.current?.click()} disabled={preparando}>
          {preparando ? 'Preparando...' : rotulo ?? (ehCapa ? 'Subir capa' : 'Subir material editado (vídeo ou imagens)')}
        </button>
      )}
      {itens.length > 0 && (
        <div className="enviar-lista">
          {itens.map((it, i) => (
            <div key={i} className="enviar-item">
              {itens.length > 1 && <span className="enviar-ordem">{i + 1}</span>}
              {it.capaUrl ? <img src={it.capaUrl} alt="" className="enviar-capa" /> : <div className="enviar-capa vazia">Sem capa</div>}
              <div className="enviar-info">
                <strong>{it.arquivo.name}</strong>
                <span>{(it.arquivo.size / 1024 / 1024).toFixed(1)} MB · {it.tipo === 'video' ? 'vídeo' : 'imagem'}</span>
                {it.aviso && <span className="aviso">{it.aviso}</span>}

              </div>
            </div>
          ))}
          {progresso !== null ? (
            <div className="barra-progresso" role="progressbar" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100}>
              <div style={{ width: `${progresso}%` }} />
              <span>{progresso}%</span>
            </div>
          ) : (
            <div className="acoes">
              <button type="button" className="btn" onClick={() => setItens([])}>Cancelar</button>
              <button type="button" className="btn btn-escuro" onClick={subir}>Enviar {itens.length > 1 ? `${itens.length} arquivos` : ''}</button>
            </div>
          )}
        </div>
      )}
      {dica && itens.length === 0 && <p className="enviar-dica">{dica}</p>}
      {erro && <p className="erro">{erro}</p>}
    </div>
  )
}
