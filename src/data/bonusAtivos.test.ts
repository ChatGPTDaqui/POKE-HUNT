import { describe, expect, it } from 'vitest'
import { bonusAtivos, bonusDeEspecialidade, type EntradaDosBonus, type PokeDoBonus } from './bonusAtivos'
import { bonusDeCaptura } from '@/engine/systems/captureSystem'
import { TRAITS_DE_CACADA } from './traitsDeHunt'
import { estagioId } from './estagios'
import { profissoesVazias } from './profissoes'

const poke = (speciesId: string, trait: string | null, extra: Partial<PokeDoBonus> = {}): PokeDoBonus => ({ speciesId, trait, item: null, vivo: true, ...extra })
const ver = (e: Partial<EntradaDosBonus>) => bonusAtivos({ equipe: [], nivelDoTreinador: 99, agora: 0, ...e })

describe('bônus ativos', () => {
  it('toda habilidade de caçada aparece com POKE, habilidade e lugar', () => {
    for (const t of TRAITS_DE_CACADA) {
      const [b] = ver({ equipe: [poke('rattata', null), poke('gengar', t)] })
      expect(b, t).toBeDefined()
      expect(b.origem[0]).toBe('Gengar')
      expect(b.origem[2]).toBe('na reserva')
    }
  })
  it('diz o mesmo número que a captura usa', () => {
    const pct = (f: number) => `+${Math.round((f - 1) * 100)}%`
    expect(ver({ equipe: [poke('gengar', 'shadow_tag')] })[0].valor).toBe(pct(bonusDeCaptura(['shadow_tag'], ['NORMAL'], false)))
    expect(ver({ equipe: [poke('magnemite', 'magnet_pull')] })[0].valor).toBe(pct(bonusDeCaptura(['magnet_pull'], ['STEEL'], false)))
  })
  it('repetida, desmaiada e Friend Guard em campo não contam', () => {
    expect(ver({ equipe: [poke('dugtrio', 'arena_trap'), poke('gengar', 'shadow_tag')] })).toHaveLength(1)
    expect(ver({ equipe: [poke('rattata', null), poke('gengar', 'frisk', { vivo: false })] })).toEqual([])
    expect(ver({ equipe: [poke('clefairy', 'friend_guard')] })).toEqual([])
    expect(ver({ equipe: [poke('rattata', null), poke('clefairy', 'friend_guard')] })).toHaveLength(1)
  })
  it('soma item, impulso, retorno e profissão, cada um com a origem', () => {
    const profissoes = { ...profissoesVazias(), talentos: { p_arremesso: 3 } }
    const ids = ver({
      equipe: [poke('rattata', null, { item: 'lucky_egg' })], nivelDoTreinador: 5, profissoes,
      bonusExpAte: new Date(1000).toISOString(),
    }).map((b) => [b.id, b.valor])
    expect(ids).toEqual([['item:exp', '+50%'], ['impulso', '×8'], ['retorno', '×1,5'], ['prof:captura', '+6%']])
  })
  it('aprendiz só conta na reserva', () => {
    const profissoes = { ...profissoesVazias(), talentos: { m_licao: 3 }, aprendizes: ['b'] }
    const tem = (equipe: PokeDoBonus[]) => ver({ equipe, profissoes }).some((b) => b.id === 'prof:aprendiz')
    const a = poke('rattata', null, { uid: 'a' })
    const b = poke('gengar', null, { uid: 'b' })
    expect([tem([a, b]), tem([b, a]), tem([a])]).toEqual([true, false, false])
  })
  it('Pesadelo Profundo e item de combate entram na lista', () => {
    expect(ver({ mapId: `nightmare_${estagioId('mata', 15)}` }).map((b) => b.valor)).toEqual(['×2,5', '×3', '×2'])
    expect(ver({ equipe: [poke('rattata', null, { item: 'charcoal' })] })[0]).toMatchObject({ id: 'item:combate', valor: '' })
  })
  it('especialidade só lista tipo com nível', () => {
    expect(bonusDeEspecialidade(undefined)).toEqual([])
  })
})
