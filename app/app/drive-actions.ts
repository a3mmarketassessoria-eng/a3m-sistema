'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { supabaseServidor } from '@/lib/supabase/server'
import { baixar, idDaPasta, listarImagens, listarVideos } from '@/lib/drive'
import { idArquivoDrive, layoutDe } from '@/lib/tipos'

// Puxa as imagens da pasta "Material editado" para o material da cliente, na ordem do nome (01, 02, 03...).
// Usado pelo botão "Puxar do Drive" e, sozinho, quando a demanda vai para aprovação.
export async function importarDoDrive(demandaId: string, automatico = false): Promise<string> {
  const supabase = await supabaseServidor()
  const { data: u } = await supabase.auth.getUser()
  if (!u.user) redirect('/login')
  const { data: perfil } = await supabase.from('perfis').select('id, nome').eq('id', u.user.id).single()
  const { data: d } = await supabase.from('demandas').select('id, cliente_id, formato, link_editado').eq('id', demandaId).single()
  if (!d || !perfil) return 'Demanda não encontrada.'

  const nota = async (texto: string) => {
    await supabase.from('comentarios').insert({ demanda_id: d.id, autor: 'sistema', autor_nome: 'Sistema', texto, interno: true })
  }
  const lay = layoutDe(d.formato)
  if (lay.aceita === 'video') return ligarVideo(d, automatico, nota)
  const pasta = idDaPasta(d.link_editado)
  if (!pasta) return 'Coloque o link da pasta em Material editado.'

  try {
    // Stories aceitam imagem e vídeo. O vídeo não é copiado: entra como "drive:<id>" e toca pelo Drive.
    const imagens = (await listarImagens(pasta)).map((a) => ({ ...a, video: false }))
    const videos = lay.aceita === 'ambos' ? (await listarVideos(pasta)).map((a) => ({ ...a, video: true })) : []
    const arquivos = [...imagens, ...videos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
    if (!arquivos.length) {
      if (!automatico) await nota(`Puxar do Drive: a pasta de material editado não tem ${lay.aceita === 'ambos' ? 'imagens nem vídeos' : 'imagens'} ainda.`)
      return lay.aceita === 'ambos' ? 'A pasta não tem imagens nem vídeos.' : 'A pasta não tem imagens.'
    }
    const { data: atuais } = await supabase.from('midias').select('nome_original, versao').eq('demanda_id', d.id).eq('atual', true)
    const nomesAtuais = (atuais ?? []).map((a) => a.nome_original).sort().join('|')
    if (nomesAtuais && nomesAtuais === arquivos.map((a) => a.nome).sort().join('|')) return 'O material já está igual ao da pasta.'

    const lista = lay.multiplos ? arquivos : arquivos.slice(0, 1)
    const registros = []
    for (const [i, a] of lista.entries()) {
      if (a.video) {
        registros.push({ tipo: 'video' as const, caminho: `drive:${a.id}`, capa_caminho: null, ordem: i, nome_original: a.nome, tamanho_bytes: 0 })
        continue
      }
      const { dados, tipo } = await baixar(a.id)
      const ext = (a.nome.split('.').pop() || 'png').toLowerCase()
      const caminho = `${d.cliente_id}/${d.id}/${Date.now()}-${i}.${ext}`
      const { error } = await supabase.storage.from('midia').upload(caminho, dados, { contentType: tipo, cacheControl: '3600' })
      if (error) throw new Error(error.message)
      registros.push({ tipo: 'imagem' as const, caminho, capa_caminho: null, ordem: i, nome_original: a.nome, tamanho_bytes: dados.byteLength })
    }
    const { data: ant } = await supabase.from('midias').select('versao').eq('demanda_id', d.id).order('versao', { ascending: false }).limit(1)
    const versao = (ant?.[0]?.versao ?? 0) + 1
    await supabase.from('midias').update({ atual: false }).eq('demanda_id', d.id).eq('atual', true)
    const { error } = await supabase.from('midias').insert(registros.map((r) => ({ ...r, demanda_id: d.id, versao, atual: true, enviado_por: perfil.id })))
    if (error) throw new Error(error.message)
    const qtd = registros.length === 1 ? (registros[0]!.tipo === 'video' ? '1 vídeo' : '1 imagem') : `${registros.length} arquivos`
    await nota(`${automatico ? 'Ao ir para aprovação, o' : 'O'} material foi puxado da pasta do Drive: versão ${versao}, ${qtd}.`)
    revalidatePath(`/app/demandas/${d.id}`)
    return `Pronto: ${qtd}.`
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    await nota(`Não consegui puxar o material do Drive: ${msg}`)
    revalidatePath(`/app/demandas/${d.id}`)
    return `Não consegui: ${msg}`
  }
}

// Reels: o vídeo não é copiado para o sistema. A demanda guarda o link do arquivo no Drive e mostra o player de lá.
// Material editado pode ser o link do próprio vídeo ou da pasta; na pasta, vale o último vídeo pela ordem do nome (v1, v2...).
// A capa vem da mesma pasta, pela regra do carrossel: a imagem com "capa" no nome; sem ela, a primeira pela ordem do nome.
async function ligarVideo(d: { id: string; cliente_id: string; link_editado: string }, automatico: boolean, nota: (t: string) => Promise<void>): Promise<string> {
  const supabase = await supabaseServidor()
  const feito: string[] = []
  try {
    let id = idArquivoDrive(d.link_editado)
    let nome = ''
    const pasta = id ? null : idDaPasta(d.link_editado)
    if (!id) {
      if (!pasta) return 'Coloque o link do vídeo ou da pasta em Material editado.'
      const videos = await listarVideos(pasta)
      if (videos.length) {
        const ultimo = videos[videos.length - 1]!
        id = ultimo.id
        nome = ultimo.nome
      }
    }
    const { data: atual } = await supabase.from('demandas').select('video_drive, capa_caminho').eq('id', d.id).single()

    if (id && idArquivoDrive(atual?.video_drive) !== id) {
      await supabase.from('demandas').update({ video_drive: `https://drive.google.com/file/d/${id}/view` }).eq('id', d.id)
      feito.push(`vídeo${nome ? ` (${nome})` : ''}`)
    }

    if (pasta) {
      const imagens = await listarImagens(pasta)
      const capa = imagens.find((i) => /capa/i.test(i.nome)) ?? imagens[0]
      // O caminho guarda o id do arquivo no Drive: se a capa não mudou, não baixa de novo.
      if (capa && !(atual?.capa_caminho ?? '').includes(capa.id)) {
        const { dados, tipo } = await baixar(capa.id)
        const ext = (capa.nome.split('.').pop() || 'jpg').toLowerCase()
        const caminho = `${d.cliente_id}/${d.id}/capa-${capa.id}.${ext}`
        const { error } = await supabase.storage.from('midia').upload(caminho, dados, { contentType: tipo, cacheControl: '3600', upsert: true })
        if (error) throw new Error(error.message)
        await supabase.from('demandas').update({ capa_caminho: caminho }).eq('id', d.id)
        feito.push(`capa (${capa.nome})`)
      }
    }

    if (!feito.length) {
      if (!id && !automatico) await nota('Puxar do Drive: a pasta de material editado não tem vídeo ainda.')
      return id ? 'O vídeo e a capa já estão iguais aos da pasta.' : 'A pasta não tem vídeo.'
    }
    await nota(`${automatico ? 'Ao ir para aprovação, ' : ''}puxado do Drive: ${feito.join(' e ')}.`)
    revalidatePath(`/app/demandas/${d.id}`)
    return `Pronto: ${feito.join(' e ')}.`
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    if (feito.length) revalidatePath(`/app/demandas/${d.id}`)
    await nota(`Não consegui puxar do Drive${feito.length ? ` tudo (já entrou: ${feito.join(' e ')})` : ''}: ${msg}`)
    return `Não consegui: ${msg}`
  }
}

export async function importarDoDriveForm(form: FormData) {
  await importarDoDrive(String(form.get('id') ?? ''))
}
