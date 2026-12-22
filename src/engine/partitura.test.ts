import { describe, expect, it } from 'vitest'
import { TURNO_SEGUNDOS } from '@/data/abilities'
import {
  cargaDaIntencao, FAISCA_ABRE, corpoDeQuemBate, corpoDeQuemLeva, comPeso, corpoLivre, escreverPartitura, instanteNaTela, relogioDaFrase,
  type Arquetipo, type Modo, type Peso, type VfxDoGolpe,
} from './partitura'

const VFX: Record<Arquetipo, VfxDoGolpe> = {
  contato: { impactos: [160], duracao: 440 },
  projetil: { impactos: [460], duracao: 1200 },
  feixe: { impactos: [250], duracao: 1450 },
  rajada: { impactos: [100, 200, 300, 400], duracao: 820 },
  canal: { impactos: [200], duracao: 900 },
}
const casos = (['duelo', 'campo'] as Modo[]).flatMap((modo) => (Object.keys(VFX) as Arquetipo[]).flatMap((arq) =>
  (['comum', 'forte', 'climax'] as Peso[]).map((peso) => [modo, arq, peso] as const)))

describe('partitura do golpe', () => {
  it('sem acerto nao ha pausa; o alvo que cai no meio corta a sequencia', () => {
    const p = escreverPartitura('campo', 'rajada', VFX.rajada)
    expect(p.pausas).toEqual([])
    expect(p.duracao).toBe(p.fim)
    const cortada = comPeso(p, 'climax', 2)
    expect(cortada.impactos).toHaveLength(2)
    expect(cortada.ultimo).toBe(p.impactos[1])
  })

  it.each(casos)('%s/%s/%s: com o corpo livre, quem bateu ja esta no lugar', (modo, arq, peso) => {
    const p = comPeso(escreverPartitura(modo, arq, VFX[arq]), peso)
    expect(corpoLivre(p)).toBeLessThanOrEqual(p.fim)
    expect(Math.abs(corpoDeQuemBate(p, corpoLivre(p), 20).ao)).toBeLessThan(4)
  })

  it.each(casos)('%s/%s/%s: os cinco tempos em ordem, dentro do turno', (modo, arq, peso) => {
    const p = comPeso(escreverPartitura(modo, arq, VFX[arq]), peso)
    const marcos = [0, p.entrega, p.contato, p.fimDaConsequencia, p.fim]
    expect([...marcos].sort((a, b) => a - b)).toEqual(marcos)
    expect(p.soltura).toBeGreaterThanOrEqual(0)
    expect(p.duracao).toBeLessThan(TURNO_SEGUNDOS * 1000)
  })

  it.each(casos)('%s/%s/%s: nenhum corpo teletransporta', (modo, arq, peso) => {
    const p = comPeso(escreverPartitura(modo, arq, VFX[arq]), peso)
    for (let t = 0; t < p.fim - 2; t += 2) {
      // A entrega e a parte mais rapida: 26 px em 200 ms, acelerando.
      expect(Math.abs(corpoDeQuemBate(p, t + 2, 20).ao - corpoDeQuemBate(p, t, 20).ao)).toBeLessThan(1.5)
    }
    expect(Math.abs(corpoDeQuemBate(p, p.fim - 1, 20).ao)).toBeLessThan(0.5)
    if (peso !== 'climax') expect(Math.abs(corpoDeQuemLeva(p, p.fim - 1).ao)).toBeLessThan(0.5)
  })

  it('quem encosta continua encostado ate o ultimo impacto', () => {
    const p = comPeso(escreverPartitura('duelo', 'contato', { impactos: [200, 480, 760], duracao: 1400 }), 'forte')
    for (const i of p.impactos) expect(corpoDeQuemBate(p, i, 20).ao).toBeCloseTo(20)
  })

  it('a pausa para o tempo da frase e o devolve sem pular', () => {
    const p = comPeso(escreverPartitura('campo', 'rajada', VFX.rajada), 'forte')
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
    const p = comPeso(escreverPartitura('campo', 'projetil', { impactos: [900], duracao: 1200 }), 'comum')
    expect(p.soltura).toBeGreaterThanOrEqual(200)
    expect(cargaDaIntencao(p, p.soltura)).toBeGreaterThan(0.9)
  })
})
