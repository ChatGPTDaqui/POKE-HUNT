// Foto redonda do jogador com a bolinha verde de "online". Usada na lista de
// conversas, na faixa de quem está online, nos amigos e no topo do fio.
import { AvatarDoTreinador } from '@/components/shared/AvatarDoTreinador'

export function RostoDoContato({ userId, online, tamanho = 2.4 }: { userId: string; online?: boolean; tamanho?: number }) {
  return (
    <span className="sc-rosto" data-online={online || undefined}>
      <AvatarDoTreinador userId={userId} tamanho={tamanho} />
      {online && <span className="sc-rosto-ponto" title="Online" />}
    </span>
  )
}
