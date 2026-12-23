// FALA DO TREINADOR NO DUELO (23/12/2026, pedido do dono): como na obra, cada
// treinador grita o golpe do POKE dele num balao ao lado do boneco.
//
// SO APRESENTACAO: le `world.rodadaDeDuelo` (golpes ja escolhidos na abertura do
// round) e nao escreve nada no motor. A frase sai um pouco antes da vez do
// POKE; quem abre o round fala no instante em que age, porque o golpe dele so
// e escolhido ali.
import { SPECIES } from '@/data/pokes'
import { getAbility, type Ability } from '@/data/abilities'
import { isDead } from '@/engine/entity'
import type { WorldEntity, WorldState } from '@/engine/types'
import { FONTE } from './textoDeCombate'

interface Ponto { x: number; y: number }

/** Segundos antes da vez em que a ordem sai. */
export const ANTECIPACAO_DA_FALA = 0.8
export const DURACAO_DA_FALA = 1.7
/** Abaixo desta fracao de HP a frase muda de tom. */
const HP_CRITICO = 0.3

type Frase = readonly [string, string?]
const nomeDo = (e: WorldEntity) => SPECIES[e.poke.speciesId]?.name ?? e.poke.speciesId
const fracaoDeHp = (e: WorldEntity) => (e.poke.stats.hp > 0 ? e.poke.hp / e.poke.stats.hp : 0)

/** As duas linhas da ordem. `sorte` so varia a frase; nada aqui gasta o rng do jogo. */
export function ordemDoTreinador(quem: WorldEntity, rival: WorldEntity | null, golpe: Ability | null, sorte: number): Frase | null {
  const nome = nomeDo(quem)
  if (quem.poke.status?.tipo === 'sleep') return [`Acorda, ${nome}!`]
  const g = quem.preparando ? getAbility(quem.preparando.abilityId) ?? golpe : golpe
  if (!g) return null
  if (quem.preparando) return [`Agora, ${nome}!`, `${g.name}!`]
  if (g.power > 0 && rival && fracaoDeHp(rival) < HP_CRITICO) return ['Acaba com isso!', `${g.name}!`]
  if (fracaoDeHp(quem) < HP_CRITICO) return [`Aguenta firme, ${nome}!`, `${g.name}!`]
  const frases: Frase[] = [
    [`${nome}!`, `Use ${g.name}!`],
    [`Vai, ${nome}!`, `${g.name}!`],
    [`${nome}, agora!`, `${g.name}!`],
  ]
  return frases[Math.abs(sorte) % frases.length]
}

export class FalaDoTreinador {
  private ditas = new Set<string>()
  private falas: { meu: { frase: Frase; idade: number } | null; dele: { frase: Frase; idade: number } | null } = { meu: null, dele: null }

  atualizar(world: WorldState, dt: number): void {
    for (const lado of ['meu', 'dele'] as const) {
      const f = this.falas[lado]
      if (f && (f.idade += dt) >= DURACAO_DA_FALA) this.falas[lado] = null
    }
    const rodada = world.rodadaDeDuelo
    const player = world.player
    if (!rodada || !player) { this.ditas.clear(); return }
    rodada.ordem.forEach((id, k) => {
      const chave = `${rodada.numero}:${id}`
      if (this.ditas.has(chave)) return
      if (k > rodada.indice || (k === rodada.indice && rodada.espera > ANTECIPACAO_DA_FALA)) return
      this.ditas.add(chave)
      const meu = id === player.id
      const rival = world.enemies.find((e) => !isDead(e)) ?? null
      const quem = meu ? player : rival
      if (!quem || quem.id !== id || isDead(quem)) return
      const frase = ordemDoTreinador(quem, meu ? rival : player, rodada.golpes[id] ?? null, rodada.numero + (meu ? 0 : 1))
      if (frase) this.falas[meu ? 'meu' : 'dele'] = { frase, idade: 0 }
    })
    // So os dois ultimos rounds interessam; o conjunto nao cresce a luta inteira.
    if (this.ditas.size > 8) this.ditas = new Set([...this.ditas].slice(-4))
  }

  calar(): void {
    this.ditas.clear()
    this.falas = { meu: null, dele: null }
  }

  desenhar(ctx: CanvasRenderingContext2D, meu: Ponto | null, dele: Ponto | null, reduzido: boolean): void {
    if (meu && this.falas.meu) desenharBalao(ctx, meu, this.falas.meu.frase, this.falas.meu.idade, reduzido)
    if (dele && this.falas.dele) desenharBalao(ctx, dele, this.falas.dele.frase, this.falas.dele.idade, reduzido)
  }
}

const LINHA = 11
const MARGEM = 7
/** Do pe do boneco ate a boca, e do centro dele ate o bico do balao. */
const ALTURA_DA_BOCA = 15
const AO_LADO = 10

/** Balao a direita do treinador, com o bico na altura da boca. */
function desenharBalao(ctx: CanvasRenderingContext2D, pe: Ponto, frase: Frase, idade: number, reduzido: boolean): void {
  const linhas = frase.filter((l): l is string => !!l)
  const entrada = reduzido ? 1 : Math.min(1, idade / 0.14)
  const saida = Math.min(1, Math.max(0, (DURACAO_DA_FALA - idade) / 0.2))
  const bico = { x: pe.x + AO_LADO, y: pe.y - ALTURA_DA_BOCA }
  ctx.save()
  ctx.globalAlpha *= saida
  ctx.translate(bico.x, bico.y)
  if (entrada < 1) ctx.scale(0.6 + 0.4 * entrada, 0.6 + 0.4 * entrada)
  ctx.font = FONTE.selo
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const largura = Math.max(...linhas.map((l) => ctx.measureText(l).width)) + MARGEM * 2
  const altura = linhas.length * LINHA + 7
  const esquerda = 5, topo = -altura / 2, direita = esquerda + largura, base = altura / 2, r = 6
  ctx.beginPath()
  ctx.moveTo(esquerda + r, topo)
  ctx.arcTo(direita, topo, direita, base, r)
  ctx.arcTo(direita, base, esquerda, base, r)
  ctx.arcTo(esquerda, base, esquerda, topo, r)
  ctx.lineTo(esquerda, 4)
  ctx.lineTo(0, 0)
  ctx.lineTo(esquerda, -4)
  ctx.arcTo(esquerda, topo, direita, topo, r)
  ctx.closePath()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)'
  ctx.fill()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#1b1b22'
  ctx.stroke()
  ctx.fillStyle = '#1b1b22'
  linhas.forEach((l, i) => ctx.fillText(l, esquerda + largura / 2, (i - (linhas.length - 1) / 2) * LINHA + 0.5))
  ctx.restore()
}
