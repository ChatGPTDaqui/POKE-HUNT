// Cobertura 1:1 entre o catalogo de golpes e as descricoes em portugues.
//
// A falha aqui e MUDA: um golpe sem descricao nao quebra o jogo, so deixa o
// tooltip com um texto generico. Foi assim que a migracao para os dados de
// Pokemon Ultra Sun chegou a este arquivo com 278 golpes sem texto e 15 chaves
// obsoletas — o catalogo saltou de 223 para 486 golpes e nada acusou.
import { describe, it, expect } from 'vitest'
import {
  MOVE_DESCRIPTIONS, golpeTemEfeitoReal, GOLPES_COM_EFEITO_HARDCODED, GOLPES_DE_ESCUDO,
} from './moveDescriptions'
import { ABILITIES_DATA as POR_NIVEL } from './generated/abilities.generated'
import { GOLPES_TM } from './generated/golpesTm.generated'
const ABILITIES_DATA = { ...POR_NIVEL, ...GOLPES_TM }
import { TYPED_AOE_MOVES } from './typedAoeMoves'
import { ABILITIES, DANO_SEM_PODER_BASE, isDamagingAbility } from './abilities'

describe('descricoes de golpe', () => {
  it('todo golpe do catalogo tem descricao', () => {
    const semTexto = Object.keys(ABILITIES_DATA).filter((id) => !MOVE_DESCRIPTIONS[id])
    expect(semTexto).toEqual([])
  })

  it('nao ha descricao orfa (chave que nao existe mais no catalogo)', () => {
    // Golpes proprios do jogo (Ataque Basico e os 18 de nivel 50) sao descritos
    // por `descricaoDoGolpe` em AbilityTooltip, nao por esta tabela — entao
    // aparecer aqui tambem nao e erro, so redundancia.
    const proprios = new Set(['basic_attack', ...Object.keys(TYPED_AOE_MOVES)])
    const orfas = Object.keys(MOVE_DESCRIPTIONS).filter((id) => !ABILITIES_DATA[id] && !proprios.has(id))
    expect(orfas).toEqual([])
  })

  it('nenhuma descricao esta vazia ou e so o nome do golpe', () => {
    for (const [id, texto] of Object.entries(MOVE_DESCRIPTIONS)) {
      expect(texto.trim().length, id).toBeGreaterThan(10)
    }
  })
})

