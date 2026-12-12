'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { processarEntrada } from '@/app/app/entrada/actions'

type Modo = 'arquivo' | 'colar'

export default function NovaEntrada({ clientes, clienteInicial, comIA }: { clientes: { id: string; nome: string }[]; clienteInicial: string; comIA: boolean }) {
  const router = useRouter()
  const [modo, setModo] = useState<Modo>('colar')
  const [cliente, setCliente] = useState(clienteInicial)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [texto, setTexto] = useState('')
  const [etapa, setEtapa] = useState('')
  const [erro, setErro] = useState('')

  const pronto = cliente && !etapa && (modo === 'arquivo' ? Boolean(arquivo) : texto.trim().length > 10)

  async function enviar() {
    setErro('')
    try {
      const conteudo = modo === 'arquivo' && arquivo ? await arquivo.text() : texto
      setEtapa(comIA ? 'Organizando. Leva alguns segundos.' : 'Guardando')
      const r = await processarEntrada({ clienteId: cliente, tipo: modo === 'arquivo' ? 'arquivo' : 'conversa', conteudo })
      if (r.erro) throw new Error(r.erro)
      router.push(`/app/entrada/${r.id}`)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Algo deu errado.')
      setEtapa('')
    }
  }

  return (
    <div className="painel entrada-nova">
      <span className="passo">1. O que você quer enviar</span>
      <div className="entrada-modos dois">
        <button type="button" className={`entrada-modo ${modo === 'colar' ? 'on' : ''}`} onClick={() => setModo('colar')}>Colar conversa</button>
        <button type="button" className={`entrada-modo ${modo === 'arquivo' ? 'on' : ''}`} onClick={() => setModo('arquivo')}>Enviar arquivo .txt</button>
      </div>
      {modo === 'arquivo' && (
        <label className="entrada-arquivo">
          <input type="file" accept=".txt,text/plain" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
          <span>{arquivo ? arquivo.name : 'Conversa exportada do WhatsApp (.txt) ou transcrição de reunião'}</span>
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
        {etapa || (comIA ? 'Organizar' : 'Guardar para organizar no Claude')}
      </button>
      {erro && <p className="erro">{erro}</p>}
      <p className="nota">{comIA ? 'Nada vai para o link da cliente sem você revisar e aplicar.' : 'A conversa fica guardada só para a equipe. Para organizar, no Claude diga: "organiza as entradas pendentes do CRM A3M". Nada vai para o link da cliente sem alguém confirmar.'}</p>
    </div>
  )
}
