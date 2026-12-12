'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseNavegador } from '@/lib/supabase/browser'
import { processarEntrada } from '@/app/app/entrada/actions'

type Modo = 'gravar' | 'arquivo' | 'colar'
const AUDIO = /\.(ogg|opus|m4a|mp3|wav|webm|mp4|mpeg|mpga|aac)$/i

export default function NovaEntrada({ clientes, clienteInicial, avisoConfig }: { clientes: { id: string; nome: string }[]; clienteInicial: string; avisoConfig: string }) {
  const router = useRouter()
  const [modo, setModo] = useState<Modo>('gravar')
  const [cliente, setCliente] = useState(clienteInicial)
  const [gravando, setGravando] = useState(false)
  const [segundos, setSegundos] = useState(0)
  const [audio, setAudio] = useState<{ blob: Blob; nome: string; url: string } | null>(null)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [texto, setTexto] = useState('')
  const [etapa, setEtapa] = useState('')
  const [erro, setErro] = useState('')
  const gravador = useRef<MediaRecorder | null>(null)
  const pedacos = useRef<Blob[]>([])

  useEffect(() => {
    if (!gravando) return
    const t = setInterval(() => setSegundos((s) => s + 1), 1000)
    return () => clearInterval(t)
  }, [gravando])

  async function alternarGravacao() {
    setErro('')
    if (gravando) {
      gravador.current?.stop()
      setGravando(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const tipo = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4'
      const rec = new MediaRecorder(stream, { mimeType: tipo })
      pedacos.current = []
      rec.ondataavailable = (ev) => ev.data.size && pedacos.current.push(ev.data)
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(pedacos.current, { type: tipo })
        setAudio({ blob, nome: `gravacao.${tipo === 'audio/webm' ? 'webm' : 'mp4'}`, url: URL.createObjectURL(blob) })
      }
      rec.start(1000)
      gravador.current = rec
      setAudio(null)
      setSegundos(0)
      setGravando(true)
    } catch {
      setErro('Não consegui acessar o microfone. Libere o microfone no navegador e tente de novo.')
    }
  }

  const tempo = `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
  const pronto = cliente && !etapa && (modo === 'gravar' ? Boolean(audio) && !gravando : modo === 'arquivo' ? Boolean(arquivo) : texto.trim().length > 10)

  async function enviar() {
    setErro('')
    try {
      let dados: Parameters<typeof processarEntrada>[0]
      const sobeAudio = async (blob: Blob, nome: string) => {
        setEtapa('Enviando o áudio')
        const limpo = nome.normalize('NFD').replace(/[^\w.\-]/g, '_')
        const caminho = `${cliente}/${Date.now()}-${limpo}`
        const { error } = await supabaseNavegador().storage.from('entradas').upload(caminho, blob, { contentType: blob.type || 'audio/ogg' })
        if (error) throw new Error(`Não consegui enviar o áudio: ${error.message}`)
        return caminho
      }
      if (modo === 'gravar' && audio) {
        dados = { clienteId: cliente, tipo: 'audio', caminho: await sobeAudio(audio.blob, audio.nome) }
      } else if (modo === 'arquivo' && arquivo) {
        if (AUDIO.test(arquivo.name) || arquivo.type.startsWith('audio/')) {
          dados = { clienteId: cliente, tipo: 'audio', caminho: await sobeAudio(arquivo, arquivo.name) }
        } else {
          dados = { clienteId: cliente, tipo: 'arquivo', conteudo: await arquivo.text() }
        }
      } else {
        dados = { clienteId: cliente, tipo: 'conversa', conteudo: texto }
      }
      setEtapa(dados.tipo === 'audio' ? 'Transcrevendo e organizando. Leva até um minuto.' : 'Organizando. Leva alguns segundos.')
      const r = await processarEntrada(dados)
      if (r.erro) throw new Error(r.erro)
      router.push(`/app/entrada/${r.id}`)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Algo deu errado.')
      setEtapa('')
    }
  }

  return (
    <div className="painel entrada-nova">
      {avisoConfig && <p className="aviso">{avisoConfig}</p>}
      <span className="passo">1. O que você quer enviar</span>
      <div className="entrada-modos">
        <button type="button" className={`entrada-modo ${modo === 'gravar' ? 'on' : ''}`} onClick={() => setModo('gravar')}>Gravar agora</button>
        <button type="button" className={`entrada-modo ${modo === 'arquivo' ? 'on' : ''}`} onClick={() => setModo('arquivo')}>Enviar arquivo</button>
        <button type="button" className={`entrada-modo ${modo === 'colar' ? 'on' : ''}`} onClick={() => setModo('colar')}>Colar conversa</button>
      </div>

      {modo === 'gravar' && (
        <div className="entrada-gravar">
          <button type="button" className={`btn-gravar ${gravando ? 'gravando' : ''}`} onClick={alternarGravacao}>
            <span className="ponto" aria-hidden="true" />
            {gravando ? `Parar · ${tempo}` : audio ? 'Gravar de novo' : 'Começar a gravar'}
          </button>
          {audio && !gravando && <audio src={audio.url} controls className="entrada-audio" />}
        </div>
      )}
      {modo === 'arquivo' && (
        <label className="entrada-arquivo">
          <input type="file" accept="audio/*,.ogg,.opus,.m4a,.mp3,.wav,.webm,.txt" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
          <span>{arquivo ? `${arquivo.name} · ${(arquivo.size / 1024 / 1024).toFixed(1)} MB` : 'Áudio do WhatsApp (.ogg, .opus), gravação de reunião ou conversa exportada (.txt)'}</span>
        </label>
      )}
      {modo === 'colar' && (
        <textarea className="entrada-colar" rows={10} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Cole aqui a conversa do WhatsApp ou a transcrição da reunião" aria-label="Conversa" />
      )}

      <span className="passo">2. De qual cliente é</span>
      <select value={cliente} onChange={(e) => setCliente(e.target.value)} aria-label="Cliente">
        <option value="">Escolha o cliente</option>
        {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select>

      <button type="button" className="btn btn-escuro entrada-enviar" disabled={!pronto} onClick={enviar}>
        {etapa || 'Transcrever e organizar'}
      </button>
      {erro && <p className="erro">{erro}</p>}
      <p className="nota">O áudio e a transcrição ficam só com a equipe. Nada vai para o link da cliente sem você revisar e aplicar.</p>
    </div>
  )
}
