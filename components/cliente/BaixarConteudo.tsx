import { baixarDrive, idArquivoDrive, type Demanda } from '@/lib/tipos'
import CopiarMensagem from '@/components/cliente/CopiarMensagem'

// Botões do "Pronto para postar": baixar o vídeo, abrir a pasta do Drive com os arquivos finais e copiar a legenda.
// O vídeo e a pasta precisam estar compartilhados no Drive como "qualquer pessoa com o link".
export default function BaixarConteudo({ d, grande = false }: { d: Pick<Demanda, 'video_drive' | 'link_editado' | 'legenda'>; grande?: boolean }) {
  const video = idArquivoDrive(d.video_drive)
  const pasta = d.link_editado?.trim()
  const legenda = d.legenda?.trim()
  if (!video && !pasta && !legenda) return <span className="c-sub">Os arquivos aparecem aqui assim que a equipe subir.</span>
  const classe = grande ? 'c-btn c-btn-escuro' : 'c-btn-mini c-btn-escuro'
  const borda = grande ? 'c-btn c-btn-borda' : 'c-btn-mini c-btn-borda'
  return (
    <div className={grande ? 'c-baixar c-baixar-grande' : 'c-baixar'}>
      {video && <a className={classe} href={baixarDrive(video)} target="_blank" rel="noopener noreferrer">Baixar vídeo</a>}
      {pasta && (
        <a className={video ? borda : classe} href={pasta} target="_blank" rel="noopener noreferrer">
          {video ? 'Pasta com capa e arquivos' : 'Baixar arquivos'}
        </a>
      )}
      {legenda && <CopiarMensagem texto={legenda} rotulo="Copiar legenda" copiado="Legenda copiada" classe={borda} />}
    </div>
  )
}
