// A PREPARACAO dos golpes de dois turnos (18/12/2026). Enquanto `preparando`
// existe na entidade, o corpo some (Fly, Dig...) ou junta energia (Solar Beam),
// e cada golpe tem o proprio desenho. Nada tem prazo: o desenho e um laco em
// funcao da `idade`, porque no duelo a vez seguinte demora mais que no campo.
// So desenho — a regra mora em combatSystem.ts e data/golpesDeDoisTurnos.ts.
import { GOLPES_COM_PREPARO } from '@/data/golpesDeDoisTurnos'
import { getGroundOffset } from '@/engine/entity'
import type { WorldEntity, WorldState } from '@/engine/types'

const TAU = Math.PI * 2
/** Tempo que o corpo leva pra sumir ou agachar. */
const ENTRADA_S = 0.45
const suave = (t: number) => t * t * (3 - 2 * t)
const limitar = (v: number) => Math.min(1, Math.max(0, v))

type Ctx = CanvasRenderingContext2D

function pe(e: WorldEntity): number {
  return e.y + getGroundOffset(e)
}

/** O preparo que ainda vale: o POKE trocado no meio nao herda o do anterior. */
function preparoVivo(e: WorldEntity) {
  const p = e.preparando
  return p && p.uid === e.poke.uid && e.poke.hp > 0 ? p : null
}

/**
 * Desenha o corpo durante a preparacao: sobe ao ar, afunda no chao ou na agua,
 * some na sombra, ou se encolhe. `levadoPor` = quem o ergueu com Sky Drop.
 */
export function corpoPreparando(ctx: Ctx, e: WorldEntity, levadoPor: WorldEntity | null, desenho: () => void): void {
  const p = preparoVivo(e) ?? (levadoPor ? preparoVivo(levadoPor) : null)
  if (!p) return desenho()
  const k = suave(limitar(p.idade / ENTRADA_S))
  const onde = GOLPES_COM_PREPARO[p.abilityId]?.escondido
  const chao = pe(e)
  ctx.save()
  if (onde === 'ar') {
    if (k >= 1) { ctx.restore(); return }
    ctx.globalAlpha *= 1 - k
    ctx.translate(0, -46 * k)
  } else if (onde === 'chao' || onde === 'agua') {
    if (k >= 1) { ctx.restore(); return }
    // Recorte na linha do pe: o corpo desce por tras do chao, sem encolher.
    ctx.beginPath(); ctx.rect(e.x - 80, chao - 160, 160, 160); ctx.clip()
    ctx.translate(0, 44 * k)
  } else if (onde === 'sombra') {
    ctx.globalAlpha *= 1 - 0.88 * k
  } else if (p.abilityId === 'skull_bash') {
    ctx.translate(e.x, chao); ctx.scale(1 + 0.1 * k, 1 - 0.16 * k); ctx.translate(-e.x, -chao)
  } else {
    // Carregando: o corpo treme de leve, cada vez mais rapido.
    ctx.translate(Math.sin(p.idade * 46) * 0.7 * k, 0)
  }
  desenho()
  ctx.restore()
}

function halo(ctx: Ctx, x: number, y: number, r: number, cor: string, alfa: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, cor); g.addColorStop(1, `${cor}00`)
  ctx.globalAlpha = alfa
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
  ctx.globalAlpha = 1
}

/** Particulas que convergem pro centro. Deterministico na idade. */
function convergir(ctx: Ctx, x: number, y: number, t: number, n: number, raio: number, cor: string, giro = 0): void {
  ctx.fillStyle = cor
  for (let i = 0; i < n; i++) {
    const f = (t * 0.9 + i / n) % 1
    const a = (i * 2.4) + giro * t
    const r = raio * (1 - f)
    const s = 1 + f * 1.4
    ctx.globalAlpha = Math.sin(f * Math.PI)
    ctx.fillRect(Math.round(x + Math.cos(a) * r) - s / 2, Math.round(y + Math.sin(a) * r * 0.75) - s / 2, s, s)
  }
  ctx.globalAlpha = 1
}

