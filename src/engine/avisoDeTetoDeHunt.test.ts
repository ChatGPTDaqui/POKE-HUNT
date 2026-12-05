// PH-208: entrar numa hunt cujo teto de nivel o POKE ativo ja estourou tem
// que AVISAR. O achado que motivou isto: Zoka/Noctowl (Lv33) rodou 4 hunts de
// Faixa 1 (teto Lv30) por 4h39min reais, 8+6+2+1 ciclos, e o nivel nunca mudou
// — o jogador nao tinha como saber que estava preso numa hunt facil demais.
//
// O disparo mora em `controller.enterMap`, que roda uma vez por sessao de hunt
// (nunca por abate ou tick). O gatilho e uma funcao pura testada aqui sem
// servidor.
import { describe, expect, it } from 'vitest'

import { avisoDeTetoDeHunt } from './controller'
import { getMap } from '@/data/maps'
import { STARTER_HUNT_ID } from '@/data/huntSpawnOverrides'

const HUNT = 'mata_e1'
const TETO = getMap(HUNT)!.levelRange[1] // Faixa I => 30

describe('avisoDeTetoDeHunt', () => {
  it('POKE abaixo do teto: nenhum aviso', () => {
    expect(avisoDeTetoDeHunt(TETO - 5, HUNT)).toBeNull()
  })

  it('POKE exatamente no teto: nenhum aviso (o teto ainda cabe)', () => {
    expect(avisoDeTetoDeHunt(TETO, HUNT)).toBeNull()
  })

  it('POKE acima do teto: avisa, com os dois numeros na mensagem', () => {
    const aviso = avisoDeTetoDeHunt(TETO + 3, HUNT)
    expect(aviso).not.toBeNull()
    expect(aviso).toContain(`Lv ${TETO + 3}`)
    expect(aviso).toContain(`Lv ${TETO}`)
    expect(aviso).toMatch(/teto desta hunt/i)
  })

  it('hunt desconhecida: nenhum aviso, sem estourar', () => {
    expect(avisoDeTetoDeHunt(999, 'hunt_que_nao_existe')).toBeNull()
  })

  // FTUE (05/12/2026): o inicial nasce Lv 5 e o teto da Rota 46 e menor. O
  // primeiro segundo de jogo do novato era um aviso mandando sair do "Comece aqui".
  it('novato na Rota 46 nao recebe aviso de teto', () => {
    expect(avisoDeTetoDeHunt(50, STARTER_HUNT_ID, true)).toBeNull()
  })

  it('veterano na Rota 46 continua avisado, e o novato fora dela tambem', () => {
    const teto = getMap(STARTER_HUNT_ID)!.levelRange[1]
    expect(avisoDeTetoDeHunt(teto + 5, STARTER_HUNT_ID, false)).not.toBeNull()
    expect(avisoDeTetoDeHunt(TETO + 3, HUNT, true)).not.toBeNull()
  })
})
