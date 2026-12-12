// Buffs por tempo ou por golpes (12/12/2026, pedido do dono).
import { describe, expect, it } from 'vitest'
import { comDuracaoDoBuff, consumirGolpeDosBuffs, registrarFonteDeEstagio } from './statusSystem'
import { DURACAO_DO_BUFF_PROPRIO_SEGUNDOS, GOLPES_DO_BUFF_DE_ATAQUE } from '@/data/statusEffects'
import type { WorldEntity } from '../types'

const fonte = (proprio: boolean, estagios: number) => ({ id: 'swords_dance', tipo: 'golpe' as const, proprio, deQuem: 'X', estagios })

describe('buff por golpes', () => {
  it('buff proprio de ataque vale os proximos golpes e some na ultima carga', () => {
    const e = { estagios: {}, estagiosFonte: undefined } as unknown as WorldEntity
    registrarFonteDeEstagio(e, 'atkFis', comDuracaoDoBuff('atkFis', fonte(true, 2)))
    expect(e.estagios.atkFis).toBe(2)
    for (let i = 1; i < GOLPES_DO_BUFF_DE_ATAQUE; i++) consumirGolpeDosBuffs(e)
    expect(e.estagios.atkFis).toBe(2)
    consumirGolpeDosBuffs(e)
    expect(e.estagios.atkFis).toBeUndefined()
  })

  it('buff proprio de defesa vale por tempo; debuff do oponente segue o prazo padrao', () => {
    expect(comDuracaoDoBuff('def', fonte(true, 1))).toMatchObject({ expiraEm: DURACAO_DO_BUFF_PROPRIO_SEGUNDOS })
    expect(comDuracaoDoBuff('def', fonte(true, 1)).golpesRestantes).toBeUndefined()
    expect(comDuracaoDoBuff('atkFis', fonte(false, -1)).golpesRestantes).toBeUndefined()
  })
})
