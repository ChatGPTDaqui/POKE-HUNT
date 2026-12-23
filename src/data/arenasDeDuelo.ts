// Arenas de duelo (08/12/2026): um estadio por tipo, desenhado pelo dono.
//
// Onde vale:
//   - PvP (ranqueado, amistoso, bot, desafio do ranking): sorteada pela semente
//     do duelo. Servidor e clientes chegam na mesma arena sem coluna nova.
//   - Ginasio: a arena do tipo do ginasio.
//   - Campeao Lance: a arena Dragao.
//
// Walk-block simples, pedido do dono: o POKE so anda dentro do retangulo do
// campo. Nao ha referencia pintada — o retangulo (em fracao da imagem) ja e a
// pintura inteira, e a grade sai dele aqui mesmo. As duas bolas sao padrao:
// o meu lado embaixo, o rival em cima, no eixo do campo.
import type { ElementType } from './generated/types'
import { COLLISION_GRID_CELL_SIZE } from './collisionConstants'
import type { ColisaoPintada } from './generated/subBiomaCollision.generated'

interface DefDaArena {
  id: string
  tipo: ElementType
  arquivo: string
  /** Tamanho nativo da imagem, em px. */
  largura: number
  altura: number
  /** Campo de batalha em fracao da imagem: [x0, y0, x1, y1]. */
  campo: [number, number, number, number]
}

const D = (id: string, tipo: ElementType, campo: DefDaArena['campo'], largura = 864, altura = 1152): DefDaArena => ({
  id, tipo, arquivo: `assets/hunt-backgrounds/arenas/${id}.jpg`, largura, altura, campo,
})

export const ARENAS_DE_DUELO: readonly DefDaArena[] = [
  D('normal', 'NORMAL', [0.25, 0.24, 0.77, 0.75]),
  D('fire', 'FIRE', [0.33, 0.31, 0.66, 0.76], 896, 1200),
  D('water', 'WATER', [0.32, 0.33, 0.67, 0.69]),
  D('grass', 'GRASS', [0.31, 0.30, 0.72, 0.72]),
  D('electric', 'ELECTRIC', [0.31, 0.33, 0.71, 0.70]),
  D('ice', 'ICE', [0.31, 0.32, 0.69, 0.70]),
  D('fighting', 'FIGHTING', [0.31, 0.32, 0.69, 0.68]),
  D('poison', 'POISON', [0.28, 0.34, 0.71, 0.78]),
  D('ground', 'GROUND', [0.29, 0.29, 0.69, 0.74]),
  D('flying', 'FLYING', [0.29, 0.31, 0.71, 0.78]),
  D('psychic', 'PSYCHIC', [0.29, 0.31, 0.71, 0.77]),
  D('bug', 'BUG', [0.31, 0.36, 0.69, 0.71]),
  D('rock', 'ROCK', [0.32, 0.30, 0.68, 0.73]),
  D('ghost', 'GHOST', [0.28, 0.31, 0.72, 0.71]),
  D('dragon', 'DRAGON', [0.35, 0.32, 0.64, 0.68]),
  D('dark', 'DARK', [0.31, 0.31, 0.69, 0.73]),
  D('steel', 'STEEL', [0.31, 0.34, 0.70, 0.71]),
  D('fairy', 'FAIRY', [0.32, 0.34, 0.69, 0.70]),
  D('normal-2', 'NORMAL', [0.31, 0.31, 0.69, 0.73], 896, 1200),
]

/**
 * Largura do mundo de toda arena (era 1210). O campo fica com ~270 de largura e
 * as bolas entre 180 e 275 uma da outra: os dois treinadores cabem na tela do
 * celular sem os POKEs virarem miniatura (render/cameraDoDuelo.ts), e a arte
 * aparece perto do tamanho original, sem borrar.
 */
const LARGURA_DO_MUNDO = 700
/** Folga entre a linha do campo e o limite andavel, em unidades de mundo. */
const FOLGA = 10
/** Bolas a 20% e 80% da altura do campo. */
const BOLA_DO_RIVAL = 0.2
const BOLA_MINHA = 0.8

const POR_ARQUIVO = new Map(ARENAS_DE_DUELO.map((a) => [a.arquivo, a]))
const POR_TIPO = new Map<ElementType, DefDaArena>()
for (const a of ARENAS_DE_DUELO) if (!POR_TIPO.has(a.tipo)) POR_TIPO.set(a.tipo, a)

const cache = new Map<string, ColisaoPintada>()

function montar(a: DefDaArena): ColisaoPintada {
  const escala = LARGURA_DO_MUNDO / a.largura
  const cel = COLLISION_GRID_CELL_SIZE
  const cols = Math.floor((a.largura * escala) / cel)
  const rows = Math.floor((a.altura * escala) / cel)
  const [fx0, fy0, fx1, fy1] = a.campo
  const x0 = fx0 * a.largura * escala + FOLGA
  const x1 = fx1 * a.largura * escala - FOLGA
  const y0 = fy0 * a.altura * escala + FOLGA
  const y1 = fy1 * a.altura * escala - FOLGA
  const grid: string[] = []
  for (let r = 0; r < rows; r++) {
    let linha = ''
    const cy = (r + 0.5) * cel
    for (let c = 0; c < cols; c++) {
      const cx = (c + 0.5) * cel
      linha += cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1 ? '0' : '1'
    }
    grid.push(linha)
  }
  const meioX = Math.round((x0 + x1) / 2)
  const altura = y1 - y0
  return {
    grid,
    bounds: { width: cols * cel, height: rows * cel },
    arte: { escala, x: 0, y: 0 },
    spawnPoint: { x: meioX, y: Math.round(y0 + altura * BOLA_MINHA) },
    spawnOrigem: 'amarelo',
    spawnInimigo: { x: meioX, y: Math.round(y0 + altura * BOLA_DO_RIVAL) },
  }
}

/** Colisao/arte/bolas da arena desenhada por este arquivo de fundo, ou `undefined`. */
export function colisaoDaArenaDeDuelo(arquivo: string | null | undefined): ColisaoPintada | undefined {
  if (!arquivo) return undefined
  const a = POR_ARQUIVO.get(arquivo)
  if (!a) return undefined
  let c = cache.get(a.id)
  if (!c) { c = montar(a); cache.set(a.id, c) }
  return c
}

/** Arquivo da arena do tipo (ginasio, Lance). */
export function arenaDoTipo(tipo: ElementType): string {
  return (POR_TIPO.get(tipo) ?? ARENAS_DE_DUELO[0]).arquivo
}

/**
 * Arena do duelo. Com `tipo`, a do tipo; sem, sorteada pela semente — sem
 * tocar em `world.rng`, pra o sorteio nao mexer no resto da luta.
 */
export function escolherArenaDeDuelo(semente: number, tipo?: ElementType | null): string {
  if (tipo) return arenaDoTipo(tipo)
  let h = Math.imul((semente ^ 0x9e3779b9) | 0, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return ARENAS_DE_DUELO[(h >>> 0) % ARENAS_DE_DUELO.length].arquivo
}