function anelNoChao(ctx: Ctx, x: number, y: number, r: number, cor: string, alfa: number, largura = 1.2): void {
  ctx.globalAlpha = alfa
  ctx.strokeStyle = cor; ctx.lineWidth = largura
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.4, 0, 0, TAU); ctx.stroke()
  ctx.globalAlpha = 1
}

/** Linguas retas subindo em volta do corpo. */
function aura(ctx: Ctx, x: number, y: number, t: number, cor: string, altura: number, n = 8): void {
  ctx.fillStyle = cor
  for (let i = 0; i < n; i++) {
    const f = (t * 1.6 + i * 0.37) % 1
    const px = x + Math.cos((i / n) * TAU) * 15
    const h = altura * (0.5 + 0.5 * ((i * 7) % 5) / 4)
    ctx.globalAlpha = 0.75 * (1 - f)
    const py = y - f * altura
    ctx.beginPath(); ctx.moveTo(px - 1.6, py); ctx.lineTo(px, py - h * 0.5); ctx.lineTo(px + 1.6, py); ctx.fill()
  }
  ctx.globalAlpha = 1
}

interface Cena { x: number; y: number; chao: number; t: number; k: number; dano: number; parado: boolean }

const DESENHOS: Record<string, (ctx: Ctx, c: Cena) => void> = {
  // Luz do sol juntando numa esfera sobre a cabeca.
  solar_beam(ctx, { x, y, t, k }) {
    const topo = y - 24
    convergir(ctx, x, topo, t, 14, 34, '#eaff8f')
    const r = 3 + 6 * k + Math.sin(t * 9) * 0.8
    halo(ctx, x, topo, r * 3.2, '#c8f65a', 0.7)
    ctx.fillStyle = '#8fd43a'; ctx.beginPath(); ctx.arc(x, topo, r, 0, TAU); ctx.fill()
    ctx.fillStyle = '#fbffe0'; ctx.beginPath(); ctx.arc(x, topo, r * 0.6, 0, TAU); ctx.fill()
  },
  // Laminas de vento girando cada vez mais rapido.
  razor_wind(ctx, { x, y, t, k }) {
    for (let i = 0; i < 4; i++) {
      const a = t * (5 + 3 * k) + (i / 4) * TAU
      const r = 17 + (i % 2) * 6
      ctx.globalAlpha = 0.85
      for (const [cor, w] of [['#5b7486', 3.2], ['#eaf6ff', 1.5]] as const) {
        ctx.strokeStyle = cor; ctx.lineWidth = w
        ctx.beginPath(); ctx.ellipse(x, y + 2, r, r * 0.55, 0, a, a + 0.9); ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
  },
  // Aura dourada e vermelha que sobe como plumas em brasa.
  sky_attack(ctx, { x, y, chao, t }) {
    halo(ctx, x, y, 30, '#ff8a3c', 0.4 + 0.12 * Math.sin(t * 8))
    aura(ctx, x, chao, t, '#ffd35c', 34, 10)
    aura(ctx, x, chao, t + 0.4, '#ff5a3c', 24, 6)
  },
  // Corpo travado: tracos de tensao apontando pra testa.
  skull_bash(ctx, { x, y, chao, t, k }) {
    anelNoChao(ctx, x, chao, 14 + ((t * 18) % 12), '#e8e2d0', 1 - ((t * 1.5) % 1))
    ctx.strokeStyle = '#fff7df'; ctx.lineWidth = 1.4
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI + (i / 5) * Math.PI
      const r = 24 - 6 * ((t * 2.4 + i * 0.3) % 1)
      ctx.globalAlpha = 0.9 * k
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * (r - 6), y + Math.sin(a) * (r - 6)); ctx.stroke()
    }
    ctx.globalAlpha = 1
  },
  // Aneis se fechando no punho.
  focus_punch(ctx, { x, y, t }) {
    halo(ctx, x, y, 20, '#ff9b3d', 0.55)
    for (let i = 0; i < 3; i++) {
      const f = (t * 0.9 + i / 3) % 1
      ctx.globalAlpha = f; ctx.strokeStyle = i % 2 ? '#fff0c2' : '#ff7a2e'; ctx.lineWidth = 1.6
      ctx.beginPath(); ctx.arc(x, y, 28 * (1 - f) + 3, 0, TAU); ctx.stroke()
    }
    ctx.globalAlpha = 1
    convergir(ctx, x, y, t, 8, 26, '#ffd9a0', 1.5)
  },
  // Aguentando: a aura engrossa com o dano que ele guarda.
  bide(ctx, { x, y, chao, t, dano }) {
    const forca = Math.min(1, dano * 1.6)
    halo(ctx, x, y, 24 + 10 * forca, '#ff3b3b', 0.25 + 0.4 * forca)
    aura(ctx, x, chao, t, forca > 0.5 ? '#ff5050' : '#ffb0a0', 18 + 18 * forca, 8)
  },
  // Voando: a sombra ronda o chao e caem penas de vento.
  fly(ctx, { x, chao, t, parado }) {
    const dx = parado ? 0 : Math.cos(t * 2.2) * 12
    sombra(ctx, x + dx, chao, 11)
    ctx.fillStyle = '#eef6ff'
    for (let i = 0; i < 3; i++) {
      const f = (t * 0.6 + i / 3) % 1
      ctx.globalAlpha = 1 - f
      ctx.fillRect(x + Math.sin(f * 7 + i * 2) * 9, chao - 44 + f * 42, 3, 1.4)
    }
    ctx.globalAlpha = 1
  },
  // Salto: a sombra encolhe e cresce conforme a altura.
  bounce(ctx, { x, chao, t }) {
    sombra(ctx, x, chao, 6 + 5 * Math.abs(Math.cos(t * 2.4)))
    anelNoChao(ctx, x, chao, 8 + ((t * 20) % 16), '#ffe36b', 1 - ((t * 1.25) % 1))
  },
  sky_drop(ctx, { x, chao, t }) {
    sombra(ctx, x, chao, 13)
    for (let i = 0; i < 3; i++) anelNoChao(ctx, x, chao - i * 11 - ((t * 22) % 11), 12 - i * 2.4, '#dff1ff', 0.7 - i * 0.18)
  },
  // Cavando: monte de terra que treme, com torroes pulando.
  dig(ctx, { x, chao, t, k, parado }) {
    const dx = parado ? 0 : Math.sin(t * 3) * 5
    ctx.fillStyle = '#4b2f1a'; ctx.beginPath(); ctx.ellipse(x + dx, chao, 16 * k, 6 * k, 0, 0, TAU); ctx.fill()
    ctx.fillStyle = '#8a5a30'; ctx.beginPath(); ctx.ellipse(x + dx, chao - 2.5, 12 * k, 5.4 * k, 0, Math.PI, 0); ctx.fill()
    ctx.fillStyle = '#c08a50'
    for (let i = 0; i < 6; i++) {
      const f = (t * 1.5 + i / 6) % 1
      ctx.fillRect(x + dx + (i - 2.5) * 5 * (0.5 + f), chao - 4 - Math.sin(f * Math.PI) * 14, 2.4, 2.4)
    }
  },
  // Mergulhado: poca com ondas e bolhas.
  dive(ctx, { x, chao, t, k }) {
    ctx.globalAlpha = 0.85; ctx.fillStyle = '#2b6fc4'
    ctx.beginPath(); ctx.ellipse(x, chao, 18 * k, 7 * k, 0, 0, TAU); ctx.fill()
    ctx.globalAlpha = 1
    for (let i = 0; i < 2; i++) {
      const f = (t * 0.8 + i / 2) % 1
      anelNoChao(ctx, x, chao, 5 + 15 * f, '#bfe6ff', 1 - f)
    }
    ctx.strokeStyle = '#eafaff'; ctx.lineWidth = 0.9
    for (let i = 0; i < 4; i++) {
      const f = (t * 0.9 + i / 4) % 1
      ctx.globalAlpha = 1 - f
      ctx.beginPath(); ctx.arc(x + (i - 1.5) * 6, chao - f * 13, 1 + f * 1.6, 0, TAU); ctx.stroke()
    }
    ctx.globalAlpha = 1
  },
  // Portal de sombra com fios roxos e dois olhos.
  phantom_force(ctx, { x, y, chao, t, k }) {
    ctx.globalAlpha = 0.8 * k; ctx.fillStyle = '#1c0f30'
    ctx.beginPath(); ctx.ellipse(x, chao, 17, 6.5, 0, 0, TAU); ctx.fill()
    ctx.globalAlpha = 1
    anelNoChao(ctx, x, chao, 17 + Math.sin(t * 5), '#9b6bff', 0.9 * k, 1.6)
    aura(ctx, x, chao, t * 0.7, '#7a4be0', 30, 9)
    if ((t % 1.6) > 0.25) {
      ctx.fillStyle = '#ff5c8a'; ctx.globalAlpha = k
      ctx.fillRect(x - 5, y - 2, 3, 1.8); ctx.fillRect(x + 2, y - 2, 3, 1.8)
      ctx.globalAlpha = 1
    }
  },
}

