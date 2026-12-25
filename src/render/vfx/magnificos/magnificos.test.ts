// Contrato dos golpes magnificos: o que o dono pediu para nao mudar (tempo do
// golpe) e o que quebraria a cena (NaN, sorteio fora de ordem, vida longa demais).
import { describe, expect, it } from 'vitest'
import { getAbility } from '@/data/abilities'
import { IMPACTOS_DOS_GOLPES } from '@/data/generated/impactosDosGolpes.generated'
import { FICHAS } from '@/dev/fichasDosGolpes'
import { rngSemeado } from '../aleatorio'
import { retanguloDoEfeito } from '../desenharVfx'
import { paletaDaPele } from '../paletas'
import { resolverVfx } from '../resolverVfx'
import type { Coreografia, EntradaDeCoreografia, Pele } from '../tipos'
import { MAGNIFICOS, MAGNIFICOS_DE_AREA } from '.'

const TODOS = [
  ...Object.entries(MAGNIFICOS).map(([id, e]) => ({ id, e, raio: 0 })),
  ...Object.entries(MAGNIFICOS_DE_AREA).map(([id, e]) => ({ id, e, raio: 175 })),
]
const ANGULOS = [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.7]

function pintar(f: Coreografia, e: EntradaDeCoreografia, ms: number, duracao: number, raio: number, angulo: number) {
  const log: string[] = [], cores = new Set<string>(), xs: number[] = [], ys: number[] = []
  let m = [1, 0, 0, 1, 0, 0], sorteios = 0, abertos = 0
  const pilha: number[][] = [], rng = rngSemeado(42)
  const ponto = (x: number, y: number) => { xs.push(m[0] * x + m[2] * y + m[4]); ys.push(m[1] * x + m[3] * y + m[5]) }
  const vezes = (n: number[]) => { const [a, b, c, d, x, y] = m; m = [a * n[0] + c * n[1], b * n[0] + d * n[1], a * n[2] + c * n[3], b * n[2] + d * n[3], a * n[4] + c * n[5] + x, b * n[4] + d * n[5] + y] }
  const metodos: Record<string, (...a: number[]) => unknown> = {
    save: () => { pilha.push([...m]); abertos++ }, restore: () => { m = pilha.pop()!; abertos-- },
    translate: (x, y) => vezes([1, 0, 0, 1, x, y]), scale: (x, y) => vezes([x, 0, 0, y, 0, 0]),
    rotate: (a) => vezes([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]),
    transform: (...a) => vezes(a),
    moveTo: ponto, lineTo: ponto, quadraticCurveTo: (_x, _y, x, y) => ponto(x, y), bezierCurveTo: (_a, _b, _c, _d, x, y) => ponto(x, y),
    arc: (_x, _y, r) => { if (r < 0) throw new Error(`raio negativo ${r}`) },
    ellipse: (_x, _y, rx, ry) => { if (rx < 0 || ry < 0) throw new Error(`raio negativo ${rx} ${ry}`) },
  }
  const degrade = (...a: number[]) => { log.push(`degrade:${a.join()}`); return { addColorStop: (o: number, c: string) => { if (!(o >= 0 && o <= 1)) throw new Error(`parada ${o}`); log.push(c) } } }
  const ctx = new Proxy({}, {
    get: (_o, k) => k === 'createRadialGradient' || k === 'createLinearGradient' ? degrade : (...a: number[]) => { log.push(`${String(k)}:${a.join()}`); return metodos[String(k)]?.(...a) },
    set: (_o, k, v) => { log.push(`${String(k)}=${String(v)}`); if ((k === 'fillStyle' || k === 'strokeStyle') && typeof v === 'string') cores.add(v); return true },
  }) as CanvasRenderingContext2D
  const origem = { x: 0, y: 0 }, alvo = raio ? origem : { x: Math.cos(angulo) * 60, y: Math.sin(angulo) * 60 }
  f({ ctx, ms, duracao, origem, alvo, angulo, raio, tier: 3, acertos: 1, pele: e.pele as Pele, rng: () => { sorteios++; return rng() }, pedir: (n) => n })
  return { log: log.join('|'), cores, xs, ys, sorteios, abertos, ret: retanguloDoEfeito(origem, alvo, e.alcance, raio, e.margem) }
}

