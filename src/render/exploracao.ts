// EXPLORACAO: o jogador conduz o treinador pelo mapa da hunt enquanto o POKE
// segue cacando sozinho (22/12/2026). Pedido do dono: parado por mais de 3 s,
// ele volta pra perto do POKE e retoma o automatico.
//
// SO DESENHO, como o resto do treinador: nada aqui chega ao `WorldState`, entao
// nao muda combate, spawn nem recompensa, e a autoridade nao ve diferenca.
import { acharCaminho, Passeio, type CenaDePasseio } from './passeio'
import { DO_CENTRO_AO_CHAO, SALTO, type TreinadorEmCampo } from './treinadorEmCampo'

type Ponto = { x: number; y: number }

/** Parado por mais que isto (s), o treinador volta pro POKE. */
export const PARADO_ATE_VOLTAR = 3
/** Px de mundo por segundo. O POKE anda a 91; o treinador atrasado, a ate 130. */
const VELOCIDADE = 120
/** Segundos que a camera leva pra passar do POKE pro treinador, e de volta. */
const TROCA_DA_CAMERA = 0.5

export interface CenaDaHunt {
  /** Muda quando o cenario muda: trocar de sala encerra a exploracao. */
  chave: string
  largura: number
  altura: number
  bloqueado: (x: number, y: number) => boolean
}

/** Posicoes em coordenada de CENTRO, a mesma da grade e do POKE; o pe fica abaixo. */
export class Exploracao {
  private passeio: Passeio | null = null
  private chave = ''
  private direcao: Ponto = { x: 0, y: 0 }
  private pedido: Ponto | null = null
  private parado = 0
  private ultimoPoke: Ponto | null = null
  /** 0 = camera no POKE, 1 = camera no treinador. */
  private peso = 0

  get ativa(): boolean {
    return this.passeio !== null
  }

  /** Pe do treinador onde ele vai parar, ou `null`. */
  get destino(): Ponto | null {
    const d = this.passeio?.destino
    return d ? { x: d.x, y: d.y + DO_CENTRO_AO_CHAO } : null
  }

  /** Direcao segurada no teclado; (0, 0) solta. */
  dirigir(x: number, y: number): void {
    this.direcao = { x, y }
  }

  /** O jogador tocou neste ponto do chao. Vale a partir do proximo quadro. */
  irPara(pe: Ponto): void {
    this.pedido = { x: pe.x, y: pe.y - DO_CENTRO_AO_CHAO }
  }

  /** Larga o controle sem caminhada de volta (duelo, saida da hunt). */
  cancelar(): void {
    this.passeio = null
    this.pedido = null
    this.ultimoPoke = null
    this.peso = 0
  }

  /**
   * Avanca um quadro. `true` quando e o jogador quem conduz o treinador; `false`
   * devolve a vez ao seguidor (`TreinadorEmCampo.atualizar`). `dt` move e tem teto
   * no renderer; `dtReal` conta os 3 s, que em aparelho lento virariam 6.
   */
  atualizar(treinador: TreinadorEmCampo, poke: Ponto | null, cena: CenaDaHunt, dt: number, dtReal = dt): boolean {
    // Sala nova ou POKE reposicionado: o lugar onde ele estava nao existe mais.
    const antes = this.ultimoPoke
    this.ultimoPoke = poke ? { x: poke.x, y: poke.y } : null
    const saltou = !!poke && !!antes && Math.hypot(poke.x - antes.x, poke.y - antes.y) > SALTO
    if (!poke || cena.chave !== this.chave || saltou) {
      this.chave = cena.chave
      this.passeio = null
      this.pedido = null
      this.moverCamera(false, dt)
      return false
    }

    const segurando = this.direcao.x !== 0 || this.direcao.y !== 0
    const pe = treinador.pe
    if (!this.passeio && pe && (segurando || this.pedido)) {
      const centro = { x: pe.x, y: pe.y - DO_CENTRO_AO_CHAO }
      const passeavel: CenaDePasseio = { ...cena, velocidade: VELOCIDADE, inicio: centro }
      // Seguindo o rastro do POKE ele as vezes raspa numa celula de parede: sai
      // dela primeiro, senao nenhuma direcao teria passo valido.
      if (cena.bloqueado(centro.x, centro.y)) passeavel.inicio = acharCaminho(passeavel, centro, centro).at(-1) ?? centro
      this.passeio = new Passeio(passeavel)
      this.parado = 0
    }
    const p = this.passeio
    if (!p) {
      this.moverCamera(treinador.voltando, dt)
      return false
    }

    if (this.pedido) { p.irPara(this.pedido); this.pedido = null; this.parado = 0 }
    // Segurar a tecla contra a parede e estar no controle, e nao parado.
    p.dirigir(this.direcao.x, this.direcao.y)
    const andou = p.avancar(dt)
    this.parado = andou > 0 || segurando ? 0 : this.parado + dtReal
    if (this.parado > PARADO_ATE_VOLTAR) {
      treinador.voltar(acharCaminho(p.cena, p.pos, poke), poke)
      this.passeio = null
      this.moverCamera(true, dt)
      return false
    }
    treinador.conduzir({ x: p.pos.x, y: p.pos.y + DO_CENTRO_AO_CHAO }, p.olhando, andou, dt)
    this.moverCamera(true, dt)
    return true
  }

  private moverCamera(noTreinador: boolean, dt: number): void {
    const passo = dt / TROCA_DA_CAMERA
    this.peso = noTreinador ? Math.min(1, this.peso + passo) : Math.max(0, this.peso - passo)
  }

  /** Para onde a camera olha: o POKE, o treinador, ou a passagem entre os dois. */
  foco(poke: Ponto, treinador: TreinadorEmCampo): Ponto {
    const pe = treinador.pe
    if (this.peso === 0 || !pe) return poke
    const k = this.peso * this.peso * (3 - 2 * this.peso)
    return { x: poke.x + (pe.x - poke.x) * k, y: poke.y + (pe.y - DO_CENTRO_AO_CHAO - poke.y) * k }
  }
}
