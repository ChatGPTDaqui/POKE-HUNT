// PASSEIO: o treinador controlado pelo jogador numa cena (22/12/2026): o Hospital e a exploracao da hunt (`exploracao.ts`). A praca sera
// outra cena da mesma classe.
//
// SO DESENHO, como `treinadorEmCampo.ts`: a posicao vive na memoria desta cena.
// Nao entra no `WorldState`, nao e salva e nao gera requisicao nenhuma.
// Ver docs/planos/2026-12-22-andar-no-hospital-e-praca-design.md.
import { COLLISION_GRID_CELL_SIZE as L } from '@/data/collisionConstants'
import { linhaLivre } from './treinadorEmCampo'

type Ponto = { x: number; y: number }

export interface CenaDePasseio {
  largura: number
  altura: number
  /** Onde o treinador aparece ao entrar. */
  inicio: Ponto
  /** Px da cena por segundo. */
  velocidade: number
  bloqueado: (x: number, y: number) => boolean
}

const VIZINHAS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const

/**
 * Caminho de `de` ate `ate` em pontos de parada, ja sem as quinas inuteis.
 * Destino bloqueado ou isolado vira a celula ALCANCAVEL mais perto dele: tocar
 * num movel leva ate a beirada. Vazio quando nao ha pra onde ir.
 */
export function acharCaminho(cena: CenaDePasseio, de: Ponto, alvo: Ponto): Ponto[] {
  const colunas = Math.ceil(cena.largura / L), linhas = Math.ceil(cena.altura / L)
  const centro = (i: number): Ponto => ({ x: ((i % colunas) + 0.5) * L, y: (Math.floor(i / colunas) + 0.5) * L })
  const livre = (cx: number, cy: number) =>
    cx >= 0 && cy >= 0 && cx < colunas && cy < linhas && !cena.bloqueado((cx + 0.5) * L, (cy + 0.5) * L)

  // Dijkstra sobre a area alcancavel inteira. Roda uma vez por toque.
  const inicio = Math.floor(de.y / L) * colunas + Math.floor(de.x / L)
  const custo = new Map<number, number>([[inicio, 0]])
  const veioDe = new Map<number, number>()
  // Baldes por custo inteiro (10 reto, 14 diagonal): dispensa fila de prioridade.
  const baldes: number[][] = [[inicio]]
  for (let c = 0; c < baldes.length; c++) {
    for (const i of baldes[c] ?? []) {
      if (custo.get(i) !== c) continue
      const cx = i % colunas, cy = Math.floor(i / colunas)
      for (const [vx, vy] of VIZINHAS) {
        if (!livre(cx + vx, cy + vy)) continue
        // Diagonal so com os dois lados livres: nao corta quina de movel.
        if (vx && vy && (!livre(cx + vx, cy) || !livre(cx, cy + vy))) continue
        const j = i + vy * colunas + vx
        const novo = c + (vx && vy ? 14 : 10)
        if (novo >= (custo.get(j) ?? Infinity)) continue
        custo.set(j, novo)
        veioDe.set(j, i)
        ;(baldes[novo] ??= []).push(j)
      }
    }
  }

  const celulaDoAlvo = Math.floor(alvo.y / L) * colunas + Math.floor(alvo.x / L)
  const dentro = alvo.x >= 0 && alvo.x < cena.largura && alvo.y >= 0 && alvo.y < cena.altura
  const exato = dentro && custo.has(celulaDoAlvo) && !cena.bloqueado(alvo.x, alvo.y)
  let fim = celulaDoAlvo
  if (!exato) {
    let melhor = Infinity
    for (const i of custo.keys()) {
      const p = centro(i)
      // A celula de partida entra na busca mesmo bloqueada; nunca e destino.
      if (cena.bloqueado(p.x, p.y)) continue
      const d = Math.hypot(p.x - alvo.x, p.y - alvo.y)
      if (d < melhor) { melhor = d; fim = i }
    }
    if (melhor === Infinity) return []
  }

  const pontos: Ponto[] = [exato ? { x: alvo.x, y: alvo.y } : centro(fim)]
  for (let i = veioDe.get(fim); i !== undefined && i !== inicio; i = veioDe.get(i)) pontos.unshift(centro(i))

  // Estica a corda: de cada parada, pula pro ponto mais adiante em linha reta.
  const caminho: Ponto[] = []
  let atual = de
  for (let i = 0; i < pontos.length;) {
    let j = pontos.length - 1
    while (j > i && !linhaLivre(atual, pontos[j], cena.bloqueado)) j--
    caminho.push(pontos[j])
    atual = pontos[j]
    i = j + 1
  }
  return caminho
}

export class Passeio {
  readonly cena: CenaDePasseio
  /** Pe do treinador, em px da cena. */
  pos: Ponto
  /** Direcao do corpo, unitaria. */
  olhando: Ponto = { x: 0, y: 1 }
  private caminho: Ponto[] = []
  private direcao: Ponto = { x: 0, y: 0 }

  constructor(cena: CenaDePasseio) {
    this.cena = cena
    this.pos = { ...cena.inicio }
  }

  /** Onde ele vai parar, ou `null` sem destino marcado. */
  get destino(): Ponto | null {
    return this.caminho[this.caminho.length - 1] ?? null
  }

  irPara(alvo: Ponto): void {
    this.caminho = acharCaminho(this.cena, this.pos, alvo)
  }

  /** Direcao segurada no teclado; (0, 0) solta. Segurar uma direcao cancela o destino. */
  dirigir(x: number, y: number): void {
    const n = Math.hypot(x, y)
    this.direcao = n > 0 ? { x: x / n, y: y / n } : { x: 0, y: 0 }
    if (n > 0) this.caminho = []
  }

  /** De volta ao ponto de entrada, de frente e sem destino. */
  reiniciar(): void {
    this.pos = { ...this.cena.inicio }
    this.olhando = { x: 0, y: 1 }
    this.caminho = []
  }

  /** Avanca `dt` segundos e devolve quantos px andou. */
  avancar(dt: number): number {
    const antes = this.pos
    let resta = this.cena.velocidade * dt
    if (this.direcao.x || this.direcao.y) {
      this.olhando = this.direcao
      // Em passos menores que a celula: um quadro lento nao pula parede fina.
      while (resta > 0) {
        const passo = Math.min(resta, L / 2)
        resta -= passo
        if (!this.deslizar(this.direcao.x * passo, this.direcao.y * passo)) break
      }
    } else {
      while (resta > 0 && this.caminho.length > 0) {
        const alvo = this.caminho[0]
        const dx = alvo.x - this.pos.x, dy = alvo.y - this.pos.y
        const d = Math.hypot(dx, dy)
        if (d > 0) this.olhando = { x: dx / d, y: dy / d }
        if (d <= resta) {
          this.pos = { x: alvo.x, y: alvo.y }
          this.caminho.shift()
          resta -= d
        } else {
          this.pos = { x: this.pos.x + (dx / d) * resta, y: this.pos.y + (dy / d) * resta }
          resta = 0
        }
      }
    }
    return Math.hypot(this.pos.x - antes.x, this.pos.y - antes.y)
  }

  /** Passo cheio, senao so X, senao so Y: encostado na parede ele escorrega. */
  private deslizar(dx: number, dy: number): boolean {
    for (const [px, py] of [[dx, dy], [dx, 0], [0, dy]]) {
      if (!px && !py) continue
      const x = this.pos.x + px, y = this.pos.y + py
      if (this.cena.bloqueado(x, y)) continue
      this.pos = { x, y }
      return true
    }
    return false
  }
}
