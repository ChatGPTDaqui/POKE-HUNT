// Nível e IV embaixo do sprite, na grade do celular em pé: dá para achar o POKE
// bom sem abrir um por um.
import { averageIvPercent, type PokeInstance } from '@/data/pokes'
import { corDoIv } from './corDoIv'

export function LegendaDoPoke({ poke }: { poke: PokeInstance }) {
  const iv = averageIvPercent(poke.ivs)
  return (
    <span className="legenda-poke" data-sem-traducao>
      <span>Lv{poke.level}</span>
      <span><i aria-hidden style={{ background: corDoIv(iv) }} />{iv.toFixed(0)}%</span>
    </span>
  )
}
