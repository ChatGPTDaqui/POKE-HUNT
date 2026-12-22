import { describe, expect, it } from 'vitest'
import { agendarCompasso, FOLGA_ANTES_DO_JOGADOR, TURNO_S } from './agenda'
import {
  cargaDaIntencao, FAISCA_ABRE, corpoDeQuemBate, corpoDeQuemLeva, escreverPartitura, instanteNaTela, relogioDaFrase,
  type Arquetipo, type Modo, type Peso, type VfxDoGolpe,
} from './partitura'

const VFX: Record<Arquetipo, VfxDoGolpe> = {
  contato: { impactos: [160], duracao: 440 },
  projetil: { impactos: [460], duracao: 1200 },
  feixe: { impactos: [250], duracao: 1450 },
  rajada: { impactos: [100, 200, 300, 400], duracao: 820 },
}
const casos = (['duelo', 'campo'] as Modo[]).flatMap((modo) => (Object.keys(VFX) as Arquetipo[]).flatMap((arq) =>
  (['comum', 'forte', 'climax'] as Peso[]).map((peso) => [modo, arq, peso] as const)))

describe('partitura do golpe', () => {
  it.each(casos)('%s/%s/%s: os cinco tempos em ordem, dentro do turno', (modo, arq, peso) => {
    const p = escreverPartitura(modo, arq, peso, VFX[arq])
    const marcos = [0, p.entrega, p.contato, p.fimDaConsequencia, p.fim]
    expect([...marcos].sort((a, b) => a - b)).toEqual(marcos)
    expect(p.soltura).toBeGreaterThanOrEqual(0)
    expect(p.duracao).toBeLessThan(TURNO_S * 1000)
  })

  it.each(casos)('%s/%s/%s: nenhum corpo teletransporta', (modo, arq, peso) => {
    const p = escreverPartitura(modo, arq, peso, VFX[arq])
    for (let t = 0; t < p.fim - 2; t += 2) {
      // A entrega e a parte mais rapida: 26 px em 200 ms, acelerando.
      expect(Math.abs(corpoDeQuemBate(p, t + 2, 20).ao - corpoDeQuemBate(p, t, 20).ao)).toBeLessThan(1.5)
    }
    expect(Math.abs(corpoDeQuemBate(p, p.fim - 1, 20).ao)).toBeLessThan(0.5)
    if (peso !== 'climax') expect(Math.abs(corpoDeQuemLeva(p, p.fim - 1).ao)).toBeLessThan(0.5)
  })

  it('quem encosta continua encostado ate o ultimo impacto', () => {
    const p = escreverPartitura('duelo', 'contato', 'forte', { impactos: [200, 480, 760], duracao: 1400 })
    for (const i of p.impactos) expect(corpoDeQuemBate(p, i, 20).ao).toBeCloseTo(20)
  })

  it('a pausa para o tempo da frase e o devolve sem pular', () => {
    const p = escreverPartitura('campo', 'rajada', 'forte', VFX.rajada)
    expect(relogioDaFrase(p, p.contato + FAISCA_ABRE + 30)).toEqual({ t: p.contato + FAISCA_ABRE, pausa: 0.5 })
    let antes = 0
    for (let real = 0; real < p.duracao; real += 1) {
      const { t } = relogioDaFrase(p, real)
      expect(t - antes).toBeLessThanOrEqual(1.0001)
      expect(t).toBeGreaterThanOrEqual(antes - 1e-6)
      antes = t
    }
    expect(relogioDaFrase(p, instanteNaTela(p, p.ultimo + 100)).t).toBeCloseTo(p.ultimo + 100)
  })

  it('projetil lento atrasa o contato em vez de comer a intencao', () => {
    const p = escreverPartitura('campo', 'projetil', 'comum', { impactos: [900], duracao: 1200 })
    expect(p.soltura).toBeGreaterThanOrEqual(200)
    expect(cargaDaIntencao(p, p.soltura)).toBeGreaterThan(0.9)
  })
})

describe('compasso do campo', () => {
  const ocupa = () => 0.9
  it('o jogador nunca espera', () => {
    const falas = agendarCompasso('eu', ['a', 'b', 'c'], 12, ocupa)
    expect(falas.filter((f) => f.quem === 'eu').map((f) => f.em)).toEqual([0, 3, 6, 9])
  })
  it('ninguem comeca por cima de outro nem em cima da vez do jogador', () => {
    const falas = agendarCompasso('eu', ['a', 'b', 'c'], 12, ocupa)
    for (let i = 1; i < falas.length; i++) expect(falas[i].em - falas[i - 1].em).toBeGreaterThanOrEqual(0.9 - 1e-6)
    for (const f of falas) if (f.quem !== 'eu') expect(TURNO_S - (f.em % TURNO_S)).toBeGreaterThanOrEqual(FOLGA_ANTES_DO_JOGADOR - 1e-6)
  })
  it('com tres inimigos, todos entram na roda', () => {
    const quem = agendarCompasso('eu', ['a', 'b', 'c'], 12, ocupa).map((f) => f.quem)
    for (const id of ['a', 'b', 'c']) expect(quem.filter((q) => q === id).length).toBeGreaterThanOrEqual(2)
  })
})