// BUG REAL corrigido aqui: AVISO_SEM_DANO ("este golpe nao tem efeito nenhum
// aqui") aparecia em TODO golpe de poder 0, mesmo nos que ganharam mecanica de
// verdade na leva de combate (Taunt, Leech Seed, Reflect, ...). Estes testes
// trancam os dois lados do erro: golpe com efeito real nao pode acender o
// aviso, e as listas hardcoded nao podem ter um id que nao existe mais no
// catalogo (typo/renomeacao silenciosa).
describe('golpeTemEfeitoReal — aviso de "sem efeito" so em golpe realmente inerte', () => {
  it('toda chave das listas hardcoded existe no catalogo atual', () => {
    const idsInvalidos = [...GOLPES_COM_EFEITO_HARDCODED, ...GOLPES_DE_ESCUDO]
      .filter((id) => !ABILITIES_DATA[id])
    expect(idsInvalidos).toEqual([])
  })

  it('golpes com status/statChanges/hazard/heal/dreno no catalogo tem efeito real (amostra)', () => {
    expect(golpeTemEfeitoReal({ id: 'thunder_wave', status: 'paralysis' })).toBe(true)
    expect(golpeTemEfeitoReal({ id: 'growl', statChanges: [{ stat: 'atkFis', estagios: -1 }] })).toBe(true)
    expect(golpeTemEfeitoReal({ id: 'spikes', hazard: 'spikes' })).toBe(true)
    expect(golpeTemEfeitoReal({ id: 'recover', healPercent: 50 })).toBe(true)
    expect(golpeTemEfeitoReal({ id: 'absorb', drainPercent: 50 })).toBe(true)
  })

  it('golpes de clima e de escudo tem efeito real', () => {
    expect(golpeTemEfeitoReal({ id: 'rain_dance' })).toBe(true)
    expect(golpeTemEfeitoReal({ id: 'reflect' })).toBe(true)
    expect(golpeTemEfeitoReal({ id: 'light_screen' })).toBe(true)
  })

  it('golpes hardcoded (Taunt/Leech Seed/Protect/...) tem efeito real', () => {
    expect(golpeTemEfeitoReal({ id: 'taunt' })).toBe(true)
    expect(golpeTemEfeitoReal({ id: 'leech_seed' })).toBe(true)
    expect(golpeTemEfeitoReal({ id: 'protect' })).toBe(true)
    expect(golpeTemEfeitoReal({ id: 'destiny_bond' })).toBe(true)
    expect(golpeTemEfeitoReal({ id: 'perish_song' })).toBe(true)
  })

  // BUG REAL, ACHADO EM 2026-08-19 e confirmado na tela (ficha do Dugtrio, golpe
  // Magnitude): `golpeTemEfeitoReal` nao conhecia `DANO_SEM_PODER_BASE`, entao os
  // 11 golpes de dano com `power: 0` — Magnitude, Seismic Toss, Dragon Rage,
  // Counter, Mirror Coat, Psywave, Super Fang, Reversal, Flail, Night Shade,
  // Present — recebiam AVISO_SEM_DANO ("este golpe nao causa dano") enquanto o
  // motor os escolhia como golpe de dano e eles batiam normalmente.
  //
  // O comentario do proprio arquivo garantia que isso era impossivel ("eles tem
  // `power > 0` na pratica"). Nao tinham. E o tipo de defeito que nao lanca nada:
  // a ficha simplesmente mente, e so um jogador reclamando pegaria.
  it('golpe que o motor seleciona como DANO nunca e anunciado como inerte', () => {
    const mentindo = Object.values(ABILITIES)
      .filter((a) => isDamagingAbility(a))
      .filter((a) => a.power <= 0 && !golpeTemEfeitoReal(a))
      .map((a) => a.id)
    expect(mentindo).toEqual([])
  })

  it('os golpes de dano por regra propria existem no catalogo e sao selecionaveis', () => {
    for (const id of DANO_SEM_PODER_BASE) {
      const ability = ABILITIES[id]
      expect(ability, `${id} nao existe no catalogo`).toBeTruthy()
      expect(isDamagingAbility(ability), `${id} nao e selecionavel como dano`).toBe(true)
      expect(golpeTemEfeitoReal(ability), `${id} marcado como inerte`).toBe(true)
    }
  })

  it('no catalogo inteiro, so o Splash mostra o aviso de golpe sem efeito', () => {
    const comAviso = Object.values(ABILITIES).filter((a) => a.power <= 0 && !golpeTemEfeitoReal(a)).map((a) => a.id)
    expect(comAviso).toEqual(['splash'])
  })

  it('golpes genuinamente inertes (sem status/statChanges/id conhecido) continuam sem efeito', () => {
    // Splash nao faz nada nos jogos e nao faz nada aqui: a piada e essa.
    expect(golpeTemEfeitoReal({ id: 'splash' })).toBe(false)
    // Leva 12/2026: estes eram inertes e ganharam regra deste jogo.
    for (const id of ['transform', 'rage_powder', 'quick_guard', 'metronome', 'mimic', 'beat_up', 'trick']) {
      expect(golpeTemEfeitoReal({ id }), id).toBe(true)
    }
    // Os quatro OHKO tem implementacao (FIXED_DAMAGE_ABILITIES mata o alvo) e
    // ficam fora da selecao por balanceamento: nao sao "sem efeito".
    for (const id of ['horn_drill', 'fissure', 'guillotine', 'sheer_cold']) {
      expect(golpeTemEfeitoReal({ id }), id).toBe(true)
      expect(isDamagingAbility(ABILITIES[id]), id).toBe(false)
    }
  })
})
