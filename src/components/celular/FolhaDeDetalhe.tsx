// A ficha do que foi escolhido numa grade. Na tela larga ela fica ao lado da
// grade (ou a dica, sem nada escolhido); no celular em pé sobe numa folha, para a
// grade ficar com a tela inteira. A grade continua viva atrás: tocar em outro slot
// troca a ficha sem fechar.
import { useEffect, type ReactNode } from 'react'
import { MenuScene } from '@/components/game/MenuScene'
import { Sheet } from '@/components/game/Sheet'
import { useDeviceMode } from '@/stores/uiStore'

export function FolhaDeDetalhe({ winKey, titulo, aberta, onFechar, vazio = null, zIndex = 34, children }: {
  winKey: string
  titulo: string
  aberta: boolean
  onFechar: () => void
  /** Convite a escolher, só na tela larga. */
  vazio?: ReactNode
  /** Folha aberta de dentro de outra folha precisa ficar acima dela. */
  zIndex?: number
  children: ReactNode
}) {
  const emPe = useDeviceMode().mode === 'compacto'
  // O escolhido saiu da lista (gasto, vendido, filtrado): esquece a escolha. Senão a
  // folha subiria sozinha, por cima da grade, quando ele voltasse.
  useEffect(() => { if (emPe && !aberta) onFechar() }, [emPe, aberta, onFechar])
  if (!aberta) return emPe ? null : vazio
  if (!emPe) return children
  return (
    <Sheet winKey={winKey} snap="conteudo" zIndex={zIndex} backdrop={false} title={titulo} onClose={onFechar} bodyClassName="folha-detalhe">
      <MenuScene>{children}</MenuScene>
    </Sheet>
  )
}