describe('golpes magnificos', () => {
  it('sao os 39 das duas levas, cada um com ficha na vitrine', () => {
    expect(TODOS.map((t) => t.id).sort()).toEqual(Object.keys(FICHAS).sort())
    expect(TODOS).toHaveLength(39)
  })

  it.each(TODOS)('$id: resolve para ele, bate na mesma hora de antes e cabe na vida do efeito', ({ id, e, raio }) => {
    const area = raio > 0
    expect(getAbility(id)!.target === 'aoe').toBe(area)
    const r = resolverVfx({ abilityId: id, area })!
    expect(r.entrada).toBe(e)
    expect(e.impactos![r.tier]).toEqual(IMPACTOS_DOS_GOLPES[id])
    expect(e.duracao[r.tier]! + (e.cauda ?? 0)).toBeLessThanOrEqual(2600)
    expect(Math.max(...e.impactos![r.tier]!)).toBeLessThan(e.duracao[r.tier]!)
    expect(e.palco?.cena, 'cena').toBeTruthy()
    expect(e.palco?.antecipa ?? e.palco?.antecipaLuz, 'antecipacao').toBeTruthy()
    expect(e.palco?.chao ?? e.palco?.chaoLuz, 'marca no chao').toBeTruthy()
    expect(e.palco?.duracaoDoChao ?? 0).toBeLessThanOrEqual(2700)
  })

  it.each(TODOS)('$id: toda camada e pura, sem NaN, e sorteia sempre a mesma quantidade', ({ e, raio }) => {
    const vida = e.duracao[3]! + (e.cauda ?? 0), p = e.palco!
    const camadas: [string, Coreografia | undefined, number, boolean][] = [
      ['corpo', e.desenhar, vida, true], ['luz', e.luz, vida, false], ['antecipa', p.antecipa, 500, true], ['antecipaLuz', p.antecipaLuz, 500, false],
      ['chao', p.chao, p.duracaoDoChao ?? vida, true], ['chaoLuz', p.chaoLuz, p.duracaoDoChao ?? vida, false],
    ]
    const paleta = new Set(paletaDaPele(e.pele!).map((c) => c.toLowerCase()))
    for (const [nome, f, dura, corpo] of camadas) {
      if (!f) continue
      let sorteios: number | null = null
      for (const angulo of raio ? [0] : ANGULOS) for (let ms = 0; ms < dura; ms += 40) {
        const q = pintar(f, e, ms, dura, raio, angulo), onde = `${nome} ${ms} ms`
        expect(q.log, onde).not.toMatch(/NaN|Infinity|undefined/)
        expect(q.abertos, onde).toBe(0)
        sorteios ??= q.sorteios
        expect(q.sorteios, `${onde}: sorteio depende do tempo`).toBe(sorteios)
        if (corpo) for (const c of q.cores) expect(paleta.has(c.toLowerCase()), `${onde}: ${c} fora da pele`).toBe(true)
      }
      expect(pintar(f, e, dura / 2, dura, raio, 0.7).log).toBe(pintar(f, e, dura / 2, dura, raio, 0.7).log)
    }
  })

  it.each(TODOS)('$id: a cena acaba limpa', ({ e }) => {
    const { cena, duracaoDoChao } = e.palco!, fim = cena!(Math.max(e.duracao[3]! + (e.cauda ?? 0), duracaoDoChao ?? 0) - 20)
    expect(fim.escuro ?? 0).toBeLessThan(0.05)
    expect(fim.tremor ?? 0).toBeLessThan(0.2)
    expect(fim.clarao ?? 0).toBeLessThan(0.02)
  })
})
