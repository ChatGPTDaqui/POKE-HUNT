// Port de js/render/Renderer.js. Wrapper de canvas 2D com estado de camera/
// zoom, chamado imperativamente pelo loop de rAF do <GameCanvas> (Fase 5) —
// nunca via re-render do React.
//
// Hospital mostra só o treinador; a entidade Pokémon permanece intacta no
// worldStore para cura e cabeçalho. Apresentação nunca muta o estado do motor.
import { corpoForaDaBola } from '@/data/captureAnim'
import type { ContextoDoEfeito } from '@/data/efeitosVisiveis'
import { drawFileiraDeEfeitos, VAO_ABAIXO_DA_BARRA } from './fileiraDeEfeitos'
import {
  baseDaBarraDeHp, drawEntity, drawCorpoPorCima, drawCuraDaEntidade, drawHpBar, drawNameLevelTag, drawEffect, drawMapBackground, readyImage,
  corpoNoQuadro, drawMarcaDoAlvo, drawMarcaDoJogador, planejarTextoDeCombate, definirMovimentoReduzidoNoCorpo, definirEncenacao,
} from './sprites'
import { desenharAmbiente } from './ambiente'
import { drawBalaoDaAbertura } from './balaoDaAbertura'
import { desenharClimaFundo, desenharClimaFrente, familiaDoClima } from './climaVisual'
import { CENA_HOSPITAL, ZOOM_DA_CENA } from '@/data/hospital'
import { DEFAULT_ZOOM, MAX_ZOOM, MIN_ZOOM } from './zoom'
import type { WorldEntity, WorldState } from '@/engine/types'
import { protetorDaSala } from '@/engine/systems/salaSystem'
import { arteParaSala, backgroundParaSala, isCellBlocked, spawnInimigoParaSala, spawnPointParaSala } from '@/data/maps'
import { desenharChaoDaBatalha, desenharEnergia, Encenacao, escuroDoNocaute, trancoDaCamera } from './encenacao'
import type { MapDef } from '@/data/maps'
import { iniciarQuadroDeVfx } from './vfx/orcamento'
import { novoQuadroDoPixelizador } from './vfx/pixelizador'
import { cenaDosGolpes, desenharAntecipacao, desenharChaoDosGolpes, desenharEscuroDosGolpes, temAntecipacao, TREMOR_MAXIMO } from './vfx/palco'
import { definirJanelaDoVfx } from './vfx/janelaVisivel'
import { definirMovimentoReduzidoNoVfx } from './vfx/movimentoReduzido'
import { desenharMoedasNoChao } from './vooDeRecompensa'
import { desenharItensNoChao } from './itemNoChao'
import { directionRowFromFacing } from '@/engine/systems/animationSystem'
import { ALTURA_DO_BONECO, DO_CENTRO_AO_CHAO, DURACAO_DO_ARREMESSO, TreinadorEmCampo, lugarNoDuelo, poseDoTreinador } from './treinadorEmCampo'
import { Passeio } from './passeio'
import { Exploracao } from './exploracao'
import { bloqueadoNoHospital } from '@/data/chaoDoHospital'
import { itemIconUrl } from '@/data/sprites'
import { colisaoDaArenaDeDuelo } from '@/data/arenasDeDuelo'
import { ANCORA_DO_JOGADOR } from './ancoraDaCamera'
import { enquadrarDuelo, type AreaCoberta } from './cameraDoDuelo'
import { LuzDeSurgimento } from './luzDeSurgimento'
import { CorposDoDuelo } from './corposDoDuelo'
import { FalaDoTreinador } from './falaDoTreinador'
import { AprendizesEmCampo } from './aprendizes'
import type { PokeInstance } from '@/data/pokes'
import { corpoPreparando, desenharGolpesAtrasados, desenharPreparo } from './preparoDoGolpe'
import { EfeitosPersistentes, type Camada } from './persistentes'
import { desenharColuna, Prazos } from './persistentes/coluna'
import { desenharLacos } from './persistentes/lacos'
import { MomentosDoEfeito, type CaixaDoEfeito, type Origem } from './persistentes/momentos'
import { desenharCorrente } from './persistentes/silhueta'
import { desenharCura, desenharCuraNoCentro, DURACAO_CURA_CENTRO_MS } from './cura'
import { VFX_CURA_DURACAO } from '@/engine/entity'

// Fundo por sub-bioma: a sala troca de sub-bioma a cada quota de abates (ver
// salaSystem.ts) mas ate 2026-08-15 o FUNDO ficava parado no do bioma inteiro
// — inconsistente com o HUD ja anunciando o sub-bioma novo.
//
// A regra nasceu aqui e MUDOU DE CASA em 2026-08-18 pra `data/maps.ts`: ela
// tambem decide qual walk-block pintado vale, e duas copias divergiriam em
// silencio (colisao de uma imagem, pixel na tela de outra). Importada, nao
// reescrita.

// Cor de fundo enquanto a arte do Centro Pokemon nao terminou de decodificar.
// Escura de proposito: a propria arte tem fundo preto em volta do predio,
// entao a troca "cor solida -> imagem" nao pisca.
const HOSPITAL_FALLBACK = '#0d0d10'

// Tamanho de tela do nome do treinador no Hospital. 1.5 e o
// zoom padrao com que a hunt desenha os mesmos elementos, entao o rotulo tem
// ali a mesma legibilidade que tem no combate.
const ESCALA_ROTULO_HOSPITAL = 1.5

// Faixa da tela em que o pe do treinador fica no Hospital. Dentro dela a cena nao
// se mexe; o tapete cabe nela nos formatos comuns, entao a entrada e a de sempre.
const FAIXA_DO_TREINADOR = { x1: 0.2, x2: 0.8, y1: 0.35, y2: 0.76 }

/** Quanto deslocar a cena pra `p` cair entre `min` e `max`. */
function deslocarPraFaixa(p: number, min: number, max: number): number {
  return p < min ? min - p : p > max ? max - p : 0
}

const ZOOM_SENSITIVITY = 0.0015
const ZOOM_STEP = 0.1

