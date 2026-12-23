// CAMERA DO DUELO DE TREINADORES (pedido do dono): fixa na arena e afastada o
// bastante para os DOIS treinadores caberem na faixa livre da tela, entre o
// placar e a doca. Na hunt a camera continua seguindo o POKE no zoom do jogador.
import { ALTURA_DO_BONECO } from './treinadorEmCampo'
import { MAX_ZOOM } from './zoom'

interface Ponto { x: number; y: number }

/** Pixels de canvas cobertos pela HUD em cima e embaixo. */
export interface AreaCoberta { topo: number; base: number }

/** Titulo e nome acima do boneco, e a folga abaixo do pe, em px de mundo. */
const ROTULO = 24
const FOLGA_DO_PE = 10
/** Meia largura que os POKEs usam girando um em volta do outro. */
const MEIA_LARGURA = 120
/** Mais perto que isto a pixel art estoura numa tela grande sem mostrar nada a mais. */
const ZOOM_MAXIMO = 2
/** Celular deitado: menos que o minimo da hunt, senao um treinador fica atras do placar. */
const ZOOM_MINIMO = 0.4
/** Faixa livre minima: HUD aberta demais nao pode reduzir a luta a um ponto. */
const FAIXA_MINIMA = 0.35

/** `zoom` que enquadra os dois treinadores e o ponto do mundo no canto da tela. */
export function enquadrarDuelo(
  pes: { meu: Ponto; dele: Ponto }, tela: { w: number; h: number }, coberto: AreaCoberta, ajuste = 1,
): { zoom: number; x: number; y: number } {
  const livre = Math.max(tela.h * FAIXA_MINIMA, tela.h - coberto.topo - coberto.base)
  const topo = Math.min(pes.meu.y, pes.dele.y) - ALTURA_DO_BONECO - ROTULO
  const base = Math.max(pes.meu.y, pes.dele.y) + FOLGA_DO_PE
  const cabe = Math.min(ZOOM_MAXIMO, livre / (base - topo), tela.w / (2 * MEIA_LARGURA))
  const zoom = Math.min(MAX_ZOOM, Math.max(ZOOM_MINIMO, cabe * ajuste))
  const meioDaFaixa = Math.min(coberto.topo, tela.h - livre) + livre / 2
  return {
    zoom,
    x: (pes.meu.x + pes.dele.x) / 2 - tela.w / 2 / zoom,
    y: (topo + base) / 2 - meioDaFaixa / zoom,
  }
}
