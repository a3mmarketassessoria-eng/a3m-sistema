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
    const arquivos = await listarImagens(pasta)
    if (!arquivos.length) {
      if (!automatico) await nota('Puxar do Drive: a pasta de material editado não tem imagens ainda.')
      return 'A pasta não tem imagens.'
    }
    const { data: atuais } = await supabase.from('midias').select('nome_original, versao').eq('demanda_id', d.id).eq('atual', true)
    const nomesAtuais = (atuais ?? []).map((a) => a.nome_original).sort().join('|')
    if (nomesAtuais && nomesAtuais === arquivos.map((a) => a.nome).sort().join('|')) return 'O material já está igual ao da pasta.'

    const lista = lay.multiplos ? arquivos : arquivos.slice(0, 1)
    const registros = []
    for (const [i, a] of lista.entries()) {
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
    await nota(`${automatico ? 'Ao ir para aprovação, o' : 'O'} material foi puxado da pasta do Drive: versão ${versao}, ${registros.length} ${registros.length > 1 ? 'imagens' : 'imagem'}.`)
    revalidatePath(`/app/demandas/${d.id}`)
    return `Pronto: ${registros.length} ${registros.length > 1 ? 'imagens' : 'imagem'}.`
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    await nota(`Não consegui puxar o material do Drive: ${msg}`)
    revalidatePath(`/app/demandas/${d.id}`)
    return `Não consegui: ${msg}`
  }
}

// Reels: o vídeo não é copiado para o sistema. A demanda guarda o link do arquivo no Drive e mostra o player de lá.
// Material editado pode ser o link do próprio vídeo ou da pasta; na pasta, vale o último vídeo pela ordem do nome (v1, v2...).
async function ligarVideo(d: { id: string; link_editado: string }, automatico: boolean, nota: (t: string) => Promise<void>): Promise<string> {
  const supabase = await supabaseServidor()
  try {
    let id = idArquivoDrive(d.link_editado)
    let nome = ''
    if (!id) {
      const pasta = idDaPasta(d.link_editado)
      if (!pasta) return 'Coloque o link do vídeo ou da pasta em Material editado.'
      const videos = await listarVideos(pasta)
      if (!videos.length) {
        if (!automatico) await nota('Puxar do Drive: a pasta de material editado não tem vídeo ainda.')
        return 'A pasta não tem vídeo.'
      }
      const ultimo = videos[videos.length - 1]!
      id = ultimo.id
      nome = ultimo.nome
    }
    const link = `https://drive.google.com/file/d/${id}/view`
    const { data: atual } = await supabase.from('demandas').select('video_drive').eq('id', d.id).single()
    if (idArquivoDrive(atual?.video_drive) === id) return 'O vídeo já está ligado.'
    await supabase.from('demandas').update({ video_drive: link }).eq('id', d.id)
    await nota(`${automatico ? 'Ao ir para aprovação, o' : 'O'} vídeo foi ligado pelo Drive${nome ? `: ${nome}` : ''}.`)
    revalidatePath(`/app/demandas/${d.id}`)
    return `Pronto: vídeo ligado${nome ? ` (${nome})` : ''}.`
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    await nota(`Não consegui ligar o vídeo do Drive: ${msg}`)
    return `Não consegui: ${msg}`
  }
}

export async function importarDoDriveForm(form: FormData) {
  await importarDoDrive(String(form.get('id') ?? ''))
}
