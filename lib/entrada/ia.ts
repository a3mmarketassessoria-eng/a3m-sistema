import 'server-only'
import { ESQUEMA, type ResultadoIA } from './regras'

// Chaves ficam só na Vercel. Transcrição: OpenAI. Organização: Anthropic (se houver chave) ou OpenAI.
const OPENAI = process.env.OPENAI_API_KEY
const ANTHROPIC = process.env.ANTHROPIC_API_KEY

export function configuracaoIA() {
  return {
    transcricao: Boolean(OPENAI),
    organizacao: Boolean(ANTHROPIC || OPENAI),
    motor: ANTHROPIC ? 'Claude' : OPENAI ? 'OpenAI' : null,
  }
}

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// Transcreve com marcação de tempo [mm:ss] para cada trecho.
export async function transcrever(arquivo: Blob, nome: string): Promise<string> {
  if (!OPENAI) throw new Error('Falta a chave OPENAI_API_KEY na Vercel para transcrever áudio.')
  if (arquivo.size > 25 * 1024 * 1024) throw new Error('Áudio acima de 25 MB. Corte em partes ou envie a transcrição como conversa.')
  // A API não reconhece .opus; o conteúdo é o mesmo de um .ogg.
  const nomeOk = nome.replace(/\.opus$/i, '.ogg').replace(/[^\w.\-]/g, '_') || 'audio.webm'
  const form = new FormData()
  form.append('file', arquivo, nomeOk)
  form.append('model', process.env.TRANSCRICAO_MODELO || 'whisper-1')
  form.append('language', 'pt')
  form.append('response_format', 'verbose_json')
  const r = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${OPENAI}` },
    body: form,
  })
  if (!r.ok) throw new Error(`Transcrição falhou (${r.status}): ${(await r.text()).slice(0, 300)}`)
  const j = (await r.json()) as { text?: string; segments?: { start: number; text: string }[] }
  if (j.segments?.length) return j.segments.map((s) => `[${mmss(s.start)}] ${s.text.trim()}`).join('\n')
  return j.text ?? ''
}

export async function organizar(instrucoes: string, material: string): Promise<ResultadoIA> {
  const pedido = `Material para organizar:\n\n${material.slice(0, 120_000)}`
  if (ANTHROPIC) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': ANTHROPIC, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.IA_MODELO || 'claude-sonnet-5-5',
        max_tokens: 8000,
        system: instrucoes,
        tools: [{ name: 'registrar_entrada', description: 'Registra o que foi encontrado no material', input_schema: ESQUEMA }],
        tool_choice: { type: 'tool', name: 'registrar_entrada' },
        messages: [{ role: 'user', content: pedido }],
      }),
    })
    if (!r.ok) throw new Error(`IA falhou (${r.status}): ${(await r.text()).slice(0, 300)}`)
    const j = (await r.json()) as { content: { type: string; input?: ResultadoIA }[] }
    const uso = j.content.find((c) => c.type === 'tool_use')
    if (!uso?.input) throw new Error('A IA não devolveu os itens.')
    return uso.input
  }
  if (!OPENAI) throw new Error('Falta uma chave de IA na Vercel (ANTHROPIC_API_KEY ou OPENAI_API_KEY).')
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${OPENAI}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: process.env.IA_MODELO || 'gpt-4.1-mini',
      messages: [
        { role: 'system', content: instrucoes },
        { role: 'user', content: pedido },
      ],
      response_format: { type: 'json_schema', json_schema: { name: 'entrada', strict: true, schema: ESQUEMA } },
    }),
  })
  if (!r.ok) throw new Error(`IA falhou (${r.status}): ${(await r.text()).slice(0, 300)}`)
  const j = (await r.json()) as { choices: { message: { content: string } }[] }
  return JSON.parse(j.choices[0]!.message.content) as ResultadoIA
}