export interface ScreenPoint {
  x: number
  y: number
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, h / 2, w / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

/** As duas bolas pintadas de um duelo fora da arena (`encarada`), ou `null`. */
function lugaresDaBolaNoDuelo(mapDef: MapDef, sala: WorldState['sala']): { meu: { x: number; y: number }; dele: { x: number; y: number } } | null {
  if (!mapDef.encarada) return null
  const meu = spawnPointParaSala(mapDef.id, sala)
  const dele = spawnInimigoParaSala(mapDef.id, sala)
  return meu && dele ? { meu, dele } : null
}

/** A fileira de efeitos encostada embaixo da barra de HP (render/fileiraDeEfeitos.ts). */
function desenharFileiraSobABarra(ctx: CanvasRenderingContext2D, entidade: WorldEntity, contexto: ContextoDoEfeito, prazos: Prazos): ReturnType<typeof drawFileiraDeEfeitos> {
  const base = baseDaBarraDeHp(entidade)
  return drawFileiraDeEfeitos(ctx, entidade, entidade.x, base.y + VAO_ABAIXO_DA_BARRA, performance.now(), contexto, prazos)
}

export class Renderer {
  movimentoReduzido = false
  private persistentes = new EfeitosPersistentes()
  private momentos = new MomentosDoEfeito()
  private prazos = new Prazos()
  /** Onde cada simbolo e cada corpo foi desenhado no ultimo quadro (mundo), pra seta do mouse. */
  private simbolos: CaixaDoEfeito[] = []
  private corposNaTela: CaixaDoEfeito[] = []
  private cameraDoQuadro: ScreenPoint = { x: 0, y: 0 }
  private curaNoCentro: { inicio: number; equipe: number } | null = null
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  zoom: number
  /** Relogio do quadro anterior (ms), pra animacao do treinador em campo. */
  private ultimoQuadro = 0
  /** Golpes ja aceitos como do jogador: a cena deles apaga aos poucos mesmo com o alvo caido. */
  private golpesDoJogador = new Set<string>()
  /** Efeitos de captura cujo arremesso ja foi feito pelo treinador (29/10/2026). */
  private arremessosFeitos = new Set<string>()
  private readonly luzDeSurgimento = new LuzDeSurgimento()
  /** O boneco do treinador que anda atras do POKE (08/10). Um por cena. */
  readonly treinador = new TreinadorEmCampo()
  /** Aprendizes do Mentor, em fila atras do treinador. Quem monta a cena atualiza. */
  aprendizes: readonly PokeInstance[] = []
  private readonly filaDeAprendizes = new AprendizesEmCampo()
  /** O treinador andando pelo Hospital sob controle do jogador (22/12/2026). */
  readonly passeio = new Passeio({
    largura: CENA_HOSPITAL.largura,
    altura: CENA_HOSPITAL.altura,
    inicio: { x: CENA_HOSPITAL.tapete.x * CENA_HOSPITAL.largura, y: CENA_HOSPITAL.tapete.y * CENA_HOSPITAL.altura },
    velocidade: CENA_HOSPITAL.velocidadeTreinador,
    bloqueado: bloqueadoNoHospital,
  })
  private ultimoQuadroDoHospital = 0
  /** Alguem esperando no saguao (o Prof. Carvalho, na demo): `pe` em fracao da arte. */
  readonly visitante = new TreinadorEmCampo()
  visitanteEm: ScreenPoint | null = null
  /** O treinador andando pela hunt sob controle do jogador (22/12/2026). */
  private readonly exploracao = new Exploracao()
  /** Treinador do RIVAL no duelo de PvP (09/10); fora da arena nao aparece. */
  readonly treinadorRival = new TreinadorEmCampo()
  /** O corpo dos POKEs em batalha (encenacao.ts), so desenho. */
  private readonly encenacao = new Encenacao()
  private ultimoQuadroDaCena = 0
  /** Duelo: derrotados em coluna na lateral, e o balao de ordem dos treinadores. */
  private readonly corpos = new CorposDoDuelo()
  private readonly fala = new FalaDoTreinador()
  /** O que a HUD cobre no duelo, em px de canvas. O GameCanvas mede e escreve. */
  areaCoberta: AreaCoberta = { topo: 0, base: 0 }
  /** Altura da tela em que fica o pé do POKE na hunt (ver ancoraDaCamera.ts). */
  ancoraY = ANCORA_DO_JOGADOR
  /** So no duelo de treinadores: a camera fixa, o zoom do jogador por cima dela e o zoom da hunt guardado. */
  private duelo: { camera: ScreenPoint; ajuste: number; zoomDaHunt: number } | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context indisponível')
    this.ctx = ctx
    this.ctx.imageSmoothingEnabled = false
    this.width = canvas.width
    this.height = canvas.height
    this.zoom = DEFAULT_ZOOM
  }

  handleResize(): void {
    this.width = this.canvas.width
    this.height = this.canvas.height
    // Mudar canvas.width/height ZERA o estado do contexto, inclusive
    // `imageSmoothingEnabled` (volta pra true). O <GameCanvas> redimensiona no
    // mount, depois do construtor — entao a pixel art de batalha era desenhada
    // com suavizacao bilinear (borrada) desde sempre (achado 18/10/2026).
    this.ctx.imageSmoothingEnabled = false
  }

  adjustZoom(deltaY: number): void {
    this._mudarZoom(this.zoom - deltaY * ZOOM_SENSITIVITY)
  }

  zoomPara(pedido: number): void {
    this._mudarZoom(pedido)
  }

  zoomStep(direction: number): number {
    this._mudarZoom(this.zoom + direction * ZOOM_STEP)
    return this.zoom
  }

