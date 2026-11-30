// O mapa do mundo nao pode "ficar torto": rotulo fora da regiao, bioma sem
// regiao ou ponto em cima de ponto sao exatamente os erros que nao lancam nada
// e so aparecem quando alguem abre a tela. Este teste mede a geometria.
import { describe, it, expect } from 'vitest'
import { BIOMAS } from './biomas'
import { MAPS } from './maps'
import {
  ALTURA_DO_MAPA, LARGURA_DO_MAPA, PONTOS_DO_MAPA, REGIOES_DO_MAPA, dentroDoContorno,
} from './mapaDoMundo'

describe('mapa do mundo', () => {
  it('todo bioma tem exatamente uma regiao, e toda regiao e de um bioma que existe', () => {
    const chaves = REGIOES_DO_MAPA.map((r) => r.bioma).sort()
    expect(chaves).toEqual(BIOMAS.map((b) => b.chave).sort())
  })

  it('o rotulo de cada regiao cai dentro dela, e de nenhuma outra', () => {
    for (const regiao of REGIOES_DO_MAPA) {
      const donos = REGIOES_DO_MAPA.filter((r) => dentroDoContorno(regiao.rotulo, r.contorno)).map((r) => r.bioma)
      expect(donos, `rotulo de ${regiao.bioma}`).toEqual([regiao.bioma])
    }
  })

  it('tudo cabe no viewBox', () => {
    const pontos = [
      ...REGIOES_DO_MAPA.flatMap((r) => [...r.contorno, r.rotulo]),
      ...PONTOS_DO_MAPA.map((p) => p.posicao),
    ]
    for (const [x, y] of pontos) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(LARGURA_DO_MAPA)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(ALTURA_DO_MAPA)
    }
  })

  it('pontos nao se encostam entre si nem tapam o nome de uma regiao', () => {
    // 110 unidades = dois alvos de toque de raio 55 lado a lado.
    for (const a of PONTOS_DO_MAPA) {
      for (const b of PONTOS_DO_MAPA) {
        if (a.id >= b.id) continue
        const d = Math.hypot(a.posicao[0] - b.posicao[0], a.posicao[1] - b.posicao[1])
        expect(d, `${a.id} x ${b.id}`).toBeGreaterThanOrEqual(110)
      }
      for (const r of REGIOES_DO_MAPA) {
        const d = Math.hypot(a.posicao[0] - r.rotulo[0], a.posicao[1] - r.rotulo[1])
        expect(d, `${a.id} x rotulo de ${r.bioma}`).toBeGreaterThanOrEqual(95)
      }
    }
  })

  it('toda hunt que nao e estagio de bioma tem um ponto no mapa', () => {
    // As hunts de estagio moram na trilha de cada regiao. O resto (Rota 46,
    // Lance, Treinamento, BOSS) precisa de um ponto, senao some do menu.
    const semEstagio = Object.keys(MAPS).filter((id) => !/_e\d+$/.test(id))
    const orfas = semEstagio.filter((id) => !PONTOS_DO_MAPA.some((p) => p.hunts(id)))
    expect(orfas).toEqual([])
  })
})
