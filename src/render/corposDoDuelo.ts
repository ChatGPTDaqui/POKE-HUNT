// CORPOS DO DUELO (23/12/2026, pedido do dono): quem cai toca o desmaio onde
// foi derrotado e depois desliza para a lateral da arena, em coluna, deixando o
// campo livre. Os meus de um lado, os do rival do outro, na ordem em que cairam.
//
// SO DESENHO: o motor continua com o corpo no lugar da queda (`keepCorpses`),
// igual no servidor. O meu POKE caido nao existe mais no motor depois da troca
// (a entidade do jogador e reaproveitada), entao aqui fica uma copia dele.
import { isDead } from '@/engine/entity'
import { desiredAnimName } from '@/engine/systems/animationSystem'
import type { EnemyEntity, PlayerEntity, WorldEntity, WorldState } from '@/engine/types'

interface Ponto { x: number; y: number }

/** Tempo caido no lugar da derrota: a pose de desmaio inteira. */
export const ESPERA_DO_CORPO = 1.1
/** Tempo do deslize ate a coluna. */
export const DESLIZE_DO_CORPO = 0.7
/** Distancia da coluna ao eixo do duelo. Cabe na faixa de 120 px que o celular mostra. */
export const LADO_DA_COLUNA = 104
/** Vao entre um corpo e o proximo. */
const VAO = 26

interface Corpo {
  uid: string
  meu: boolean
  indice: number
  idade: number
  /** Ultima imagem do POKE caido, ainda com o `id` do motor. */
  entidade: WorldEntity
  de: Ponto | null
}

/** Lugar do corpo `indice` na coluna do lado dele, a partir da bola daquele lado. */
export function lugarNaColuna(lugares: { meu: Ponto; dele: Ponto }, meu: boolean, indice: number): Ponto {
  const base = meu ? lugares.meu : lugares.dele
  const outro = meu ? lugares.dele : lugares.meu
  const d = Math.hypot(outro.x - base.x, outro.y - base.y) || 1
  const u = { x: (outro.x - base.x) / d, y: (outro.y - base.y) / d }
  // A mesma perpendicular vista de cada lado aponta para lados opostos da tela.
  return { x: base.x + u.x * VAO * indice + u.y * LADO_DA_COLUNA, y: base.y + u.y * VAO * indice - u.x * LADO_DA_COLUNA }
}

const SEM_AURA = { hp: 0, atkFis: 0, atkEsp: 0, def: 0, defEsp: 0, speed: 0 }
const suave = (t: number) => t * t * (3 - 2 * t)

export class CorposDoDuelo {
  private corpos: Corpo[] = []
  private mapa: string | null = null
  private relogio = 0

  /** `desvio` e quanto a encenacao afasta a sprite do `x/y`: o deslize parte de onde o corpo aparece. */
  atualizar(world: WorldState, lugares: { meu: Ponto; dele: Ponto } | null, dt: number, desvio: (e: WorldEntity) => Ponto, reduzido: boolean): void {
    const mapa = lugares ? world.mapDef?.id ?? null : null
    const agora = world.arena?.ticks ?? 0
    if (mapa !== this.mapa || agora < this.relogio) this.corpos = []
    this.mapa = mapa
    this.relogio = agora
    if (!lugares) return

    const vistos = new Set<string>()
    const ver = (e: WorldEntity, meu: boolean) => {
      const uid = `${meu ? 'm' : 'r'}:${meu ? e.poke.uid : e.id}`
      if (!isDead(e)) {
        // Voltou de pe (reviver): sai da coluna.
        this.corpos = this.corpos.filter((c) => c.uid !== uid)
        return
      }
      vistos.add(uid)
      const corpo = this.corpos.find((c) => c.uid === uid)
      // Copia: na troca o motor poe o proximo POKE nesta mesma entidade.
      if (corpo) corpo.entidade = { ...e }
      else this.corpos.push({ uid, meu, indice: 1 + Math.max(-1, ...this.corpos.filter((c) => c.meu === meu).map((c) => c.indice)), idade: 0, entidade: { ...e }, de: null })
    }
    if (world.player && !world.player.nascendo) ver(world.player, true)
    for (const e of world.enemies) if (!e.nascendo) ver(e, false)

    for (const c of this.corpos) {
      // Golpe de varios acertos: o relogio so corre com a pose de desmaio em cena.
      if (c.de || desiredAnimName(c.entidade as PlayerEntity | EnemyEntity) === 'Faint') c.idade += dt
      // Quem ja foi trocado no motor nao espera mais.
      if (!vistos.has(c.uid) && c.idade < ESPERA_DO_CORPO) c.idade = ESPERA_DO_CORPO
      if (c.idade >= ESPERA_DO_CORPO && !c.de) {
        const d = desvio(c.entidade)
        c.de = { x: c.entidade.x + d.x, y: c.entidade.y + d.y }
        if (reduzido) c.idade = ESPERA_DO_CORPO + DESLIZE_DO_CORPO
      }
      const alvo = lugarNaColuna(lugares, c.meu, c.indice)
      const t = suave(Math.min(1, Math.max(0, (c.idade - ESPERA_DO_CORPO) / DESLIZE_DO_CORPO)))
      if (c.de) {
        // `id` proprio: a encenacao do golpe final nao vale mais para este corpo.
        // Sem aura de IV nem status: na lateral ele e cenario, nao pode brilhar mais que a luta.
        const poke = { ...c.entidade.poke, ivs: SEM_AURA, status: null }
        c.entidade = { ...c.entidade, poke, flashTimer: 0, esquivaVisual: undefined, id: `corpo:${c.uid}`, x: c.de.x + (alvo.x - c.de.x) * t, y: c.de.y + (alvo.y - c.de.y) * t }
      }
    }
  }

  /** O corpo deste POKE ja saiu do lugar da queda (quem desenha agora e `naColuna`). */
  saiu(e: WorldEntity): boolean {
    return this.corpos.some((c) => c.de != null && c.uid === (e.kind === 'player' ? `m:${e.poke.uid}` : `r:${e.id}`))
  }

  /** O meu POKE caido ainda no lugar da derrota. */
  meuCaido(player: WorldEntity | null): boolean {
    return !!player && !player.nascendo && this.corpos.some((c) => c.de == null && c.uid === `m:${player.poke.uid}`)
  }

  /** Corpos em deslize ou na coluna, de cima para baixo. */
  naColuna(): WorldEntity[] {
    return this.corpos.filter((c) => c.de != null).map((c) => c.entidade).sort((a, b) => a.y - b.y)
  }
}