  private _mudarZoom(pedido: number): void {
    const novo = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pedido))
    if (this.duelo) this.duelo.ajuste *= novo / this.zoom
    this.zoom = novo
  }

  /** Entra, atualiza ou sai do enquadramento do duelo. O zoom da hunt volta como estava. */
  private _enquadrarDuelo(lugares: { meu: ScreenPoint; dele: ScreenPoint } | null): void {
    if (!lugares) {
      if (this.duelo) { this.zoom = this.duelo.zoomDaHunt; this.duelo = null }
      return
    }
    const ajuste = this.duelo?.ajuste ?? 1
    const pes = { meu: lugarNoDuelo(lugares.meu, lugares.dele).pe, dele: lugarNoDuelo(lugares.dele, lugares.meu).pe }
    const { zoom, x, y } = enquadrarDuelo(pes, { w: this.width, h: this.height }, this.areaCoberta, ajuste)
    this.duelo = { camera: { x, y }, ajuste, zoomDaHunt: this.duelo?.zoomDaHunt ?? this.zoom }
    this.zoom = zoom
  }

  clear(): void {
    this.ctx.clearRect(0, 0, this.width, this.height)
  }

  /**
   * Como a arte do Centro Pokemon (quadrada) e encaixada nesta tela.
   *
   * ERA `cover` puro. Agora e `cover * ZOOM_DA_CENA`, com o zoom abaixo de 1
   * — ou seja, a cena e desenhada MENOR do que preencheria a tela, e sobra
   * fundo liso nas bordas. Isso e deliberado e o motivo esta em
   * `data/hospital.ts#ZOOM_DA_CENA`: e o unico jeito de o sprite de 64px do
   * POKE parar de ser esticado 3,6x sem mexer na proporcao dele com a cena.
   *
   * O que continua valendo do desenho antigo: os dois pontos que importam —
   * a enfermeira e o tapete — ficam colados no eixo central da imagem, entao
   * sobrevivem a qualquer recorte que ainda haja no eixo mais longo.
   *
   * O ZOOM DE CAMERA NAO ENTRA NESTA CONTA, e nao se confunde com
   * `ZOOM_DA_CENA`: aquele e controle do jogador sobre um mapa maior que a
   * tela, e o Hospital e cenario fixo. Aplicar zoom de camera aqui so
   * cortaria o cenario, e no maximo (2.5x) o tapete — onde fica o POKE — sai
   * inteiro da tela. Pior: com a enfermeira virando o botao de curar, um
   * nivel de zoom que a esconde e um beco sem saida. O ZoomControl fica
   * oculto fora da hunt (ver HudLayer) pra nao virar um botao inerte.
   */
  private _hospitalLayout(): { escala: number; ox: number; oy: number } {
    // `cover` (o `max`) e o tamanho que PREENCHE a tela; `ZOOM_DA_CENA`
    // encolhe a partir dele. Ver o comentario da constante: e o unico jeito
    // de tirar o serrilhado do POKE sem mexer na proporcao dele com a cena.
    const cobrindo = Math.max(this.width / CENA_HOSPITAL.largura, this.height / CENA_HOSPITAL.altura)
    const escala = cobrindo * ZOOM_DA_CENA
    const ox = (this.width - CENA_HOSPITAL.largura * escala) / 2
    const oy = (this.height - CENA_HOSPITAL.altura * escala) / 2
    // Tela estreita ou baixa corta a arte: a cena desliza so o necessario pro
    // treinador conduzido pelo jogador nao sair da tela.
    const f = FAIXA_DO_TREINADOR
    return {
      escala,
      ox: ox + deslocarPraFaixa(ox + this.passeio.pos.x * escala, this.width * f.x1, this.width * f.x2),
      oy: oy + deslocarPraFaixa(oy + this.passeio.pos.y * escala, this.height * f.y1, this.height * f.y2),
    }
  }

  /** Direcao segurada no teclado, valida na cena que estiver na tela. */
  dirigir(x: number, y: number): void {
    this.passeio.dirigir(x, y)
    this.exploracao.dirigir(x, y)
  }

  /** Na hunt: o treinador explora ate este ponto da tela. O POKE nao muda nada. */
  huntAndarAte(mapDef: MapDef, player: WorldEntity | null, x: number, y: number): void {
    const camera = this._computeCamera(mapDef, player)
    this.exploracao.irPara({ x: camera.x + x / this.zoom, y: camera.y + y / this.zoom })
  }

  /** O treinador anda ate este ponto da tela, ou ate o chao mais perto dele. */
  hospitalAndarAte(x: number, y: number): void {
    const { escala, ox, oy } = this._hospitalLayout()
    if (escala > 0) this.passeio.irPara({ x: (x - ox) / escala, y: (y - oy) / escala })
  }

  /** Fracao da imagem -> pixel da tela. */
  private _hospitalParaTela(fx: number, fy: number): ScreenPoint {
    const { escala, ox, oy } = this._hospitalLayout()
    return { x: ox + fx * CENA_HOSPITAL.largura * escala, y: oy + fy * CENA_HOSPITAL.altura * escala }
  }

  /** Um retangulo da arte do Hospital em px da PAGINA: e o que o tutorial consegue apontar. */
  hospitalNaPagina(a: { x1: number; y1: number; x2: number; y2: number }): { left: number; top: number; width: number; height: number } | null {
    const caixa = this.canvas.getBoundingClientRect()
    if (!(caixa.width > 0) || !(this.width > 0)) return null
    const k = caixa.width / this.width
    const de = this._hospitalParaTela(a.x1, a.y1), ate = this._hospitalParaTela(a.x2, a.y2)
    return { left: caixa.left + de.x * k, top: caixa.top + de.y * k, width: (ate.x - de.x) * k, height: (ate.y - de.y) * k }
  }

  /** Distancia do treinador ate o visitante, em px da arte; `Infinity` sem visitante. */
  get distanciaDoVisitante(): number {
    const v = this.visitanteEm
    if (!v) return Infinity
    return Math.hypot(v.x * CENA_HOSPITAL.largura - this.passeio.pos.x, v.y * CENA_HOSPITAL.altura - this.passeio.pos.y)
  }

  /** O jogador esta conduzindo o treinador pela hunt agora? */
  get explorandoAHunt(): boolean {
    return this.exploracao.ativa
  }

  get hospitalPlayerPos(): ScreenPoint {
    return this._hospitalParaTela(CENA_HOSPITAL.tapete.x, CENA_HOSPITAL.tapete.y)
  }

  /**
   * Este ponto da tela esta sobre a enfermeira (ou sobre o rotulo "Curar")?
   *
   * `folga` cresce o retangulo em pixels de CANVAS, e existe pro dedo: a area
   * util e 9,8% x 13,8% da cena, o que num celular de 320px da ~31px de largura
   * — abaixo do minimo de toque, e este e o unico jeito de curar de graca.
   * Errar por 5px nao devolve nada na tela, o que le como botao quebrado.
   */
  hospitalClickOnNurse(x: number, y: number, folga = 0): boolean {
    return this._noAlvoDoHospital(CENA_HOSPITAL.alvo, x, y, folga)
  }

  /** O mesmo pra herbalista (Melissa). */
  hospitalClickOnHerbalista(x: number, y: number, folga = 0): boolean {
    return this._noAlvoDoHospital(CENA_HOSPITAL.herbalista.alvo, x, y, folga)
  }

  private _noAlvoDoHospital(a: { x1: number; y1: number; x2: number; y2: number }, x: number, y: number, folga: number): boolean {
    const { escala, ox, oy } = this._hospitalLayout()
    if (!(escala > 0)) return false
    const largura = CENA_HOSPITAL.largura * escala
    const altura = CENA_HOSPITAL.altura * escala
    const fx = (x - ox) / largura
    const fy = (y - oy) / altura
    // A folga vem em px e o retangulo esta em fracao da cena: converter aqui
    // mantem a area de toque constante na TELA, e nao proporcional ao zoom.
    const fgx = folga / largura
    const fgy = folga / altura
    return fx >= a.x1 - fgx && fx <= a.x2 + fgx && fy >= a.y1 - fgy && fy <= a.y2 + fgy
  }

  /** Só confirmação visual, nunca trava a UI ou altera HP. Substitui o pulso anterior. */
  iniciarCuraNoCentro(equipe: number): void {
    this.curaNoCentro = equipe > 0 ? { inicio: performance.now(), equipe: Math.min(6, equipe) } : null
  }

  renderHospital(playerEntity: WorldEntity | null, emFoco: 'enfermeira' | 'herbalista' | null = null): void {
    const ctx = this.ctx
    this.clear()
    this._enquadrarDuelo(null)
    ctx.fillStyle = HOSPITAL_FALLBACK
    ctx.fillRect(0, 0, this.width, this.height)

    // Antes do layout: a camera acompanha a posicao deste quadro.
    const agora = performance.now()
    const dt = this.ultimoQuadroDoHospital ? Math.min(0.1, (agora - this.ultimoQuadroDoHospital) / 1000) : 0
    this.ultimoQuadroDoHospital = agora
    const andou = this.passeio.avancar(dt)

    const { escala, ox, oy } = this._hospitalLayout()
    this.exploracao.cancelar()
    if (!(escala > 0)) return // canvas ainda sem tamanho (primeiro frame antes do resize)
    const fundo = readyImage(CENA_HOSPITAL.imagem)

    ctx.save()
    // Daqui pra baixo tudo e desenhado em COORDENADA DA IMAGEM (0..2000): e o
    // unico sistema em que os pontos medidos sobre a arte continuam valendo
    // quando a janela muda de tamanho.
    ctx.translate(ox, oy)
    ctx.scale(escala, escala)

    if (fundo) ctx.drawImage(fundo, 0, 0, CENA_HOSPITAL.largura, CENA_HOSPITAL.altura)
    this._drawDestino(ctx, agora, this.passeio.destino, CENA_HOSPITAL.alturaTreinador)
    this._drawHerbalista(ctx, agora)
    // Quem esta mais embaixo na arte cobre quem esta atras.
    const visitanteNaFrente = (this.visitanteEm?.y ?? 0) * CENA_HOSPITAL.altura > this.passeio.pos.y
    if (!visitanteNaFrente) this._drawVisitante(ctx, escala, dt)
    this._drawHospitalTrainer(ctx, escala, andou, dt)
    if (visitanteNaFrente) this._drawVisitante(ctx, escala, dt)
    this._drawHospitalHeal(ctx, playerEntity)
    this._drawRotuloDoHospital(ctx, 'Curar', CENA_HOSPITAL.rotulo, emFoco === 'enfermeira')
    this._drawRotuloDoHospital(ctx, 'Natureza', CENA_HOSPITAL.herbalista.rotulo, emFoco === 'herbalista')

    ctx.restore()
  }

  private _drawHospitalHeal(ctx: CanvasRenderingContext2D, player: WorldEntity | null): void {
    const maquina = CENA_HOSPITAL.maquinaCura
    const ancora = { x: maquina.x * CENA_HOSPITAL.largura, peY: maquina.y * CENA_HOSPITAL.altura,
      altura: maquina.altura, raio: maquina.raio }
    iniciarQuadroDeVfx()
    if (this.curaNoCentro) {
      const fase = (performance.now() - this.curaNoCentro.inicio) / DURACAO_CURA_CENTRO_MS
      if (fase >= 1) this.curaNoCentro = null
      else desenharCuraNoCentro(ctx, ancora, fase, this.curaNoCentro.equipe, this.movimentoReduzido)
    } else if (player?.vfxCuraHp) {
      // Poção no Hospital: indica cura na máquina, não sobre o treinador.
      desenharCura(ctx, ancora, 1 - player.vfxCuraHp / VFX_CURA_DURACAO, this.movimentoReduzido, true)
    }
  }

  /** Aro no chao onde o treinador vai parar: a resposta ao toque. */
  private _drawDestino(ctx: CanvasRenderingContext2D, agora: number, alvo: ScreenPoint | null, alturaDoBoneco: number): void {
    if (!alvo) return
    const k = alturaDoBoneco / CENA_HOSPITAL.alturaTreinador
    const pulso = (this.movimentoReduzido ? 1 : 0.85 + 0.15 * Math.sin(agora / 120)) * k
    ctx.save()
    ctx.lineWidth = 6 * k
    ctx.strokeStyle = 'rgba(255, 243, 212, 0.9)'
    ctx.beginPath()
    ctx.ellipse(alvo.x, alvo.y, 34 * pulso, 14 * pulso, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  private _drawHospitalTrainer(ctx: CanvasRenderingContext2D, escala: number, andou: number, dt: number): void {
    // Hospital é apresentação, nunca troca a entidade usada para curar/equipar.
    // Limpar o rastro evita carregar coordenadas da hunt para o saguão e vice-versa.
    this.ultimoQuadro = 0
    const { pos, olhando } = this.passeio
    this.treinador.conduzir(pos, olhando, andou * (ALTURA_DO_BONECO / CENA_HOSPITAL.alturaTreinador), dt)
    this.treinador.desenhar(ctx, CENA_HOSPITAL.alturaTreinador, ESCALA_ROTULO_HOSPITAL / escala)
  }

  private _drawVisitante(ctx: CanvasRenderingContext2D, escala: number, dt: number): void {
    const v = this.visitanteEm
    if (!v) return
    const pe = { x: v.x * CENA_HOSPITAL.largura, y: v.y * CENA_HOSPITAL.altura }
    const olhar = { x: this.passeio.pos.x - pe.x, y: this.passeio.pos.y - pe.y }
    const longe = Math.hypot(olhar.x, olhar.y) || 1
    this.visitante.conduzir(pe, { x: olhar.x / longe, y: olhar.y / longe }, 0, dt)
    this.visitante.desenhar(ctx, CENA_HOSPITAL.alturaTreinador, ESCALA_ROTULO_HOSPITAL / escala)
  }

  /** Melissa: parada de frente, respira como o treinador e olha pra ele quando chega perto. */
  private _drawHerbalista(ctx: CanvasRenderingContext2D, agora: number): void {
    const { imagem, pe, alturaDoCorpo, quadro: q } = CENA_HOSPITAL.herbalista
    const folha = readyImage(imagem)
    if (!folha) return
    const x = pe.x * CENA_HOSPITAL.largura, y = pe.y * CENA_HOSPITAL.altura
    const { pos } = this.passeio
    const olhar = { x: pos.x - x, y: pos.y - y }
    const linha = directionRowFromFacing(Math.hypot(olhar.x, olhar.y) < 260 ? olhar : { x: 0, y: 1 })
    const pose = poseDoTreinador('Idle', this.movimentoReduzido ? 0 : agora / 1000, 0, null)
    const k = alturaDoCorpo / q.corpo
    ctx.save()
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
    ctx.beginPath()
    ctx.ellipse(x, y, 35, 12, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.translate(x, y)
    ctx.scale(pose.sx, pose.sy)
    ctx.drawImage(folha, 0, linha * q.altura, q.largura, q.altura, -q.peX * k, -q.peY * k, q.largura * k, q.altura * k)
    ctx.restore()
  }

  // Rotulo acima da cabeca de quem atende. E o unico aviso de que ela e
  // clicavel, entao vem numa pilula com contorno em vez de texto solto: o
  // balcao atras e cheio de detalhe e texto puro se perderia nele.
  private _drawRotuloDoHospital(ctx: CanvasRenderingContext2D, texto: string, onde: ScreenPoint, hovered: boolean): void {
    const x = onde.x * CENA_HOSPITAL.largura
    const y = onde.y * CENA_HOSPITAL.altura

    ctx.save()
    ctx.font = 'bold 26px "Poke Digitos", "Pixelify Sans", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const w = ctx.measureText(texto).width + 34
    const h = 44

    if (hovered) {
      ctx.shadowColor = 'rgba(255, 214, 120, 0.9)'
      ctx.shadowBlur = 22
    }
    roundedRect(ctx, x - w / 2, y - h / 2, w, h, h / 2)
    ctx.fillStyle = hovered ? 'rgba(24, 18, 10, 0.94)' : 'rgba(12, 12, 16, 0.86)'
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.lineWidth = 3
    ctx.strokeStyle = hovered ? '#ffd678' : '#c9a24a'
    ctx.stroke()

    ctx.fillStyle = hovered ? '#fff3d4' : '#ffe9a8'
    ctx.fillText(texto, x, y + 1)
    ctx.restore()
  }

  renderMap(mapDef: MapDef, world: WorldState): void {
    // A proxima ida ao Hospital comeca no tapete.
    if (this.ultimoQuadroDoHospital) { this.passeio.reiniciar(); this.ultimoQuadroDoHospital = 0 }
    this.curaNoCentro = null // nada da confirmação da enfermeira atravessa a hunt
    const ctx = this.ctx
    this.clear()
    definirMovimentoReduzidoNoCorpo(this.movimentoReduzido)
    definirMovimentoReduzidoNoVfx(this.movimentoReduzido)
    // O corpo de cada POKE neste quadro: golpe, recuo e brilho (encenacao.ts).
    const emDuelo = !!mapDef.encarada
    const agoraDaCena = typeof performance !== 'undefined' ? performance.now() : 0
    const dtDaCena = this.ultimoQuadroDaCena ? Math.min(0.1, (agoraDaCena - this.ultimoQuadroDaCena) / 1000) : 0
    this.ultimoQuadroDaCena = agoraDaCena
    const cena = this.encenacao.encenar(world, dtDaCena, this.movimentoReduzido)
    definirEncenacao(cena)
    const emCena = world.player ? [world.player, ...world.enemies] : world.enemies
    // Teto de particulas do VFX de golpe e POR QUADRO, somado entre todos os
    // efeitos: renova aqui, uma vez, antes de qualquer efeito pedir. E solta o
    // quadro guardado de efeito que ja acabou (vfx/pixelizador.ts).
    iniciarQuadroDeVfx()
    novoQuadroDoPixelizador()

    // O treinador anda ANTES da camera: na exploracao e ele quem ela acompanha, e
    // com a posicao do quadro anterior o boneco tremeria na tela.
    const agora = typeof performance !== 'undefined' ? performance.now() : 0
    const dtReal = this.ultimoQuadro ? (agora - this.ultimoQuadro) / 1000 : 0
    const dtDoTreinador = Math.min(0.1, dtReal)
    this.ultimoQuadro = agora
    const arena = world.arena
    // Duelo fora da arena (Campeao Lance, 04/12/2026): o treinador tambem fica
    // parado atras da bola do proprio lado, olhando o duelo, em vez de seguir o
    // POKE pela arena inteira. Sem bola pintada, segue como na hunt.
    const lugaresDoDuelo = arena
      ? { meu: arena.meuSpawn, dele: arena.rivalSpawn }
      : lugaresDaBolaNoDuelo(mapDef, world.sala)
    const fundo = backgroundParaSala(mapDef, world.sala)
    const dueloDeTreinadores = arena || mapDef.sequence ? lugaresDoDuelo : null
    this._enquadrarDuelo(dueloDeTreinadores)
    this.corpos.atualizar(world, dueloDeTreinadores, dtDaCena, (e) => {
      const c = cena.get(e.id)
      return { x: c?.dx ?? 0, y: c?.dy ?? 0 }
    }, this.movimentoReduzido)
    if (dueloDeTreinadores) this.fala.atualizar(world, dtDaCena)
    else this.fala.calar()
    // Quem ja foi pra coluna sai de todas as passadas de corpo do campo.
    const inimigos = world.enemies.filter((e) => !this.corpos.saiu(e))
    if (lugaresDoDuelo) this.exploracao.cancelar()
    else {
      const { width: largura, height: altura } = mapDef.bounds
      const conduzido = this.exploracao.atualizar(this.treinador, world.player, {
        chave: `${mapDef.id}|${fundo.image}`, largura, altura,
        // Grade antiga deixa passar fora do mapa; o treinador nao sai da arte.
        bloqueado: (x, y) => x < 0 || y < 0 || x >= largura || y >= altura || isCellBlocked(mapDef, x, y),
      }, dtDoTreinador, dtReal)
      if (!conduzido) this.treinador.atualizar(world.player, dtDoTreinador, (x, y) => isCellBlocked(mapDef, x, y))
    }
    const peDoGuia = lugaresDoDuelo ? null : this.treinador.pe
    this.filaDeAprendizes.atualizar(
      this.aprendizes.filter((p) => p.uid !== world.player?.poke.uid),
      peDoGuia && { x: peDoGuia.x, y: peDoGuia.y - DO_CENTRO_AO_CHAO, facing: this.treinador.olhando },
      dtDoTreinador, (x, y) => isCellBlocked(mapDef, x, y))

    const camera = this._computeCamera(mapDef, world.player)
    if (emDuelo && !this.movimentoReduzido) {
      // Tranco curto no sentido do golpe que derruba.
      const tranco = trancoDaCamera(emCena.map((e) => e.impactoVisual))
      camera.x -= tranco.dx
      camera.y -= tranco.dy
    }
    // Golpe magnifico (vfx/palco.ts): escuro atras dos corpos e tremor. Na cacada,
    // so os golpes que o jogador deu ou levou.
    const eu = world.player
    const cenaDoGolpe = cenaDosGolpes(world.effects, emDuelo, (e) => {
      if (emDuelo || this.golpesDoJogador.has(e.id)) return true
      const meu = !!eu && (e.seguirId === eu.id || e.id === eu.frase?.efeitoId || e.seguirId === eu.targetId)
      if (meu) this.golpesDoJogador.add(e.id)
      return meu
    })
    if (this.golpesDoJogador.size) {
      const vivos = new Set(world.effects.map((e) => e.id))
      for (const id of this.golpesDoJogador) if (!vivos.has(id)) this.golpesDoJogador.delete(id)
    }
    // O recorte ignora o tremor (com folga dele): senao o golpe repinta a cada sacudida.
    definirJanelaDoVfx({ x: camera.x - TREMOR_MAXIMO, y: camera.y - TREMOR_MAXIMO, w: this.width / this.zoom + 2 * TREMOR_MAXIMO, h: this.height / this.zoom + 2 * TREMOR_MAXIMO }, this.width)
    if (cenaDoGolpe) { camera.x += cenaDoGolpe.dx; camera.y += cenaDoGolpe.dy }
    ctx.save()
    ctx.scale(this.zoom, this.zoom)
    ctx.translate(-camera.x, -camera.y)

    const janela = { x: camera.x, y: camera.y, w: this.width / this.zoom, h: this.height / this.zoom }

    drawMapBackground(
      ctx,
      {
        bg: fundo,
        bounds: mapDef.bounds,
        arte: mapDef.arte ?? arteParaSala(mapDef.id, world.sala) ?? undefined,
        estadio: !!colisaoDaArenaDeDuelo(fundo.image),
      },
      janela,
    )

    // Vida ambiente ENTRE o fundo e as entidades (PH-96): folha, brasa e poeira
    // passam sobre o cenario mas por baixo do POKE — na frente dele, a camada
    // esconderia o que o jogador precisa ver. A janela vai em coordenada de
    // mundo porque e ela que decide onde a particula nasce e onde ela recicla.
    // A familia e resolvida AQUI, e nao dentro de `desenharAmbiente`: aquele
    // arquivo nao pode importar do motor (ver o guard em ambiente.test.ts).
    desenharAmbiente(ctx, fundo.image, janela, familiaDoClima(world.clima?.tipo ?? null), mapDef.arte ?? arteParaSala(mapDef.id, world.sala))

    // Clima ATRAS das entidades (PH-141): o grosso da precipitacao. Depois do
    // ambiente porque a chuva passa por cima da folha que cai, nao por baixo.
    desenharClimaFundo(ctx, world.clima?.tipo ?? null, janela)

    // Nocaute no duelo: o campo escurece atras dos corpos. Na hunt, onde alguem
    // cai a cada poucos segundos, viraria pisca-pisca.
    const escuro = emDuelo ? escuroDoNocaute(emCena) : 0
    if (escuro > 0) {
      ctx.save(); ctx.globalAlpha = escuro; ctx.fillStyle = '#0a0818'
      ctx.fillRect(janela.x, janela.y, janela.w, janela.h); ctx.restore()
    }

    if (cenaDoGolpe) desenharEscuroDosGolpes(ctx, cenaDoGolpe, janela)

    // Quem sou eu / em quem estou batendo (PH-189). O id do alvo ja existia no
    // estado (`player.targetId`, publicado por `combatSystem#updateCombat`) e o
    // canvas nao usava. So vale com o jogador em pe: sem POKE em campo nao ha
    // "meu" nem alvo, e uma mira sobrando em cima de um mob leria como ordem.
    // PH-552: dentro da bola (`nascendo`) o POKE existe no motor mas nao no
    // campo — nem corpo, nem marca de chao, nem barra. A bola se abrindo e o
    // balao ficam no lugar dele.
    const jogadorVivo = world.player && !world.player.fainted && !world.player.nascendo ? world.player : null
    const idDoAlvo = jogadorVivo?.targetId ?? null
    // Antes dos corpos: as DUAS sao marca de CHAO, e passar por cima de quem
    // anda nelas leria como efeito de golpe.
    //
    // PH-493: o alvo desceu pro chao junto com o anel. Ate aqui ele era
    // desenhado DEPOIS dos corpos, porque era colchete em volta do corpo do
    // inimigo; agora que e um alvo pintado no piso, vir depois o poria por cima
    // do proprio POKE que ele marca.
    if (jogadorVivo) drawMarcaDoJogador(ctx, jogadorVivo)
    if (idDoAlvo) {
      const alvo = world.enemies.find((e) => e.id === idDoAlvo)
      if (alvo && alvo.poke.hp > 0) drawMarcaDoAlvo(ctx, alvo)
    }
    // Buffs, escudos, marcas e habilidades enquanto valem (render/persistentes).
    this.persistentes.iniciarQuadro(world, [jogadorVivo?.id, idDoAlvo], agoraDaCena, this.movimentoReduzido)
    this.momentos.atualizar(world, emCena, this.persistentes.emFoco, (e) => this.persistentes.contexto(e), agoraDaCena)
    this.prazos.novoQuadro()
    if (jogadorVivo) {
      const c = corpoNoQuadro(jogadorVivo)
      this.persistentes.desenharCampo(ctx, world, { x: c.x, y: c.pe })
    }
    desenharLacos(ctx, world, corpoNoQuadro, agoraDaCena, this.movimentoReduzido)
    for (const e of emCena) if (!e.nascendo && !this.corpos.saiu(e)) desenharChaoDaBatalha(ctx, e, this.movimentoReduzido)
    desenharChaoDosGolpes(ctx, world.effects)
    // Ouro e XP do abate caidos no chao (08/10): tambem sao CHAO, e quem anda
    // por cima deles os cobre. Sobem pra carteira 2 s depois, na camada de VFX.
    desenharMoedasNoChao(ctx)
    // Itens do abate (11/10): mesmo chao, depois das moedas pra o item ficar por cima delas.
    desenharItensNoChao(ctx)
    this._drawDestino(ctx, agora, this.exploracao.destino, ALTURA_DO_BONECO)
    for (const corpo of this.corpos.naColuna()) drawEntity(ctx, corpo)

    // PH-236: tipo do protetor (Guardian/Lord) vem da sala, nao da entidade
    // — `entity.isProtetor` so marca QUE e protetor. Resolvido uma vez por
    // frame (barato, `protetorDaSala` e pura) e repassado pra tag decidir o
    // texto.
    const tipoDeProtetorAtual = protetorDaSala(world.sala, world.mapDef?.id ?? '')

    // TREINADOR (08/10): anda atras do POKE, 2 quadrados de espaco. Segue o
    // POKE do mundo mesmo desmaiado ou saindo da bola — quem some e o POKE, nao
    // o treinador. Ordem de profundidade pelo pe: mais acima na tela fica atras.
    //
    // DUELO DE PVP (09/10): os DOIS treinadores ficam parados atras da bola do
    // proprio lado, olhando um pro outro, como nos jogos — nao seguem o POKE.
    // Desenhados antes de todos os corpos: o duelo acontece entre eles, e o
    // corpo do POKE tem prioridade visual (drawCorpoPorCima).
    if (lugaresDoDuelo) {
      const meu = lugarNoDuelo(lugaresDoDuelo.meu, lugaresDoDuelo.dele)
      this.treinador.parado(meu.pe, meu.olhando, dtDoTreinador)
      const treinadores = [this.treinador]
      if (arena) {
        const dele = lugarNoDuelo(lugaresDoDuelo.dele, lugaresDoDuelo.meu)
        this.treinadorRival.parado(dele.pe, dele.olhando, dtDoTreinador)
        treinadores.push(this.treinadorRival)
      }
      for (const t of treinadores.sort((a, b) => a.pe!.y - b.pe!.y)) t.desenhar(ctx)
    } else {
      // ARREMESSO (29/10/2026): o treinador joga a Pokebola de captura. O efeito
      // da captura espera `delay` segundos antes de aparecer; o gesto comeca
      // DURACAO_DO_ARREMESSO antes disso, pra a bola chegar no POKE quando a
      // animacao de captura comeca. Um arremesso por efeito.
      for (const ef of world.effects) {
        if (ef.type !== 'captureAnim' || this.arremessosFeitos.has(ef.id)) continue
        if (ef.age < ef.delay - DURACAO_DO_ARREMESSO || ef.age >= ef.delay) continue
        this.arremessosFeitos.add(ef.id)
        // Explorando ou voltando ele esta longe: a captura toca sem o gesto dele.
        if (this.exploracao.ativa || this.treinador.voltando) continue
        this.treinador.arremessar(
          { x: ef.targetX ?? ef.x, y: (ef.targetY ?? ef.y) - 10 },
          ef.ballItemId ? itemIconUrl(ef.ballItemId) : null,
        )
      }
      if (this.arremessosFeitos.size > 50) {
        const vivos = new Set(world.effects.map((ef) => ef.id))
        for (const id of this.arremessosFeitos) if (!vivos.has(id)) this.arremessosFeitos.delete(id)
      }
    }
    const peDoTreinadorAgora = lugaresDoDuelo ? null : this.treinador.pe
    const treinadorAtras = !!peDoTreinadorAgora && (!jogadorVivo || peDoTreinadorAgora.y <= jogadorVivo.y + 8)

    const agoraDaLuz = performance.now()
    this.luzDeSurgimento.atualizar(world.enemies, agoraDaLuz)
    // Corpo sendo puxado pela Pokebola: encolhe ate o ponto da bola durante o
    // raio vermelho (data/captureAnim.ts#corpoForaDaBola).
    const naBola = new Map<string, { f: number; x: number; y: number }>()
    for (const ef of world.effects) {
      if (ef.type !== 'captureAnim' || !ef.seguirId) continue
      naBola.set(ef.seguirId, { f: corpoForaDaBola(ef.age - ef.delay), x: ef.targetX ?? ef.x, y: ef.targetY ?? ef.y })
    }
    // Golpe de dois turnos: quem se prepara some ou se encolhe, e o Sky Drop
    // leva o alvo junto.
    const noPreparo = (e: WorldEntity, desenho: () => void) => {
      const levadoPor = [world.player, ...world.enemies].find((o) => o?.preparando?.alvoId === e.id) ?? null
      corpoPreparando(ctx, e, levadoPor, desenho)
    }
    const desenharCorpo = (enemy: (typeof world.enemies)[number], desenhoCru: () => void) => {
      const desenho = () => noPreparo(enemy, desenhoCru)
      const b = naBola.get(enemy.id)
      if (!b || b.f >= 1) return desenho()
      if (b.f <= 0) return
      ctx.save()
      ctx.globalAlpha *= 0.35 + 0.65 * b.f
      ctx.translate(b.x, b.y)
      ctx.scale(b.f, b.f)
      ctx.translate(-b.x, -b.y)
      desenho()
      ctx.restore()
    }
    const vestir = (e: WorldEntity, camada: Camada) => {
      // Setas por dentro do corpo no instante em que um atributo muda.
      const corrente = camada === 'frente' && !this.movimentoReduzido ? this.momentos.corrente(e.id, agoraDaCena) : null
      if (corrente) desenharCorrente(ctx, e, corrente.sobe ? '#22c55e' : '#e11d48', corrente.sobe ? '#d9ffe4' : '#ffd5dc', corrente.t, corrente.sobe)
      this.persistentes.desenhar(ctx, e, corpoNoQuadro(e), camada)
    }
    for (const enemy of inimigos) {
      if (enemy.nascendo) continue
      this.luzDeSurgimento.desenhar(ctx, enemy, agoraDaLuz, this.movimentoReduzido)
      // Surgimento: o corpo cresce do chao (pe parado) e ganha opacidade.
      const surge = this.luzDeSurgimento.corpo(enemy.id, agoraDaLuz, this.movimentoReduzido)
      if (surge.alfa > 0) {
        ctx.save()
        ctx.globalAlpha *= surge.alfa
        if (surge.escala !== 1) {
          ctx.translate(enemy.x, enemy.y)
          ctx.scale(surge.escala, surge.escala)
          ctx.translate(-enemy.x, -enemy.y)
        }
        desenharCorpo(enemy, () => { vestir(enemy, 'tras'); drawEntity(ctx, enemy) })
        ctx.restore()
      }
      this.luzDeSurgimento.desenharFrente(ctx, enemy, agoraDaLuz, this.movimentoReduzido)
      if (naBola.has(enemy.id) && naBola.get(enemy.id)!.f < 1) continue
      // Derrotado continua com a barra enquanto o corpo estiver em campo: ela
      // termina de escoar ate zero e mostra "KO" (ver drawHpBar).
      drawHpBar(ctx, enemy, enemy.poke.hp > 0 && enemy.id === idDoAlvo)
      if (enemy.poke.hp > 0) drawNameLevelTag(ctx, enemy, tipoDeProtetorAtual)
    }

    this.filaDeAprendizes.desenhar(ctx)
    if (treinadorAtras) this.treinador.desenhar(ctx)

    // COMEMORACAO do chefe derrotado: enquanto a proxima sala abre, o POKE
    // pula no lugar (o letreiro "Chefe derrotado!" e da UI). O deslocamento vale
    // para TODAS as passadas do corpo: so na primeira, `drawCorpoPorCima`
    // desenhava um segundo POKE parado no chao.
    const celebrandoVitoria = Boolean(world.sala && world.protetorResolvido && !world.salaPendente && world.salaCountdownRemaining == null && !this.movimentoReduzido)
    const pulo = celebrandoVitoria ? -Math.abs(Math.sin(performance.now() / 140)) * 7 : 0
    const noPulo = (desenhoCru: () => void) => {
      const desenho = () => jogadorVivo ? noPreparo(jogadorVivo, desenhoCru) : desenhoCru()
      if (!pulo) return desenho()
      ctx.save()
      ctx.translate(0, pulo)
      desenho()
      ctx.restore()
    }

    if (jogadorVivo) {
      noPulo(() => { vestir(jogadorVivo, 'tras'); drawEntity(ctx, jogadorVivo) })
      // SEM PORCENTAGEM NO MEU PROPRIO POKE (PH-281), a pedido do usuario. O
      // mesmo numero ja esta no cabecalho, com rotulo `HP` e largura reservada
      // (PH-157/PH-193) — la ele e legivel sem competir com nada, e aqui
      // disputava a placa com o nome do golpe (PH-275).
      //
      // A DO ALVO CONTINUA, e a diferenca importa: o HP do inimigo nao aparece
      // em lugar nenhum da HUD. Tirar as duas juntas nao seria "simplificar",
      // seria apagar um dado que so existe aqui (PH-193).
      drawHpBar(ctx, jogadorVivo)
      drawNameLevelTag(ctx, jogadorVivo)
    }
    // POKE do jogador DESMAIADO: na hunt o corpo sai de campo, mas a barra fica
    // no lugar dele, escoando ate zero com o selo "KO". No duelo de treinadores
    // ele cai em campo como o do rival, e os dois vao pra coluna.
    const meuCaido = this.corpos.meuCaido(world.player)
    if (meuCaido) drawEntity(ctx, world.player!)
    if (world.player && world.player.fainted && !world.player.nascendo && !this.corpos.saiu(world.player)) drawHpBar(ctx, world.player)
    if (peDoTreinadorAgora && !treinadorAtras) this.treinador.desenhar(ctx)

    // Segunda passada de layout do texto flutuante (PH-189): a raia que o motor
    // reserva e por DONO e nao mede texto — ela nao sabe nada de dois POKE
    // vizinhos escrevendo na mesma coluna de pixel. Aqui, com a largura de
    // verdade em maos, as caixas que se atropelariam sobem. Ver
    // `render/textoDeCombate.ts`.
    const desviosDeTexto = planejarTextoDeCombate(ctx, world, janela)
    for (const effect of world.effects) {
      // O simbolo do instante ja diz isto (persistentes/momentos.ts).
      if (this.momentos.escondidos.has(effect.id)) continue
      if (effect.type !== 'abilityEffect') drawEffect(ctx, effect, world, desviosDeTexto)
    }
    // "Vai X!!" (PH-552) por cima da bola que esta se abrindo.
    drawBalaoDaAbertura(ctx, world)

    // Informações de campo nunca encobrem o corpo: passada totalmente opaca.
    // Os golpes são a exceção: ficam depois dela e recebem uma segunda passada
    // a 40% (ALFA_DO_CORPO_POR_CIMA). Não reduzimos a opacidade de todos os Pokémon quando um golpe
    // qualquer está ativo; a composição só revela o corpo onde há sobreposição.
    for (const enemy of inimigos) {
      if (!enemy.nascendo) desenharCorpo(enemy, () => drawCorpoPorCima(ctx, enemy, 1))
    }
    if (jogadorVivo) noPulo(() => drawCorpoPorCima(ctx, jogadorVivo, 1))
    // A metade da frente vem DEPOIS da passada opaca, senao o corpo a apagaria.
    for (const enemy of inimigos) {
      if (!enemy.nascendo) desenharCorpo(enemy, () => vestir(enemy, 'frente'))
    }
    if (jogadorVivo) noPulo(() => vestir(jogadorVivo, 'frente'))
    for (const e of emCena) if (!e.nascendo && e.poke.hp > 0) this.persistentes.desenharDesejo(ctx, world, e, corpoNoQuadro(e))
    // A fileira de efeitos e a EXCECAO a regra acima (06/12/2026): o alvo
    // costuma estar colado no meu POKE, e a passada do corpo apagava a fileira
    // dele inteira — o buff do inimigo sumia exatamente quando importa. Ela e
    // baixa (8px) e encosta na barra, entao cobre no maximo a cabeca de quem
    // estiver atras. So o alvo e o meu POKE tem fileira (plano
    // 2026-12-06-buffs-debuffs, 3.1, a mesma regra da porcentagem de HP).
    const alvoComFileira = idDoAlvo ? world.enemies.find((e) => e.id === idDoAlvo && !e.nascendo && e.poke.hp > 0) : undefined
    this.simbolos = []
    const guardar = (donoId: string, caixas: { id: string; x: number; y: number; w: number; h: number }[]) => {
      for (const { id, ...c } of caixas) this.simbolos.push({ donoId, efeitoId: id, ...c })
    }
    if (alvoComFileira) guardar(alvoComFileira.id, desenharFileiraSobABarra(ctx, alvoComFileira, this.persistentes.contexto(alvoComFileira), this.prazos))
    if (jogadorVivo) guardar(jogadorVivo.id, desenharFileiraSobABarra(ctx, jogadorVivo, this.persistentes.contexto(jogadorVivo), this.prazos))
    // Marcas, travas e escudos em coluna, do lado de FORA da luta: entre os dois nao cabe.
    const ladoDeFora = jogadorVivo && alvoComFileira && jogadorVivo.x > alvoComFileira.x ? 1 : -1
    if (alvoComFileira) guardar(alvoComFileira.id, desenharColuna(ctx, alvoComFileira, corpoNoQuadro(alvoComFileira), ladoDeFora === 1 ? -1 : 1, this.prazos, agoraDaCena, this.movimentoReduzido, this.persistentes.contexto(alvoComFileira)))
    if (jogadorVivo) guardar(jogadorVivo.id, desenharColuna(ctx, jogadorVivo, corpoNoQuadro(jogadorVivo), ladoDeFora, this.prazos, agoraDaCena, this.movimentoReduzido, this.persistentes.contexto(jogadorVivo)))
    for (const e of jogadorVivo ? [...inimigos, jogadorVivo] : inimigos) desenharPreparo(ctx, e, this.movimentoReduzido)
    const comPalco = new Set<string>()
    for (const ef of world.effects) if (temAntecipacao(ef)) { comPalco.add(ef.id); desenharAntecipacao(ctx, ef) }
    if (!this.movimentoReduzido) for (const e of emCena) if (!e.nascendo && !comPalco.has(e.frase?.efeitoId ?? '')) desenharEnergia(ctx, e, cena.get(e.id))
    desenharGolpesAtrasados(ctx, world, this.movimentoReduzido)
    let temGolpe = false
    for (const effect of world.effects) {
      if (effect.type !== 'abilityEffect') continue
      temGolpe = true
      drawEffect(ctx, effect, world, desviosDeTexto)
    }
    if (temGolpe) {
      for (const enemy of inimigos) {
        if (!enemy.nascendo) desenharCorpo(enemy, () => drawCorpoPorCima(ctx, enemy))
      }
      if (jogadorVivo) noPulo(() => drawCorpoPorCima(ctx, jogadorVivo))
      // Golpe magnifico cobre a area toda: a barra e o numero voltam por cima dele.
      if (cenaDoGolpe) {
        for (const enemy of inimigos) if (!enemy.nascendo && enemy.id === idDoAlvo) drawHpBar(ctx, enemy, enemy.poke.hp > 0)
        if (jogadorVivo) drawHpBar(ctx, jogadorVivo)
        for (const effect of world.effects) if (effect.type === 'damageNumber') drawEffect(ctx, effect, world, desviosDeTexto)
      }
    }

    // Cura é feedback local, leve e desenhado uma única vez após os corpos.
    for (const enemy of inimigos) {
      if (!enemy.nascendo) drawCuraDaEntidade(ctx, enemy, this.movimentoReduzido)
    }
    if (jogadorVivo) drawCuraDaEntidade(ctx, jogadorVivo, this.movimentoReduzido)

    // De quem veio e o que e: o sinal que voa e o simbolo nos pes (persistentes/momentos.ts).
    const corpoDe = (id: string) => { const e = emCena.find((o) => o.id === id); return e && !e.nascendo && e.poke.hp > 0 ? corpoNoQuadro(e) : null }
    this.momentos.desenharSinais(ctx, corpoDe, agoraDaCena, this.movimentoReduzido)
    this.simbolos.push(...this.momentos.desenharSimbolos(ctx, corpoDe, (id) => {
      let n = 0
      for (const ef of world.effects) {
        if (ef.type === 'abilityName' && !ef.estilo && ef.ownerId === id && ef.age >= ef.delay && !this.momentos.escondidos.has(ef.id)) n = Math.max(n, ef.lane + ef.laneSize)
      }
      return n
    }, agoraDaCena, this.movimentoReduzido))
    this.cameraDoQuadro = { ...camera }
    this.corposNaTela = emCena.filter((e) => !e.nascendo && e.poke.hp > 0 && !this.corpos.saiu(e)).map((e) => {
      const c = corpoNoQuadro(e), meia = Math.max(c.meia, 9)
      return { donoId: e.id, efeitoId: '', x: c.x - meia, y: c.pe - c.alt, w: meia * 2, h: c.alt + 3 }
    })

    // A ordem do treinador fica por cima da luta: e texto, e dura pouco.
    this.fala.desenhar(ctx, this.treinador.pe, arena ? this.treinadorRival.pe : null, this.movimentoReduzido)

    // Clima na FRENTE de tudo (PH-141): a passagem rasante, o filtro de cor, a
    // vinheta e o relampago. Depois dos efeitos de golpe de proposito — o
    // filtro do clima cobre a cena inteira, e um golpe que ficasse por cima
    // dele pareceria recortado de outra imagem.
    desenharClimaFrente(ctx, world.clima?.tipo ?? null, janela)

    ctx.restore()
  }

  private _computeCamera(mapDef: MapDef, player: WorldEntity | null): ScreenPoint {
    if (this.duelo) return { ...this.duelo.camera }
    const foco = player ? this.exploracao.foco(player, this.treinador) : null
    const px = foco ? foco.x : mapDef.bounds.width / 2
    const py = foco ? foco.y : mapDef.bounds.height / 2
    return { x: px - this.width / 2 / this.zoom, y: py - (this.height * this.ancoraY) / this.zoom }
  }

  /**
   * O que esta debaixo deste ponto do canvas: simbolo de efeito primeiro, senao
   * o POKE. `folga` em px de canvas, pro dedo. Null fora do campo.
   */
  apontar(x: number, y: number, folga = 0): { donoId: string; efeitoId: string | null } | null {
    const mx = this.cameraDoQuadro.x + x / this.zoom, my = this.cameraDoQuadro.y + y / this.zoom, f = folga / this.zoom
    const perto = (caixas: CaixaDoEfeito[]) => {
      let melhor: CaixaDoEfeito | null = null, menor = Infinity
      for (const c of caixas) {
        if (mx < c.x - f || mx > c.x + c.w + f || my < c.y - f || my > c.y + c.h + f) continue
        const d = Math.hypot(c.x + c.w / 2 - mx, c.y + c.h / 2 - my)
        if (d < menor) { menor = d; melhor = c }
      }
      return melhor
    }
    const simbolo = perto(this.simbolos)
    // `resto` e o `+N`: a ficha do POKE lista todos.
    if (simbolo) return { donoId: simbolo.donoId, efeitoId: simbolo.efeitoId === 'resto' ? null : simbolo.efeitoId }
    const corpo = perto(this.corposNaTela)
    return corpo ? { donoId: corpo.donoId, efeitoId: null } : null
  }

  /** Onde o corpo de um POKE esta agora, em px de canvas: a ancora da ficha dele. */
  caixaDoPoke(donoId: string): { x: number; y: number; w: number; h: number } | null {
    const c = this.corposNaTela.find((o) => o.donoId === donoId)
    if (!c) return null
    return { x: (c.x - this.cameraDoQuadro.x) * this.zoom, y: (c.y - this.cameraDoQuadro.y) * this.zoom, w: c.w * this.zoom, h: c.h * this.zoom }
  }

  origemDoEfeito(donoId: string, efeitoId: string): Origem | null {
    return this.momentos.origemDe(donoId, efeitoId)
  }

  /**
   * Coordenada de MUNDO -> px de tela, pela mesma camera que `renderMap` usa
   * (PH-191).
   *
   * Existe porque a camada de VFX desenha em coordenada de TELA (ela precisa
   * falar com a HUD) e alguns efeitos NASCEM no mundo — o voo de ouro comeca no
   * POKE derrotado e termina na carteira. Sem isto o call site refaria a conta
   * da camera a mao, e uma copia que se desatualize planta o efeito num lugar
   * que nao e o do corpo.
   *
   * Devolve `null` fora da hunt: no Hospital nao ha `mapDef`, e `renderHospital`
   * usa outro sistema de coordenada (a escala da arte, ver `_hospitalLayout`).
   * Devolver um ponto qualquer ali seria pior que nao devolver nada.
   */
  mundoParaTela(mapDef: MapDef | null, player: WorldEntity | null, p: ScreenPoint): ScreenPoint | null {
    if (!mapDef) return null
    const camera = this._computeCamera(mapDef, player)
    return { x: (p.x - camera.x) * this.zoom, y: (p.y - camera.y) * this.zoom }
  }
}