function sombra(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.globalAlpha = 0.38; ctx.fillStyle = '#000'
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.38, 0, 0, TAU); ctx.fill()
  ctx.globalAlpha = 1
}

/** Golpes que tem desenho de preparacao (o teste confere contra a tabela). */
export const DESENHOS_DE_PREPARO: readonly string[] = Object.keys(DESENHOS)

export function desenharPreparo(ctx: Ctx, e: WorldEntity, movimentoReduzido: boolean): void {
  const p = preparoVivo(e)
  const desenho = p && DESENHOS[p.abilityId]
  if (!p || !desenho) return
  ctx.save()
  desenho(ctx, {
    x: e.x, y: e.y - 4, chao: pe(e),
    t: movimentoReduzido ? 0.35 : p.idade,
    k: movimentoReduzido ? 1 : suave(limitar(p.idade / ENTRADA_S)),
    dano: p.dano / Math.max(1, e.poke.stats.hp),
    parado: movimentoReduzido,
  })
  ctx.restore()
}

/** Future Sight e Doom Desire: o presságio sobre o alvo ate o golpe cair. */
export function desenharGolpesAtrasados(ctx: Ctx, world: WorldState, movimentoReduzido: boolean): void {
  for (const hit of world.pendingHits) {
    if (!hit.atrasadoDe) continue
    const alvos = [world.player, ...world.enemies]
    const alvo = alvos.find((e) => e && e.id === hit.targetId && e.poke.hp > 0)
      ?? (hit.attackerId === world.player?.id ? world.enemies.find((e) => e.id === world.player?.targetId && e.poke.hp > 0) : undefined)
    if (!alvo) continue
    const t = movimentoReduzido ? 0.3 : hit.timer
    const x = alvo.x, y = alvo.y - alvo.radius - 34
    const metal = hit.ability.id === 'doom_desire'
    const cor = metal ? '#ffe9a8' : '#ff7ad1'
    // Quanto mais perto de cair, mais forte.
    const perto = 1 - limitar(hit.timer / 6)
    ctx.save()
    halo(ctx, x, y, 15 + 6 * perto, cor, 0.4 + 0.3 * perto)
    ctx.translate(x, y)
    if (metal) {
      ctx.rotate(t * 1.6)
      ctx.fillStyle = '#fffbe6'
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(0, -9); ctx.lineTo(2, 0); ctx.fill() }
    } else {
      const abre = 0.35 + 0.65 * perto
      ctx.fillStyle = '#4a1742'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 6 * abre + 1, 0, 0, TAU); ctx.fill()
      ctx.fillStyle = '#ffe3f5'; ctx.beginPath(); ctx.ellipse(0, 0, 8.4, 4.8 * abre, 0, 0, TAU); ctx.fill()
      ctx.fillStyle = '#e0389a'; ctx.beginPath(); ctx.arc(Math.sin(t * 2) * 1.5, 0, Math.min(3.4, 4.8 * abre), 0, TAU); ctx.fill()
    }
    ctx.restore()
  }
}
