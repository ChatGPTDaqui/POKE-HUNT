// A fileira de efeitos sob a barra de HP (plano 2026-12-06-buffs-debuffs, P1/P3).
import { describe, it, expect } from 'vitest'
import { criarInimigoDeTeste } from '@/engine/testes/inimigoDeTeste'
import { darEstagio } from '@/engine/testes/estagioDeTeste'
import { drawFileiraDeEfeitos, etiquetasDaFileira, LARGURA_DA_LINHA, PULSO_MS, VAO_ABAIXO_DA_BARRA } from './fileiraDeEfeitos'

function poke() {
  const p = criarInimigoDeTeste({ counters: { entity: 1, effect: 1, pendingHit: 1 } }, 'pikachu', 20, { x: 100, y: 100 })
  p.battleAnim = null
  return p
}

/** Contexto falso que registra escala e texto; `measureText` = 4px por letra. */
function ctxEspiao() {
  const escalas: number[] = []
  const textos: string[] = []
  const ctx = new Proxy({}, {
    get: (_a, prop) => {
      if (prop === 'measureText') return (t: string) => ({ width: t.length * 4 })
      if (prop === 'scale') return (sx: number) => { escalas.push(sx) }
      if (prop === 'fillText') return (t: string) => { textos.push(t) }
      return () => {}
    },
    set: () => true,
  }) as unknown as CanvasRenderingContext2D
  return { ctx, escalas, textos }
}

describe('etiquetasDaFileira', () => {
  it('sem efeito, nada', () => {
    expect(etiquetasDaFileira(poke())).toEqual([])
  })

  it('condicao e atributos, na ordem; o escudo fica na coluna de icones', () => {
    const p = poke()
    p.poke.status = { tipo: 'paralysis', turnosRestantes: null }
    darEstagio(p, 'atkFis', 2, { proprio: true })
    darEstagio(p, 'speed', -1)
    p.escudos = { reflect: 10 }
    expect(etiquetasDaFileira(p).map((e) => e.texto)).toEqual(['PAR', 'AtkF▲▲', 'Vel▼'])
  })

  it('a polaridade le sem cor: forma e seta', () => {
    // Teste de escala de cinza (Game Accessibility Guidelines): tirando a cor,
    // bom e ruim ainda se separam pela forma (capsula x canto reto) e o
    // atributo pela seta.
    const p = poke()
    darEstagio(p, 'atkFis', 1, { proprio: true })
    darEstagio(p, 'def', -1)
    const [sobe, desce] = etiquetasDaFileira(p)
    expect(sobe.bom).toBe(true)
    expect(desce.bom).toBe(false)
    expect(sobe.texto).toMatch(/▲/)
    expect(desce.texto).toMatch(/▼/)
  })
})

describe('drawFileiraDeEfeitos', () => {
  it('fica inteira abaixo da barra de HP', () => {
    const p = poke()
    p.poke.status = { tipo: 'burn', turnosRestantes: null }
    const baseDaBarra = 50
    const caixas = drawFileiraDeEfeitos(ctxEspiao().ctx, p, p.x, baseDaBarra + VAO_ABAIXO_DA_BARRA, 0)
    expect(caixas).toHaveLength(1)
    for (const c of caixas) expect(c.y).toBeGreaterThan(baseDaBarra)
  })

  it('o que nao cabe entre os dois POKES desce pra segunda linha', () => {
    const p = poke()
    for (const s of ['atkFis', 'atkEsp', 'def', 'speed'] as const) darEstagio(p, s, 3, { proprio: true })
    const caixas = drawFileiraDeEfeitos(ctxEspiao().ctx, p, 100, 0, 0)
    expect(new Set(caixas.map((c) => c.y)).size).toBeGreaterThan(1)
    for (const c of caixas) { expect(c.x).toBeGreaterThanOrEqual(100 - LARGURA_DA_LINHA / 2 - 1); expect(c.x + c.w).toBeLessThanOrEqual(100 + LARGURA_DA_LINHA / 2 + 1) }
  })

  it('centrada no POKE', () => {
    const p = poke()
    darEstagio(p, 'atkFis', 1, { proprio: true })
    darEstagio(p, 'def', -1)
    const caixas = drawFileiraDeEfeitos(ctxEspiao().ctx, p, 100, 0, 0)
    const esq = caixas[0].x
    const dir = caixas.at(-1)!.x + caixas.at(-1)!.w
    expect(Math.abs((esq + dir) / 2 - 100)).toBeLessThanOrEqual(1)
  })

  it('etiqueta nova pulsa; a mesma no quadro seguinte ao pulso, nao', () => {
    const p = poke(); p.id = 'pulso'
    // Um efeito ja visto em outra entidade garante que o mapa nao esta vazio.
    const outro = poke(); outro.id = 'outro'; outro.poke.status = { tipo: 'sleep', turnosRestantes: null }
    drawFileiraDeEfeitos(ctxEspiao().ctx, outro, 0, 0, 0)

    darEstagio(p, 'atkFis', 1, { proprio: true })
    const t0 = 1000
    drawFileiraDeEfeitos(ctxEspiao().ctx, p, 0, 0, t0)
    const meio = ctxEspiao()
    drawFileiraDeEfeitos(meio.ctx, p, 0, 0, t0 + PULSO_MS / 2)
    expect(meio.escalas[0]).toBeGreaterThan(1.2)
    const depois = ctxEspiao()
    drawFileiraDeEfeitos(depois.ctx, p, 0, 0, t0 + PULSO_MS + 10)
    expect(depois.escalas[0]).toBe(1)

    // Subiu de +1 pra +2: o texto mudou, pulsa de novo.
    darEstagio(p, 'atkFis', 1, { proprio: true, id: 'outro-golpe' })
    drawFileiraDeEfeitos(ctxEspiao().ctx, p, 0, 0, t0 + 2000)
    const denovo = ctxEspiao()
    drawFileiraDeEfeitos(denovo.ctx, p, 0, 0, t0 + 2000 + PULSO_MS / 2)
    expect(denovo.textos).toContain('AtkF▲▲')
    expect(denovo.escalas[0]).toBeGreaterThan(1.2)
  })
})
