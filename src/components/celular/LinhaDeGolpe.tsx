// Um golpe por linha, no celular em pé. A tabela de oito colunas só cabia rolando
// para o lado, com o botão de escolher fora da tela. Aqui a linha inteira é o
// botão: usa ou tira o golpe quando dá para escolher, e abre a ficha quando não dá.
import { useId, useState, type CSSProperties } from 'react'
import { Info } from '@phosphor-icons/react'
import { FichaDoGolpe } from '@/components/shared/AbilityTooltip'
import { TypeChip } from '@/components/shared/TypeChip'
import type { Ability } from '@/data/abilities'
import type { PokeInstance } from '@/data/pokes'
import { colorForType } from '@/data/typeColors'

export function LinhaDeGolpe({ ability, poke, categoria, nivel, aprendido = true, ordem = null, desligado = false, onUsar }: {
  ability: Ability
  poke?: PokeInstance
  categoria: string
  /** Nível em que aprende, ou 'TM'. */
  nivel: number | 'TM'
  aprendido?: boolean
  /** Lugar na fila de uso; null fora dela. */
  ordem?: number | null
  desligado?: boolean
  /** Ausente quando não dá para escolher (não é seu, não aprendeu, está em hunt). */
  onUsar?: () => void
}) {
  const [aberta, setAberta] = useState(false)
  const fichaId = useId()
  const precisao = ability.accuracy ?? 100
  const ficha = { 'aria-expanded': aberta, 'aria-controls': aberta ? fichaId : undefined, onClick: () => setAberta((v) => !v) }
  return (
    <li className="linha-golpe" data-ativo={ordem != null || undefined} data-falta={!aprendido || undefined}
      style={{ '--tipo': colorForType(ability.type) } as CSSProperties}>
      <div className="linha-golpe-topo">
        <button type="button" className="linha-golpe-corpo" {...(onUsar ? { 'aria-pressed': ordem != null, onClick: onUsar } : ficha)}>
          <span className="linha-golpe-nivel">{nivel === 'TM' ? 'TM' : `Nv ${nivel}`}</span>
          <span className="linha-golpe-texto">
            <b>{ability.name}</b>
            <span className="linha-golpe-dados">
              <TypeChip type={ability.type} />
              <span>{categoria}</span>
              {ability.power > 0 && <span>{`Dano ${ability.power}`}</span>}
              {ability.power > 0 && <span data-erra={precisao < 100 || undefined}>{`${precisao}%`}</span>}
              {ability.target === 'aoe' && <span>Área</span>}
              {desligado && <span data-erra>Desligado</span>}
            </span>
          </span>
          {(onUsar || ordem != null) && <span className="linha-golpe-ordem">{ordem ?? ''}</span>}
        </button>
        {onUsar && (
          <button type="button" className="linha-golpe-info" aria-label={`${ability.name}: ver o que faz`} {...ficha}>
            <Info aria-hidden />
          </button>
        )}
      </div>
      {aberta && <div id={fichaId} className="linha-golpe-ficha"><FichaDoGolpe ability={ability} poke={poke} semTitulo /></div>}
    </li>
  )
}
