// Foto do treinador dentro da moldura: a equipada, ou a da liga quando é a
// automática. Usado no Top da liga e na tela de confronto.
import type { CSSProperties } from 'react'
import { AvatarDoTreinador } from '@/components/shared/AvatarDoTreinador'
import { ligaDa, ligaPorId } from './divisoes'
import './pvp.css'

interface Props {
  avatar: string | null
  /** Moldura equipada (id de liga) ou null para a automática. */
  moldura: string | null
  /** Divisão atual; sem ela (bot, sem rank) a moldura é a de Bronze. */
  divisao: string | null
  tamanho?: number
  nome?: string
}

export function RetratoNaMoldura({ avatar, moldura, divisao, tamanho = 2, nome }: Props) {
  const liga = ligaPorId(moldura) ?? ligaDa(divisao ?? 'bronze_1')
  const estilo = { '--moldura': liga.cor, '--moldura-brilho': liga.brilho } as CSSProperties
  return (
    <span className="pvp-moldura" data-moldura={liga.id} style={estilo}>
      <AvatarDoTreinador avatar={avatar} tamanho={tamanho} nome={nome} style={{ borderRadius: '50%' }} />
    </span>
  )
}
